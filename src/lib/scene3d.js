import * as THREE from 'three'
import { leftEdge, isFromRight, isBuiltModule, hasTopPanel, hasBottomPanel, hasBackSheet, hasFridgeFrame, plinthLift, plinthSheetRuns, plinthProfileRuns, crownBands, crownSheetRuns, countertopRuns, countertopVisualRuns, columnNotches, allFillers, wallCutRects, boxInsertShapes, boxPanels, offsetForLeft, blindInfo, surfaceApplianceElevation, TOWER_BOX_IDS, towerCompartments, EXTRA_PANEL_IDS, isCoffeeBar } from './layout.js'
import { profileShapeOf, profileOutline } from './profiles.js'
import { doorDecorParts } from './classicDoor.js'
import { isBaseCabinet, isCabinetModule, isDrainer, cabinetPieces, pieceLabel, floorsOf, handleFit, coffeeInsertShapes } from './cabinet.js'
import { curveInfo, cornerInfo, cornerPiece, bowOfPlacement, CORNER_FLAP } from './curve.js'
import { MARKER_STYLE } from './hardware.js'
import { DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, backGrooveOf } from './storage.js'
import { fridgeFrameOutlines, fridgeFrameReturns, fridgeFrameCleats, FRIDGE_FRAME_TITLE, FRIDGE_FRAME_CLEAT_TITLE } from './fridgeFrame.js'
import { isApplianceModule } from './modules.js'
import { roomGeometry } from './room.js'
import { buildAppliance } from './appliances3d.js'
import { woodSourceCanvas, woodColorKey, WOOD_TILE_MM } from './woodTextures.js'

// ابعاد بر حسب mm. ظاهر شبیه SketchUp: پس‌زمینه‌ی روشن، لبه‌های تیره و سایه‌ی ملایم.
const WALL_THICKNESS = 100
const DOOR_THICKNESS = 18
const DEFAULT_DEPTH = 100
const WALL_COLOR = 0xcbd5e1
const BUILT_COLOR = 0xd6b98c
const DOOR_COLOR = 0xf8fafc
const APPLIANCE_COLOR = 0x9ca3af
const GLASS_COLOR = 0x93c5fd
const EDGE_COLOR = 0x1e293b
const TOP_COLOR = 0xa8a29e
const PLINTH_COLOR = 0x475569
// رنگ تاج عمداً کمی متفاوت از صفحه است تا بافت چوب «صفحه‌ی کابینتی» روی تاج ننشیند
const CROWN_COLOR = 0xb0a9a3
// قید (نوار اتصال بدنه‌ی یونیت‌های زمینی): در نمای سه‌بعدی آبی نمایش داده می‌شود
const TIE_COLOR = 0x2563eb

// لایه‌بندی عمق: خیلی از قطعات دقیقاً روی هم می‌نشینند (لبه‌ی پشت‌بند روی بغل، قید روی بدنه،
// درب روی لبه‌ی بغل و...). سطح‌های هم‌صفحه در بافر عمق بین دو رنگ «می‌لرزند» و موقع چرخش
// رنگ‌شان می‌پرد. هر خانواده با polygonOffset کمی عقب‌تر نوشته می‌شود تا ترتیب همیشه روشن باشد:
// بدنه ۰ < پشت‌بند/نما ۲ < صفحه/پاخور/تاج ۳ < قید ۴ < دیوارهای نیمه‌شفاف ۶.
const DEPTH_BACK = 2
const DEPTH_FACADE = 2
const DEPTH_SHEET = 3
const DEPTH_TIE = 4
const DEPTH_WALL = 6

export const VIEWS = [
  { id: 'iso', label: 'ایزومتریک' },
  { id: 'front', label: 'جلو' },
  { id: 'top', label: 'بالا' },
  { id: 'right', label: 'راست' },
  { id: 'left', label: 'چپ' },
  { id: 'back', label: 'پشت' },
  { id: 'all', label: 'کل مدل' },
]

// ابعاد اتاق از هندسه‌ی واقعی (چندضلعی با هر زاویه): جعبه‌ی محیطی + ارتفاع.
// maxY برای نگاشت نقشه به دنیا لازم است: z = maxY - y (نقشه y به پایین است).
export function roomSize(layout) {
  const geo = roomGeometry(layout && layout.room)
  const b = geo.bounds
  return {
    W: Math.max(1, b.W),
    D: Math.max(1, b.D),
    H: layout.roomHeight,
    plinth: layout.plinth || 0,
    // مختصات واقعی اتاق ممکن است از صفر شروع نشوند؛ دوربین باید با همین مبدأ هم‌راستا باشد.
    minX: b.minX,
    minY: b.minY,
    maxX: b.maxX,
    maxY: b.maxY,
    geo,
  }
}

// دستگاه سه‌بعدی یک دیوار: مبدأ روی نقطه‌ی from، چرخش حول Y و علامت عمق (sw).
// مختصات محلی: x رویطول دیوار (همان u در نقشه)، y ارتفاع، z عمق از دیوار به داخل (با علامت sw).
// گروه هر ماژول/ران با همین مبدأ و چرخش ساخته می‌شود تا همه‌ی جعبه‌های محلی
// (همان چیدمان قبلی برای اتاق مستطیلی) با هر زاویه‌ای درست بنشینند.
export function wallSpace(layout, wallId) {
  const room = roomSize(layout)
  const geo = room.geo
  const frame = geo.byId[wallId] || geo.walls[0]
  if (!frame) return null
  // چرخش Y در Three.js محور محلی x را به (cos(theta), -sin(theta)) می‌برد؛
  // با theta برابر زاویه‌ی نقشه، مؤلفه‌ی y نقشه به z با علامت درست تبدیل می‌شود.
  const theta = Math.atan2(frame.dir.y, frame.dir.x)
  // محور عمق محلی z پس از چرخش در نقشه برابر (sin(theta), -cos(theta)) است؛
  // چون y نقشه رو به پایین است، مؤلفه‌ی y این‌جا منفی می‌شود.
  // علامت sw آن را با نرمال داخلی واقعی هم‌جهت می‌کند تا عمق ماژول داخل اتاق باشد.
  const localDepthInPlan = { x: frame.dir.y, y: -frame.dir.x }
  const sw = localDepthInPlan.x * frame.inward.x + localDepthInPlan.y * frame.inward.y >= 0 ? 1 : -1
  return {
    ...room,
    frame,
    length: frame.length,
    origin: { x: frame.from.x, z: room.maxY - frame.from.y },
    theta,
    sw,
    walls: layout.walls,
  }
}

// موقعیت و هدف دوربین برای هر نما.
// دوربین هر نمای اصلی بیرون از اتاق و روبه‌روی همان دیوار می‌نشیند و فاصله‌اش طوری حساب می‌شود
// که **کل آن نما** (عرض × ارتفاع دیوار، یا پلان اتاق برای نمای بالا) با حاشیه‌ی ۱۲٪ در کادر جا شود.
// پیش‌تر برای چهار نمای اصلی دوربین وسط اتاق بود، پس همه‌شان زوم روی مرکز اتاق می‌شدند.
// aspect نسبت عرض/ارتفاع کادر است تا روی صفحه‌های پهن هم نما بُرش نخورد.
// opts.pad حاشیه‌ی اختیاری (پیش‌فرض ۱٫۱۲) و opts.inset فاصله‌ی پیش‌آمدگی ماژول‌ها از دیوار است:
// کابینت‌های همان دیوار به دوربین نزدیک‌ترند، پس بدون این فاصله لبه‌هایشان از کادر بیرون می‌زند.
export function cameraFor(viewId, { W, D, H, minX = 0 }, aspect = 1.6, opts = {}) {
  const cx = minX + W / 2
  const cy = H / 2
  const cz = D / 2
  const far = Math.max(W, D, H)
  // زاویه‌ی دید دوربین ۴۵ درجه است (PerspectiveCamera در View3D)
  const tanV = Math.tan(THREE.MathUtils.degToRad(45) / 2)
  const tanH = tanV * Math.max(0.35, aspect)
  const margin = Number(opts.pad) > 0 ? Number(opts.pad) : 1.12
  const inset = Math.max(0, Number(opts.inset) || 0)
  // فاصله‌ی لازم تا مستطیل (عرض w، ارتفاع h) کامل در کادر دیده شود
  const dist = (w, h) => Math.max(h / (2 * tanV), w / (2 * tanH)) * margin
  // نمای «یک دیوار» برای اتاق با هر زاویه: دوربین عمود بر همان دیوار،
  // از سمت داخل اتاق و در ارتفاع وسط دیوار تا نما کامل و بدون کج‌شدگی دیده شود.
  if (viewId === 'wall' && opts.frame) {
    const f = opts.frame
    const wallHeight = Number(opts.height) || H
    const d = dist(f.length, wallHeight) + inset
    const mid = { x: (f.from.x + f.to.x) / 2, y: (f.from.y + f.to.y) / 2 }
    const baseZ = (Number.isFinite(opts.maxY) ? opts.maxY : f.from.y) - mid.y
    return {
      position: [mid.x + f.inward.x * d, wallHeight / 2, baseZ - f.inward.y * d],
      target: [mid.x, wallHeight / 2, baseZ],
    }
  }
  switch (viewId) {
    case 'front': {
      const d = dist(W, H) + inset
      return { position: [cx, cy, d], target: [cx, cy, 0] }
    }
    case 'back': {
      const d = dist(W, H) + inset
      return { position: [cx, cy, D - d], target: [cx, cy, D] }
    }
    case 'left': {
      const d = dist(D, H) + inset
      return { position: [minX + d, cy, cz], target: [minX, cy, cz] }
    }
    case 'right': {
      const d = dist(D, H) + inset
      return { position: [minX + W - d, cy, cz], target: [minX + W, cy, cz] }
    }
    case 'top': {
      // فاصله‌ی کادر پلان، و همیشه بالاتر از دیوارها تا لبه‌ی دیوارها جلوی دید را نگیرد
      const d = Math.max(dist(W, D) + H * 0.25, H * 1.05)
      // کمی جابه‌جایی در z تا محور بالا (up) تعریف‌شده بماند
      return { position: [cx, d, cz + 1], target: [cx, 0, cz] }
    }
    case 'all':
      return { position: [minX + W + far * 1.5, H + far, D + far * 1.5], target: [cx, cy, cz] }
    default:
      return { position: [minX + W + far * 0.8, H + far * 0.6, D + far * 0.8], target: [cx, cy, cz] }
  }
}

// دیوارهایی که دوربین بیرون‌شان است پنهان می‌شوند تا داخل اتاق دیده شود.
// با نرمال داخلی هر دیوار حساب می‌شود، پس با دیوار مورب هم درست کار می‌کند.
export function hiddenWallsOf(camPos, room) {
  const geo = room && room.geo
  const [x, , z] = camPos
  if (!geo) return { front: z < 0, back: z > room.D, left: x < 0, right: x > room.W }
  const out = {}
  geo.walls.forEach((w) => {
    // بردار دوربین از نقطه‌ی ابتدای دیوار، در دنیا (z = maxY - y)
    const dx = x - w.from.x
    const dz = z - (room.maxY - w.from.y)
    out[w.id] = dx * w.inward.x - dz * w.inward.y < 0
  })
  return out
}

// کلید رشته‌ای برای مقایسه‌ی سریع وضعیت دیوارها
export function wallsKey(hidden) {
  return Object.keys(hidden || {})
    .sort()
    .map((id) => (hidden[id] ? '1' : '0'))
    .join('')
}

// مکان و ابعاد یک ماژول در دستگاه محلی دیوار (گروه دیوار، چرخش و مبدأ را اضافه می‌کند).
// خروجی: { size, center, doorSize, doorCenter } در مختصات محلی: x روی طول دیوار، z عمق (با علامت sw).
export function placementShape(p, wallLength, space) {
  const left = leftEdge(p, wallLength)
  const depth = p.depth > 0 ? p.depth : DEFAULT_DEPTH
  const setback = Math.max(0, Number(p.setback) || 0)
  const y = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth) + p.height / 2
  const mid = left + p.width / 2
  const dt = DOOR_THICKNESS
  const sw = space && space.sw ? space.sw : 1
  return {
    size: [p.width, p.height, depth],
    center: [mid, y, sw * (setback + depth / 2)],
    doorSize: [p.width, p.height, dt],
    doorCenter: [mid, y, sw * (setback + depth + dt / 2)],
  }
}

// جعبه‌ی جهانی یک ماژول (برای ابعاد روی مدل در View3D): مرکز و جهت هر محور در دنیا
export function placementWorldBox(layout, p) {
  const space = wallSpace(layout, p.wall)
  if (!space) return null
  const shape = placementShape(p, layout.walls[p.wall] || space.length, space)
  const group = new THREE.Group()
  group.position.set(space.origin.x, 0, space.origin.z)
  group.rotation.y = space.theta
  group.updateMatrixWorld(true)
  const center = new THREE.Vector3(shape.center[0], shape.center[1], shape.center[2]).applyMatrix4(group.matrixWorld)
  const dir = (v) => new THREE.Vector3(v[0], v[1], v[2]).transformDirection(group.matrixWorld).toArray()
  return {
    size: shape.size,
    center: [center.x, center.y, center.z],
    widthDir: dir([1, 0, 0]),
    heightDir: dir([0, 1, 0]),
    depthDir: dir([0, 0, 1]),
  }
}

// ---------- جعبه و لبه ----------
// هر تکه‌ی سه‌بعدی یک جعبه با لبه‌ی تیره است (ظاهر SketchUp).
// opts.offset: لایه‌ی عمق برای قطعات هم‌صفحه (DEPTH_*).
function addEdges(geometry) {
  return new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry),
    new THREE.LineBasicMaterial({ color: EDGE_COLOR, transparent: true, opacity: 0.35 }),
  )
}

// ---------- بافت چوب (رندر واقع‌گرا) ----------
// هر پروژه سه اسلات چوب دارد (نما/بدنه/صفحه)؛ هر اسلات روی رنگ همان بخش می‌نشیند تا بدون
// دست‌زدن به همه‌ی box(...)ها، همه‌ی قطعه‌های همان رنگ بافت بگیرند.
let woodMap = {}
let woodImages = []
const woodTextureCache = new Map()

function setWoodContext(wood, colors = {}) {
  woodMap = {}
  const slots = wood && wood.slots ? wood.slots : null
  if (!slots) return
  woodImages = (wood && wood.images) || []
  const put = (color, ref) => {
    const key = woodColorKey(color)
    if (key && ref) woodMap[key] = ref
  }
  put(colors.body || BUILT_COLOR, slots.body)
  put(colors.facade || DOOR_COLOR, slots.facade)
  put(TOP_COLOR, slots.sheet)
}

function woodTextureOf(ref) {
  if (woodTextureCache.has(ref)) return woodTextureCache.get(ref)
  const canvas = woodSourceCanvas(ref, woodImages)
  if (!canvas) return null
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = THREE.RepeatWrapping
  map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.repeat.set(1 / WOOD_TILE_MM, 1 / WOOD_TILE_MM)
  map.anisotropy = 8
  // رگه‌ها به‌صورت برجستگی ملایم: همان تصویر به‌عنوان bump (رگه‌ی تیره = فرورفته)
  const bump = new THREE.CanvasTexture(canvas)
  bump.wrapS = THREE.RepeatWrapping
  bump.wrapT = THREE.RepeatWrapping
  bump.repeat.copy(map.repeat)
  const out = { map, bump }
  woodTextureCache.set(ref, out)
  return out
}

// متریال قطعه‌ها در یک جا: اگر رنگ این قطعه بافت چوب دارد، بافت روی متریال می‌نشیند
function materialFor(color, opts = {}) {
  const layer = Number(opts.offset) || 0
  const opacity = opts.opacity === undefined ? 1 : opts.opacity
  const params = {
    color,
    roughness: opts.roughness ?? 0.78,
    metalness: opts.metalness ?? 0.04,
    transparent: opacity < 1 || Boolean(opts.transparent),
    opacity,
    // دیوارهای نیمه‌شفاف نباید عمق قطعات پیش‌آمده را قفل کنند.
    depthWrite: opts.depthWrite === undefined ? true : opts.depthWrite,
    polygonOffset: layer > 0,
    polygonOffsetFactor: layer,
    polygonOffsetUnits: layer,
  }
  const ref = opts.wood === false ? '' : woodMap[woodColorKey(color)]
  const tex = ref ? woodTextureOf(ref) : null
  if (tex) {
    // تصویر چوب جای رنگ پایه را می‌گیرد (سفید = بدون رنگ‌آمیزی روی بافت)
    params.color = 0xffffff
    params.map = tex.map
    params.bumpMap = tex.bump
    params.bumpScale = 0.35
    params.roughness = 0.6
    params.metalness = 0.02
  }
  return new THREE.MeshStandardMaterial(params)
}

// UV جعبه: بر حسب میلی‌متر واقعی (نه ۰..۱) تا تکرار چوب روی قطعه‌ی کوچک و بزرگ یک اندازه باشد؛
// رگه (محور U بافت) در راستای ضلع بلندتر هر وجه می‌افتد: درب → عمودی، کف/سقف → افقی.
function woodUVBox(geometry, size, vertical = false) {
  const uv = geometry.attributes && geometry.attributes.uv
  if (!uv || uv.count < 24) return
  const [sx, sy, sz] = size
  const faces = [
    [sz, sy], [sz, sy], // ±X : (z, y)
    [sx, sz], [sx, sz], // ±Y : (x, z)
    [sx, sy], [sx, sy], // ±Z : (x, y)
  ]
  for (let f = 0; f < 6; f++) {
    const [du, dv] = faces[f]
    // درب (حتی درب پهن یک‌تکه) همیشه رگه‌ی عمودی می‌گیرد؛ بقیه: در راستای ضلع بلندتر وجه
    const swap = vertical && f >= 4 ? true : du < dv
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i
      const u = uv.getX(k) * du
      const v = uv.getY(k) * dv
      uv.setXY(k, swap ? v : u, swap ? u : v)
    }
  }
  uv.needsUpdate = true
}

// اکسترودها UVشان از قبل بر حسب میلی‌متر است؛ فقط قطعه‌ی بلندتر از عرض، رگه‌ی عمودی می‌گیرد
function woodUVExtrude(geometry, size, vertical = false) {
  if (!(vertical || size[1] > size[0] * 1.15)) return
  const uv = geometry.attributes && geometry.attributes.uv
  if (!uv) return
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getY(i), uv.getX(i))
  }
  uv.needsUpdate = true
}

function addBox(group, size, center, color, opts = {}) {
  const dims = size.map((v) => Math.max(1, Number(v) || 0))
  const geometry = new THREE.BoxGeometry(dims[0], dims[1], dims[2])
  woodUVBox(geometry, dims, Boolean(opts.isDoor))
  const material = materialFor(color, opts)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(center[0], center[1], center[2])
  mesh.castShadow = opts.castShadow !== false
  mesh.receiveShadow = true
  if (opts.placementId) mesh.userData.placementId = opts.placementId
  if (opts.label || opts.name) mesh.userData.name = opts.name || opts.label
  if (opts.pieceKey) mesh.userData.pieceKey = opts.pieceKey
  if (opts.isDoor) mesh.userData.isDoor = true
  group.add(mesh)
  if (opts.edges !== false) {
    const edges = addEdges(geometry)
    edges.position.copy(mesh.position)
    // لبه‌ها هم همان قطعه‌اند؛ وگرنه در نقشه‌ی انفجاری یک قطعه‌ی لبه‌ی جدا می‌ساختند
    edges.userData = { ...mesh.userData }
    group.add(edges)
  }
  return mesh
}

// منشور اکسترودشده‌ی یک‌تکه: مقطع در صفحه‌ی u-v است و در عمق w0..w1 اکسترود می‌شود (لبه‌ها هم مثل
// addBox رسم می‌شوند). هم برای حلقه‌ی قاب و هم برای ترکه‌های فارسی‌بر ۴۵° (چهارضلعی با سر مورب).
function addExtrudedBox(group, geometry, center, color, opts = {}) {
  const material = materialFor(color, opts)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(center[0], center[1], center[2])
  mesh.castShadow = opts.castShadow !== false
  mesh.receiveShadow = true
  if (opts.placementId) mesh.userData.placementId = opts.placementId
  if (opts.label || opts.name) mesh.userData.name = opts.name || opts.label
  if (opts.pieceKey) mesh.userData.pieceKey = opts.pieceKey
  if (opts.isDoor) mesh.userData.isDoor = true
  group.add(mesh)
  if (opts.edges !== false) {
    const edges = addEdges(geometry)
    edges.position.copy(mesh.position)
    // مثل addBox: لبه‌ها هم همان قطعه‌اند تا در نقشه‌ی انفجاری جدا نشوند
    edges.userData = { ...mesh.userData }
    group.add(edges)
  }
  return mesh
}

// حلقه‌ی مستطیلیِ یک‌تکه (قاب روکار یا حاشیه‌ی قاب داخلی/عمق داخلی): مقطع = مستطیل با حفره‌ی وسط که در
// عمق w0..w1 اکسترود می‌شود؛ پس لبه‌هایش فقط دو مستطیل بیرونی و درونی است — مثل پنل برجسته‌ی عمق خارجی،
// بدون درز ترکه‌ها و خط مورب.
function addRingBox(group, size, center, hole, color, opts = {}) {
  const w = Math.max(1, size[0])
  const h = Math.max(1, size[1])
  const d = Math.max(1, size[2])
  const hw = Math.max(1, Math.min(w - 2, Number(hole && hole.width) || 0))
  const hh = Math.max(1, Math.min(h - 2, Number(hole && hole.height) || 0))
  const shape = new THREE.Shape()
  shape.moveTo(-w / 2, -h / 2); shape.lineTo(w / 2, -h / 2); shape.lineTo(w / 2, h / 2); shape.lineTo(-w / 2, h / 2); shape.closePath()
  const path = new THREE.Path()
  path.moveTo(-hw / 2, -hh / 2); path.lineTo(-hw / 2, hh / 2); path.lineTo(hw / 2, hh / 2); path.lineTo(hw / 2, -hh / 2); path.closePath()
  shape.holes.push(path)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 1 })
  geometry.translate(0, 0, -d / 2)
  woodUVExtrude(geometry, size, Boolean(opts.isDoor))
  return addExtrudedBox(group, geometry, center, color, opts)
}

// کادر محلی ماژول در دستگاه دیوار: u روی طول دیوار (از لبه‌ی چپ ماژول)، v ارتفاع،
// w عمق از دیوار به سمت اتاق. چرخش و مبدأ را گروه دیوار اعمال می‌کند.
function localBox(p, wallLength, space, [u0, u1], [v0, v1], [w0, w1]) {
  const left = leftEdge(p, wallLength)
  // عقب‌نشینی از دیوار (mm): برای جزیره و تی‌وی وال که وسط اتاق می‌نشینند.
  const wanted = Math.max(0, Number(p.setback) || 0)
  const setback = wanted
  const s0 = w0 + setback
  const s1 = w1 + setback
  const x = [left + u0, left + u1]
  const sw = space && space.sw ? space.sw : 1
  const z = [sw * s0, sw * s1]
  return {
    size: [Math.abs(x[1] - x[0]), v1 - v0, Math.abs(z[1] - z[0])],
    center: [(x[0] + x[1]) / 2, (v0 + v1) / 2, (z[0] + z[1]) / 2],
  }
}


function addUBox(group, size, center, color, notch, opts = {}) {
  const w = Math.max(1, size[0]); const h = Math.max(1, size[1]); const d = Math.max(1, size[2])
  const a = Math.max(0, Math.min(w, notch.from)); const b = Math.max(a, Math.min(w, notch.to)); const cut = Math.max(0, Math.min(d, notch.depthTo))
  if (!(b > a) || !(cut > 0) || !(cut < d)) return addBox(group, size, center, color, opts)
  const shape = new THREE.Shape()
  shape.moveTo(-w / 2, -d / 2); shape.lineTo(-w / 2 + a, -d / 2); shape.lineTo(-w / 2 + a, -d / 2 + cut); shape.lineTo(-w / 2 + b, -d / 2 + cut); shape.lineTo(-w / 2 + b, -d / 2); shape.lineTo(w / 2, -d / 2); shape.lineTo(w / 2, d / 2); shape.lineTo(-w / 2, d / 2); shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); geometry.rotateX(Math.PI / 2); geometry.translate(0, h / 2, 0)
  const material = materialFor(color, opts)
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(center[0], center[1] - h / 2, center[2]); mesh.castShadow = opts.castShadow !== false; mesh.receiveShadow = true
  if (opts.placementId) mesh.userData.placementId = opts.placementId
  if (opts.label || opts.name) mesh.userData.name = opts.name || opts.label
  if (opts.pieceKey) mesh.userData.pieceKey = opts.pieceKey
  if (opts.isDoor) mesh.userData.isDoor = true
  group.add(mesh); return mesh
}

// ---------- بدنه‌ی ماژول ----------
// هر میز/کابینت از بغل‌ها، کف، سقف، پشت، درب‌ها و قطعات داخلی (قفسه/تقسیم/کشو از cabinet.js)
// ساخته می‌شود؛ همان قطعاتی که لیست برش از آن‌ها درست می‌شود. تاج/پاخور/صفحه جدا رسم می‌شوند.
const CURVE_SLICES = 24

function writeBox(group, p, wallLength, space, layout) {
  // ارتفاع نصب + پاخور: کابینت زمینی روی ورق پاخور می‌نشیند (همان plinthLift دوبعدی/صفحه‌ی کابینتی)
  const lift = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
  const box = (u0, u1, v0, v1, w0, w1, color, opts = {}) => {
    const left = leftEdge(p, wallLength)
    const cuts = layout ? wallCutRects(layout, p.wall, left + u0, left + u1, w0, w1, { v0: lift + v0, v1: lift + v1, ignoreColumns: true }) : []
    const rects = cuts.length ? cuts : [{ u0: left + u0, u1: left + u1, w0, w1 }]
    return rects.map((cut) => {
      const localU0 = cut.u0 - left
      const localU1 = cut.u1 - left
      const { size, center } = localBox(p, wallLength, space, [localU0, localU1], [v0 + lift, v1 + lift], [cut.w0, cut.w1])
      const columns = layout && opts.uShape ? columnNotches(layout, p.wall, cut.u0, cut.u1, cut.w0, cut.w1, lift + v0, lift + v1) : []
      if (columns.length) {
        const n = columns[0]
        return addUBox(group, size, center, color, { from: n.from - cut.u0, to: n.to - cut.u0, depthTo: n.depthTo - cut.w0 }, { placementId: p.id, label: p.name, pieceKey: opts.pieceKey })
      }
      // شیار ورق پشت: همان پنل یک‌تکه می‌ماند و فقط مقطعش شیار می‌خورد (نه برش/چند تکه)
      if (opts.groove) {
        const g = opts.groove
        const su = Math.max(1, size[0])
        const sv = Math.max(1, size[1])
        const sw = Math.max(1, size[2])
        // روی دیوارهایی که عمق محلی قرینه است (sw = -1) محور w برعکس z می‌شود؛ بدون این علامت
        // شیار به‌جای لبه‌ی عقب روی لبه‌ی جلوی پنل کنده می‌شد.
        const dir = space && space.sw === -1 ? -1 : 1
        if (g.axis === 'u') {
          const xa = dir * (g.from - cut.w0 - sw / 2)
          const xb = dir * (g.to - cut.w0 - sw / 2)
          const lo = Math.min(xa, xb)
          const hi = Math.max(xa, xb)
          if (lo > -sw / 2 + 0.5 && hi < sw / 2 - 0.5 && g.depth < sv - 1) {
            return addPrism(group, size, center, bottomGrooveProfile(sv, sw, lo, hi, g.depth), 'u', color, { placementId: p.id, label: p.name, ...opts })
          }
        } else {
          const ya = dir * (g.from - cut.w0 - sw / 2)
          const yb = dir * (g.to - cut.w0 - sw / 2)
          const lo = Math.min(ya, yb)
          const hi = Math.max(ya, yb)
          if (lo > -sw / 2 + 0.5 && hi < sw / 2 - 0.5 && g.depth < su - 1) {
            return addPrism(group, size, center, sideGrooveProfile(su, sw, lo, hi, g.depth, g.side), 'v', color, { placementId: p.id, label: p.name, ...opts })
          }
        }
      }
      return addBox(group, size, center, color, { placementId: p.id, label: p.name, ...opts })
    })
  }
  // قاب یک‌تکه: مستطیل بیرونی با حفره‌ی وسط (hole = عرض/ارتفاع بازشو) که در عمق w0..w1 اکسترود می‌شود.
  // برای دکور درب کلاسیک و هر جایی که قاب باید بدون درز ترکه‌ها رسم شود.
  box.ring = (u0, u1, v0, v1, w0, w1, hole, color, opts = {}) => {
    const { size, center } = localBox(p, wallLength, space, [u0, u1], [v0 + lift, v1 + lift], [w0, w1])
    return addRingBox(group, size, center, hole, color, { placementId: p.id, label: p.name, ...opts })
  }
  return box
}

// نمای خمیده: تکه‌های باریک روی قوس جلو، هر تکه به اندازه‌ی برآمدگی خودش جلو می‌آید
function addCurvedFront(group, p, wallLength, space, color, u0, u1, v0, v1, w0, thickness, opts = {}) {
  const slices = Math.max(6, CURVE_SLICES)
  for (let i = 0; i < slices; i += 1) {
    const a = u0 + ((u1 - u0) * i) / slices
    const b = u0 + ((u1 - u0) * (i + 1)) / slices
    const bow = bowOfPlacement(p, (a + b) / 2)
    const lift = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
    const { size, center } = localBox(p, wallLength, space, [a, b], [v0 + lift, v1 + lift], [w0 + bow, w0 + bow + thickness])
    addBox(group, size, center, color, { placementId: p.id, label: opts.name || p.name, offset: opts.offset })
  }
}

const FRONTED_BODIES = ['island', 'tv-wall', 'wardrobe-wall', 'tall-cabinet']
function hasFrontFacade(moduleId) {
  return FRONTED_BODIES.includes(moduleId)
}

// شیار ورق پشت در سه‌بعدی: عرض شیار = ضخامت ورق پشت، عمق ۸ میلی در ضخامت بغل/کف،
// فاصله‌ی ۲۰ میلی از لبه‌ی عقب. اگر جای کافی نباشد (عمق کم یا پنل نازک) شیار رسم نمی‌شود.
function backGrooveFit(groove, depth, t) {
  const g = backGrooveOf(groove)
  const room = g.inset + g.width < depth - 1 && g.depth < t - 1
  return { ...g, on: g.enabled && room }
}

// منشور یک‌تکه از یک مقطع دوبعدی؛ برای پنلی که داخلش شیار کنده شده است (یک قطعه، نه چند تکه).
// axis = 'v': مقطع در صفحه‌ی (طول، عمق) و اکسترود در راستای ارتفاع (بغل‌ها)
// axis = 'u': مقطع در صفحه‌ی (عمق، ارتفاع) و اکسترود در راستای طول (کف)
function addPrism(group, size, center, profile, axis, color, opts = {}) {
  const dims = size.map((v) => Math.max(1, Number(v) || 0))
  const length = Math.max(1, axis === 'u' ? dims[0] : dims[1])
  const points = profile.map(([x, y]) => new THREE.Vector2(x, y))
  // پادساعتگرد تا نرمال وجه‌ها رو به بیرون بماند
  const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? [...points].reverse() : points)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 1 })
  if (axis === 'u') {
    geometry.rotateY(-Math.PI / 2)
    geometry.translate(length / 2, 0, 0)
  } else {
    geometry.rotateX(Math.PI / 2)
    geometry.translate(0, length / 2, 0)
  }
  const material = materialFor(color, opts)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(center[0], center[1], center[2])
  mesh.castShadow = opts.castShadow !== false
  mesh.receiveShadow = true
  if (opts.placementId) mesh.userData.placementId = opts.placementId
  if (opts.label || opts.name) mesh.userData.name = opts.name || opts.label
  if (opts.pieceKey) mesh.userData.pieceKey = opts.pieceKey
  if (opts.isDoor) mesh.userData.isDoor = true
  group.add(mesh)
  if (opts.edges !== false) {
    const edges = addEdges(geometry)
    edges.position.copy(mesh.position)
    edges.userData = { ...mesh.userData }
    group.add(edges)
  }
  return mesh
}

// مقطع بغل با شیار روی وجه داخلی؛ side = 'max' بغل چپ (وجه داخلی رو به +u)، 'min' بغل راست
function sideGrooveProfile(su, sw, y0, y1, depth, side) {
  const x = su / 2
  const inner = x - depth
  const pts = [
    [-x, -sw / 2],
    [x, -sw / 2],
    [x, y0],
    [inner, y0],
    [inner, y1],
    [x, y1],
    [x, sw / 2],
    [-x, sw / 2],
  ]
  return side === 'min' ? pts.map(([a, b]) => [-a, b]) : pts
}

// مقطع کف با شیار روی وجه بالایی (شیار در راستای طول کف کشیده می‌شود)
function bottomGrooveProfile(sv, sw, x0, x1, depth) {
  const y = sv / 2
  const floor = y - depth
  return [
    [-sw / 2, -y],
    [sw / 2, -y],
    [sw / 2, y],
    [x1, y],
    [x1, floor],
    [x0, floor],
    [x0, y],
    [-sw / 2, y],
  ]
}

// مسیر مشترک پنل‌های بدنه (بغل، کف، سقف) با/بدون شیار ورق پشت
function bodyPanel(box, p, u0, u1, v0, v1, w0, w1, color, label, groove = null, extra = {}) {
  box(u0, u1, v0, v1, w0, w1, color, { name: `${p.name} · ${label}`, ...(groove ? { groove } : {}), ...extra })
}

// شیار بغل: از لبه‌ی عقب پنل به فاصله‌ی inset و روی وجه داخلی (side: max = بغل چپ)
function sideGrooveSpec(g, side) {
  return { axis: 'v', side, from: g.inset, to: g.inset + g.width, depth: g.depth }
}

// شیار کف: از لبه‌ی عقب به فاصله‌ی inset و روی وجه بالایی
function bottomGrooveSpec(g) {
  return { axis: 'u', from: g.inset, to: g.inset + g.width, depth: g.depth }
}

// ورق پشت: با شیار، داخل بغل‌ها و کف می‌نشیند و ضخامت واقعی‌اش (۳ میلی) رسم می‌شود
function backPanelBox(box, p, W, H, D, t, color, g, sidesOn, bottomOn, topOn) {
  const thickness = g.on ? g.width : t
  const u0 = sidesOn && g.on ? t - g.depth : t
  const u1 = sidesOn && g.on ? W - t + g.depth : W - t
  const v0 = bottomOn && g.on ? t - g.depth : 0
  const v1 = topOn ? H - t : H
  const w0 = g.on ? g.inset : 0
  box(u0, u1, v0, v1, w0, w0 + thickness, color, { name: `${p.name} · پشت`, offset: DEPTH_BACK })
}

// ماژول‌های باکس فر روی کابینت زمینی: دو بغل سرتاسری، کف (طبقه‌ی پایین)، قید میانی (فقط ماژول
// دوطبقه، جلو و عقب) و دو قید بالا (جلو و عقب) برای استحکام؛ بدون سقف و پشت.
function addTowerBox(group, p, wallLength, space, colors, t, ties = DEFAULT_TIES, layout = null) {
  const { width: W, height: H, depth: D } = p
  const box = writeBox(group, p, wallLength, space, layout)
  const comp = towerCompartments(p, t, ties)
  // قیدها خوابیده‌اند: عرض نوار (۸۰) در امتداد عمق، ضخامت (۱۶) در امتداد ارتفاع
  const tieDepth = Math.min(comp.tieWidth, D)
  const tieT = comp.tieThickness
  const tieLen = Math.max(1, W - 2 * t)
  const tie = (v0, v1, labelFront, labelBack) => {
    box(t, t + tieLen, v0, v1, D - tieDepth, D, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · ${labelFront}` })
    box(t, t + tieLen, v0, v1, 0, tieDepth, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · ${labelBack}` })
  }
  // کف تمام‌عرض و بغل‌ها روی کف می‌نشینند (نه کنارش)
  bodyPanel(box, p, 0, W, 0, t, 0, D, colors.body, 'کف')
  bodyPanel(box, p, 0, t, t, H, 0, D, colors.body, 'بغل چپ')
  bodyPanel(box, p, W - t, W, t, H, 0, D, colors.body, 'بغل راست')
  // قید بالا: رویه‌ی بالا ۱۸mm زیر لبه‌ی بالای ماژول (همان جای قبلی، ولی خوابیده)
  const topFrom = H - t - tieT
  if (topFrom > t + 1) tie(topFrom, topFrom + tieT, 'قید بالا جلو', 'قید بالا عقب')
  // ماژول دوطبقه: دو قید میانی (جلو و عقب) که ماکروویو روی آن‌ها می‌نشیند (رویه‌ی بالا = split)
  if (p.moduleId === 'oven-microwave-box') {
    const mid = comp.split - tieT
    if (mid > t + 1 && mid + tieT < topFrom + 1) tie(mid, mid + tieT, 'قید میانی جلو', 'قید میانی عقب')
  }
}

// «بدنه اضافه»: یک ورق ایستاده ۱۶mm هم‌جهت بغل یونیت (ضخامت در امتداد دیوار)؛
// یک تکه‌ی یک‌دست بدون بغل/کف/سقف/درب/پشت.
function addExtraPanel(group, p, wallLength, space, colors, layout = null) {
  const box = writeBox(group, p, wallLength, space, layout)
  box(0, p.width, 0, p.height, 0, Math.max(1, p.depth), colors.body, { name: p.name })
}

// دکور درب سبک کلاسیک (همان پنج حالت classicDoor.js). همه‌ی حالت‌ها دو شکل تمیز دارند تا روی درب
// خط اضافه‌ی برش طولی/عرضی نیفتد (درز ترکه‌های قاب دیده نمی‌شود):
// - بدون دکور: false (درب صاف = یک مکعب)
// - قاب داخلی/عمق داخلی: قابِ یک‌تکه (حلقه‌ی extrude در ضخامت کامل) + وسطِ پایین‌تر به اندازه‌ی عمق فرز؛
//   پس لبه‌ها فقط دور درب، لبه‌ی بازشو و لبه‌ی وسطِ فرورفته است (سایه‌ی پله‌ی CNC)
// - قاب خارجی: عیناً مثل عمق خارجی — درب تخت + یک قطعه‌ی برجسته و تمیز روی سطح جلو، فقط به شکل قاب
//   (حلقه‌ی یک‌تکه‌ی اکسترودشده به اندازه‌ی ضخامت قاب)؛ بدون درز ترکه‌ها و خط مورب
// - عمق خارجی: درب تخت + پنل برجسته‌ی وسط (به اندازه‌ی ضخامت پنل)
// همه‌ی شکل‌ها همان opts (pieceKey/name/isDoor) را دارند تا در نقشه‌ی انفجاری یک قطعه بمانند.
function addDecorDoorFace(box, u, v, w, color, doorDecor, opts = {}, t = DOOR_THICKNESS) {
  const d = doorDecorParts(u[1] - u[0], v[1] - v[0], doorDecor)
  if (!d) return false
  const [u0, u1] = u
  const [v0, v1] = v
  const [w0, w1] = w
  if (d.mode === 'frame-in' || d.mode === 'depth-in') {
    const mx = d.mode === 'frame-in' ? d.frame : d.marginX
    const my = d.mode === 'frame-in' ? d.frame : d.marginY
    const depth = Math.min(d.depth, Math.max(1, Math.round(t) - 2))
    // حلقه‌ی قاب/حاشیه در ضخامت کامل؛ حفره = بازشوی وسط (d.inner)
    box.ring(u0, u1, v0, v1, w0, w1, d.inner, color, opts)
    box(u0 + mx, u1 - mx, v0 + my, v1 - my, w0, w1 - depth, color, opts)
    return true
  }
  if (d.mode === 'frame-out') {
    // درب تخت + قابِ یک‌تکه‌ی برجسته با فاصله از لبه‌های درب (به اندازه‌ی ضخامت قاب) — هم‌ساختار عمق خارجی، فقط به شکل قاب
    box(u0, u1, v0, v1, w0, w1, color, opts)
    box.ring(u0 + d.marginX, u1 - d.marginX, v0 + d.marginY, v1 - d.marginY, w1, w1 + d.thickness, d.inner, color, opts)
    return true
  }
  // عمق خارجی: درب تخت + پنل برجسته‌ی وسط
  box(u0, u1, v0, v1, w0, w1, color, opts)
  box(u0 + d.marginX, u1 - d.marginX, v0 + d.marginY, v1 - d.marginY, w1, w1 + d.thickness, color, opts)
  return true
}

// بغل، کف، سقف و پشت ورقی؛ کمدها یک نمای سراسری هم دارند ولی باکس‌ها نه (لوازم داخلشان دیده می‌شود).
function addBodyOnly(group, p, wallLength, space, colors, t, layout, backGroove = DEFAULT_BACK_GROOVE, panels = null, ties = DEFAULT_TIES, doorDecor = null) {
  if (EXTRA_PANEL_IDS.includes(p.moduleId)) {
    addExtraPanel(group, p, wallLength, space, colors, layout)
    return
  }
  if (TOWER_BOX_IDS.includes(p.moduleId)) {
    addTowerBox(group, p, wallLength, space, colors, t, ties, layout)
    return
  }
  const { width: W, height: H, depth: D } = p
  const box = writeBox(group, p, wallLength, space, layout)
  const part = (label, extra = {}) => ({ name: `${p.name} · ${label}`, ...extra })
  // پنل‌ها از boxPanels می‌آید: باکس ظرفشویی/لباسشویی بین دو ماژول بغل کامل ندارد و به‌جای آن
  // دو نوار جلوی بغل (عمق ۸۰، ضخامت ۱۶، هم‌ارتفاع باکس) در دو طرف جلوی باکس رسم می‌شود
  const use = panels || { sides: true, top: hasTopPanel(p.moduleId), bottom: hasBottomPanel(p.moduleId) }
  const topOn = use.top !== false
  const bottomOn = use.bottom !== false
  const sidesOn = use.sides !== false
  const sideThk = Number(use.sideThickness) || t
  const sideDepth = Math.min(D, Number(use.sideDepth) || D)
  const strip = sideDepth < D - 1
  // نوار جلوی بغل لبه‌ی عقب ندارد، پس شیار ورق پشت هم ندارد
  const g = sidesOn && !strip ? backGrooveFit(backGroove, D, t) : { ...backGrooveOf(backGroove), on: false }
  if (sidesOn) {
    bodyPanel(box, p, 0, sideThk, 0, H, D - sideDepth, D, colors.body, 'بغل چپ', g.on ? sideGrooveSpec(g, 'max') : null)
    bodyPanel(box, p, W - sideThk, W, 0, H, D - sideDepth, D, colors.body, 'بغل راست', g.on ? sideGrooveSpec(g, 'min') : null)
  }
  if (bottomOn) bodyPanel(box, p, t, W - t, 0, t, 0, D, colors.body, 'کف', g.on ? bottomGrooveSpec(g) : null, { uShape: true })
  if (topOn) box(t, W - t, H - t, H, 0, D, colors.body, part('سقف'))
  // باکس‌های بدون پشت (یخچال، فر، ظرفشویی، لباسشویی) ورق پشت ندارند
  if (hasBackSheet(p.moduleId, p)) backPanelBox(box, p, W, H, D, t, colors.back, g, true, bottomOn, topOn)
  if (hasFrontFacade(p.moduleId)) {
    const frontOpts = part('نما', { offset: DEPTH_FACADE, isDoor: true })
    if (!addDecorDoorFace(box, [0, W], [0, H], [D, D + t], colors.facade, doorDecor, frontOpts, t)) {
      box(0, W, 0, H, D, D + t, colors.facade, frontOpts)
    }
  }
}

// پروفیل دستگیره‌ی مخفی L: نوار عمودی baseHeight زیر صفحه که projection عقب‌تر از رویه‌ی درب
// می‌نشیند و برگشت افقی projection در پایینش به سمت درب می‌آید. یک منشور یک‌تکه با مقطع L
// رسم می‌شود (نه دو مکعب) تا نقشه‌ی انفجاری آن را یک قطعه ببیند.
function addHiddenHandle(group, p, wallLength, space, color, handle, D, W, H, t) {
  const thk = Math.max(1, handle.thickness)
  const h = Math.max(thk + 1, handle.baseHeight)
  const P = Math.max(1, handle.projection)
  const lift = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
  const { size, center } = localBox(p, wallLength, space, [t, W - t], [H - h + lift, H + lift], [D - P - thk, D])
  const sx = Math.max(1, size[2]) / 2
  const sy = Math.max(1, size[1]) / 2
  const profile = [
    [-sx, -sy],
    [sx, -sy],
    [sx, -sy + thk],
    [-sx + thk, -sy + thk],
    [-sx + thk, sy],
    [-sx, sy],
  ]
  return addPrism(group, size, center, profile, 'u', color, {
    name: `${p.name} · دستگیره مخفی L`,
    offset: DEPTH_TIE,
  })
}

// حجم بسته‌ی یک ضلع قاب: مقطع چهارضلعی در صفحه‌ی (طول روی دیوار، ارتفاع) در بازه‌ی عمق
// [from, to] اکسترود می‌شود. چون از ExtrudeGeometry استفاده می‌شود، رو، پشت، لبه‌ی بیرونی،
// لبه‌ی داخلی و وجه فارسی‌بر همه ساخته می‌شوند و قطعه یک Solid واقعی است.
// رویه‌ی قاب: from = D + ۵۰ (سرِ مهار داخلی) تا + thickness؛ برگشت بیرونی: from/to تا انتهای عمق باکس.
function addFramePrism(group, p, wallLength, space, points, color, name, opts = {}) {
  const left = leftEdge(p, wallLength)
  const sw = space && space.sw ? space.sw : 1
  const lift = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
  const setback = Math.max(0, Number(p.setback) || 0)
  const from = Math.max(0, Number(opts.from) || 0) + setback
  const to = Math.max(from + 1, (Number(opts.to) || 0) + setback)
  const span = to - from
  const verts = points.map(([u, v]) => new THREE.Vector2(left + u, v + lift))
  // پادساعتگرد تا نرمال وجه‌ها رو به بیرون بماند
  const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(verts) ? [...verts].reverse() : verts)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: span, bevelEnabled: false, curveSegments: 1 })
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: DEPTH_FACADE,
    polygonOffsetUnits: DEPTH_FACADE,
  })
  const mesh = new THREE.Mesh(geometry, material)
  // مختصات z گروه دیوار با sw قرینه می‌شود؛ عمق اکسترود همیشه ۰..span است
  mesh.position.set(0, 0, sw > 0 ? from : -to)
  mesh.castShadow = true
  mesh.receiveShadow = true
  if (opts.placementId) mesh.userData.placementId = opts.placementId
  if (opts.pieceKey) mesh.userData.pieceKey = opts.pieceKey
  mesh.userData.name = name
  group.add(mesh)
  const edges = addEdges(geometry)
  edges.position.copy(mesh.position)
  edges.userData = { ...mesh.userData }
  group.add(edges)
  return mesh
}

// قاب نمای «باکس یخچال با قاب»: فریم سه‌طرفه‌ی MDF (چپ + بالا + راست) جلوی باکس با فارسی‌بر
// واقعی ۴۵° در دو گوشه‌ی بالا. مقاطع از fridgeFrameOutlines می‌آیند: دو ضلع عمودی سرِ بالایشان
// با خط ۴۵° بریده شده و ضلع بالا دو سر ۴۵° دارد؛ لبه‌ی فارسی‌بر هر گوشه بین دو ضلع مشترک است،
// پس قاب دهانه‌ی باکس را دور می‌زند و در گوشه‌ها بسته می‌شود.
// بسته‌شدن از پشت: هر ضلع از لبه‌ی بیرونی‌اش یک برگشت به ضخامت قاب دارد که به سمت عقب می‌رود —
// دو ضلع چپ و راست تا دیوار و ضلع بالا فقط ۱۰ سانتی‌متر؛ همین برگشت‌ها حجم قاب را از پشت می‌بندند.
// مهار داخلی: رویه‌ی قاب ۵۰ میلی‌متر جلوی لبه‌ی جلوی باکس، روی سرِ جلویی سه تکه‌ی مهار داخلی
// (fridgeFrameCleats: روی وجه داخلی بغل چپ/سقف/بغل راست، ۱۰۰ اورلب + ۵۰ بیرون) فیکس می‌شود؛
// برگشت بیرونی + رویه + مهار داخلی مقطع U دور لبه‌ی جلوی ورق باکس می‌سازند.
function addFridgeFrame(group, p, wallLength, space, colors, frameProfile = DEFAULT_FRAME_PROFILE, t = 18) {
  const g = fridgeFrameOutlines(p.width, p.height, frameProfile)
  if (!(g.band > 1) || !(g.outerWidth > 1) || !(g.outerHeight > 1)) return
  const D = p.depth
  const sides = [
    ['left', 'چپ'],
    ['top', 'بالا'],
    ['right', 'راست'],
  ]
  const back = fridgeFrameReturns(p.width, p.height, D, frameProfile)
  // رویه‌ی قاب: سه ضلع فارسی‌برخورده‌ی ۵۰ میلی‌متری (۳۴ روی لبه‌ی ورق و سرِ مهار + ۱۶ بیرون کادر
  // باکس)، ۵۰ میلی‌متر جلوی لبه‌ی جلوی باکس روی سرِ تکه‌های مهار داخلی
  sides.forEach(([key, label]) => {
    addFramePrism(
      group,
      p,
      wallLength,
      space,
      g.polygons[key],
      colors.facade,
      `${p.name} · ${FRIDGE_FRAME_TITLE} ${label}`,
      { from: back.band.from, to: back.band.to, placementId: p.id, pieceKey: `frame-${key}` },
    )
  })
  // برگشت‌های بیرونی پشت قاب: بستن قاب از پشت (کنارها تا دیوار، بالا ۱۰ سانتی‌متر)
  back.returns.forEach((r) => {
    if (!(r.to - r.from > 1)) return
    const label = sides.find(([key]) => key === r.side)?.[1] || r.side
    addFramePrism(
      group,
      p,
      wallLength,
      space,
      r.polygon,
      colors.facade,
      `${p.name} · ${FRIDGE_FRAME_TITLE} ${label} (برگشت)`,
      { from: r.from, to: r.to, placementId: p.id, pieceKey: `frame-${r.side}` },
    )
  })
  // تکه‌های مهار داخلی: از داخل باکس روی وجه داخلی بغل چپ/سقف/بغل راست، با ۵۰ میلی‌متر بیرون‌زدگی
  // از لبه‌ی جلوی باکس — هم‌گروه با همان ضلع قاب می‌مانند تا نقشه‌ی انفجاری سه قطعه‌ی قاب را جدا نکند
  const cleats = fridgeFrameCleats(p.width, p.height, D, frameProfile, t)
  cleats.cleats.forEach((c) => {
    if (!(c.to - c.from > 1)) return
    const label = sides.find(([key]) => key === c.side)?.[1] || c.side
    addFramePrism(
      group,
      p,
      wallLength,
      space,
      c.polygon,
      colors.facade,
      `${p.name} · ${FRIDGE_FRAME_TITLE} ${FRIDGE_FRAME_CLEAT_TITLE} ${label}`,
      { from: c.from, to: c.to, placementId: p.id, pieceKey: `frame-${c.side}` },
    )
  })
}

// بدنه‌ی صاف: بغل، کف، سقف، پشت، درب/کشو و قطعات داخلی
function addPlainCarcass(group, p, wallLength, space, colors, t, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, panels = null, layout = null, backGroove = DEFAULT_BACK_GROOVE, handleProfile = DEFAULT_HANDLE_PROFILE, doorDecor = null) {
  const { width: W, height: H, depth: D } = p
  const box = writeBox(group, p, wallLength, space, layout)
  const blind = blindInfo(p)
  const floors = floorsOf(p)
  const use = panels || { sides: true, top: hasTopPanel(p.moduleId), bottom: hasBottomPanel(p.moduleId) }
  const curved = curveInfo(p).on
  const sidesOn = use.sides !== false
  // باکس بین دو کابینت بغل ندارد، پس شیار هم معنا ندارد
  const g = sidesOn ? backGrooveFit(backGroove, D, t) : { ...backGrooveOf(backGroove), on: false }
  // دستگیره‌ی مخفی: نوار L داخل بالاترین ۵۰ میلی‌متر بدنه می‌نشیند، پس سقف و قید جلو
  // به اندازه‌ی ضخامت نوار و بیرون‌زدگی‌اش عقب می‌روند تا با پروفیل تداخل نکنند.
  const handle = handleFit(p, handleProfile)
  const setback = handle.baseRecess ? Math.min(Math.max(0, D - 4 * t), handle.projection + handle.thickness) : 0
  const topDepth = Math.max(1, D - setback)

  // هر پنل نام خودش را دارد؛ نقشه‌ی انفجاری قطعه‌ها را با همین نام از هم جدا می‌کند
  const part = (label, extra = {}) => ({ name: `${p.name} · ${label}`, ...extra })
  if (sidesOn) {
    bodyPanel(box, p, 0, t, 0, H, 0, D, colors.body, 'بغل چپ', g.on ? sideGrooveSpec(g, 'max') : null)
    bodyPanel(box, p, W - t, W, 0, H, 0, D, colors.body, 'بغل راست', g.on ? sideGrooveSpec(g, 'min') : null)
  }
  const bottomOn = use.bottom !== false && !isDrainer(floors[0])
  const topOn = use.top !== false
  if (bottomOn) bodyPanel(box, p, t, W - t, 0, t, 0, D, colors.body, 'کف', g.on ? bottomGrooveSpec(g) : null, { uShape: true })
  if (topOn) box(t, W - t, H - t, H, 0, topDepth, colors.body, part('سقف'))
  // پشت‌بند داخل شیار بغل‌ها و کف (یا بین بغل‌ها وقتی شیار خاموش است) — باکس‌های بدون پشت (یخچال، فر،
  // ظرفشویی، لباسشویی) پشت ندارند و فقط ورق‌های بالا، راست و چپ‌شان رسم می‌شود
  if (hasBackSheet(p.moduleId, p)) backPanelBox(box, p, W, H, D, t, colors.back, g, sidesOn, bottomOn, topOn)

  // قطعات داخلی از cabinet.js (قفسه، تقسیم، بدنه‌ی کشو، نمای کشو، درب آب‌چکان).
  // کلید هر قطعه `piece-i` است تا نقشه‌ی انفجاری همان قطعه را بشناسد.
  cabinetPieces(p, t, gaps, handleProfile).pieces.forEach((pc, i) => {
    const color = pc.material === 'facade' ? colors.facade : pc.material === 'back' ? colors.back : colors.body
    const opts = {
      pieceKey: `piece-${i}`,
      name: pieceLabel(pc.kind),
      offset: pc.material === 'facade' ? DEPTH_FACADE : 0,
      // همه‌ی نماها (درب، درب آب‌چکان، نمای کشو) با دکمه‌ی «کمرنگ کردن درب‌ها» محو می‌شوند
      isDoor: pc.material === 'facade',
    }
    if (curved && pc.material === 'facade' && pc.w[0] >= D - 1) {
      addCurvedFront(group, p, wallLength, space, color, pc.u[0], pc.u[1], pc.v[0], pc.v[1], D, t, opts)
    } else if (pc.material === 'facade' && addDecorDoorFace(box, pc.u, pc.v, pc.w, color, doorDecor, opts, t)) {
      // درب/جلوی کشوی قابدار: چند مکعب با همان pieceKey، پس یک قطعه‌ی واحد حساب می‌شوند
    } else {
      box(pc.u[0], pc.u[1], pc.v[0], pc.v[1], pc.w[0], pc.w[1], color, opts)
    }
  })

  // درب‌ها و نمای کشوها از cabinetPieces می‌آیند (یونیت خمیده با addCurvedFront رسم می‌شود)

  // بخش کور کنج: پنل پر پشت ماژول دیوار مجاور
  if (blind.on) {
    box(blind.blind[0], blind.blind[1], 0, H, D, D + t, colors.facade, { offset: DEPTH_FACADE, name: `${p.name} · پنل کنج کور` })
  }

  // قید (نوار اتصال) کابینت زمینی: یک قید در لبه‌ی جلوی بالا و دو قید در لبه‌ی پشتی (بالا و پایین)
  const tieWidth = Math.max(0, Number(ties && ties.width) || 0)
  const tieThickness = Math.max(0, Number(ties && ties.thickness) || 0)
  if (ties && ties.enabled !== false && isBaseCabinet(p) && tieWidth > 0 && tieThickness > 0 && H > t * 4) {
    const top = [H - t - tieWidth, H - t]
    box(t, W - t, top[0], top[1], D - tieThickness - setback, D - setback, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · قید جلو` })
    // قیدهای عقب پشتِ ورق پشت می‌نشینند (با شیار روشن، دقیقاً تا شیار) تا پشت را مهار کنند
    const rearEnd = g.on ? g.inset : tieThickness
    const rearStart = Math.max(0, rearEnd - tieThickness)
    box(t, W - t, top[0], top[1], rearStart, rearEnd, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · قید عقب بالا` })
    // قید عقب پایین، چسبیده به بالای کف (نه روی کف و شیار آن)
    const bottomOn = hasBottomPanel(p.moduleId)
    const lowV0 = bottomOn ? t : 0
    const lowV1 = Math.min(top[0], lowV0 + tieWidth)
    if (lowV1 - lowV0 > 1 && lowV1 < top[0]) {
      box(t, W - t, lowV0, lowV1, rearStart, rearEnd, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · قید عقب پایین` })
    }
  }

  // پروفیل دستگیره‌ی مخفی L زیر صفحه‌ی کابینت زمینی (درب‌ها به اندازه‌ی topCut کوتاه شده‌اند)
  if (handle.baseRecess && H > handle.baseHeight + t && topDepth > handle.projection + handle.thickness) {
    addHiddenHandle(group, p, wallLength, space, colors.body, handle, D, W, H, t)
  }
}

// بدنه‌ی خمیده: بدنه مثل حالت صاف است و فقط نما روی قوس ساخته می‌شود
function addCurvedCarcass(group, p, wallLength, space, colors, t, gaps = DEFAULT_GAPS, layout = null, backGroove = DEFAULT_BACK_GROOVE, handleProfile = DEFAULT_HANDLE_PROFILE) {
  addPlainCarcass(group, p, wallLength, space, colors, t, gaps, { enabled: false }, null, layout, backGroove, handleProfile)
}

// گوشه‌ی گرد: یک ربع استوانه در گوشه‌ی جلو، هم‌رنگ بدنه، به‌همراه تکه‌ی صاف جلوی آن
function addCornerPieces(group, p, wallLength, space, colors, t) {
  const info = cornerPiece(p, t)
  if (!info) return
  const { radius, sides, flapStart } = info
  const H = p.height
  const depth = p.depth
  sides.forEach((side) => {
    const left = side === 'left'
    const uCorner = left ? 0 : p.width
    const dir = left ? 1 : -1
    const radiusOut = radius + t / 2
    const geometry = new THREE.CylinderGeometry(radiusOut, radiusOut, H, 24, 1, false, left ? Math.PI : Math.PI / 2, Math.PI / 2)
    const material = new THREE.MeshStandardMaterial({ color: colors.body, roughness: 0.78, metalness: 0.04 })
    const mesh = new THREE.Mesh(geometry, material)
    // مرکز کمان در گوشه‌ی جلوی بغل، هم‌تراز رویه‌ی درب
    const centerU = uCorner + dir * (radius + t / 2)
    const centerW = depth + t - radius
    const lift = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
    const { size, center } = localBox(p, wallLength, space, [centerU, centerU], [0, H], [centerW, centerW])
    mesh.position.set(center[0], lift + H / 2, center[2])
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.placementId = p.id
    mesh.userData.name = `${p.name} · گوشه‌ی گرد`
    group.add(mesh)
    void size
    // تکه‌ی صاف هم‌تراز رویه‌ی درب تا انتهای یونیت
    const flapFrom = left ? radius : p.width - radius - CORNER_FLAP
    const flapTo = left ? radius + CORNER_FLAP : p.width - radius
    addBox(
      group,
      ...(() => {
        const boxed = localBox(p, wallLength, space, [flapFrom, flapTo], [0, H], [flapStart, depth + t])
        boxed.center[1] += (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
        return [boxed.size, boxed.center]
      })(),
      colors.facade,
      { placementId: p.id, label: `${p.name} · گوشه‌ی گرد`, offset: DEPTH_FACADE },
    )
  })
}

// انتخاب مسیر ساخت: خمیده / صاف + قطعات گوشه‌ی گرد
function addCarcass(group, p, wallLength, space, colors, t, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, panels = null, layout = null, backGroove = DEFAULT_BACK_GROOVE, handleProfile = DEFAULT_HANDLE_PROFILE, doorDecor = null) {
  if (!isCabinetModule(p.moduleId)) addBodyOnly(group, p, wallLength, space, colors, t, layout, backGroove, panels, ties, doorDecor)
  else if (curveInfo(p).on) addCurvedCarcass(group, p, wallLength, space, colors, t, gaps, layout, backGroove, handleProfile)
  else addPlainCarcass(group, p, wallLength, space, colors, t, gaps, ties, panels, layout, backGroove, handleProfile, doorDecor)
  if (cornerInfo(p).on) addCornerPieces(group, p, wallLength, space, colors, t)
}

// گروه محلی یک دیوار: مبدأ روی نقطه‌ی from و چرخش دیوار. هر ماژول و هر ران
// (پاخور، تاج، صفحه، یراق) یک گروه از این نوع می‌گیرد تا جعبه‌های محلی با هر زاویه‌ای بنشینند.
function wallGroup(parent, space) {
  const group = new THREE.Group()
  group.position.set(space.origin.x, 0, space.origin.z)
  group.rotation.y = space.theta
  parent.add(group)
  return group
}

// یک جعبه‌ی آزاد (مثل صفحه‌ی کابینتی) روی دیوار، با مختصات محلی همان دیوار
function addOnWall(parent, layout, wall, left, length, v, w, color, label = null) {
  const space = wallSpace(layout, wall)
  if (!space) return
  const group = wallGroup(parent, space)
  const offset = isFromRight(wall) ? space.length - left - length : left
  const { size, center } = localBox({ wall, width: length, offset, elevation: 0 }, space.length, space, [0, length], v, w)
  addBox(group, size, center, color, { label, offset: DEPTH_SHEET })
}

// پروفیل تزئینی خطی (تاج/پاخور کلاسیک): مقطع دوبعدی [w, v] (mm) در طول دیوار اکسترود می‌شود.
// w0 = صفحه‌ی پشت پروفیل از دیوار (mm)، v0 = کف نوار (mm)؛ مثل addOnWall در دستگاه همان دیوار.
function addProfileRun(parent, layout, wall, left, length, points, v0, w0, color, label = null) {
  const space = wallSpace(layout, wall)
  if (!space || !(length > 0) || !points || points.length < 3) return null
  const group = wallGroup(parent, space)
  const sw = space.sw || 1
  // پس از rotateY(π/2): x' = z (امتداد) و z' = -x (عمق)؛ برای z' = sw×(w0+w) باید x = -sw×(w0+w)
  const shapePts = points.map(([w, v]) => new THREE.Vector2(-sw * (w0 + w), v0 + v))
  const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(shapePts) ? [...shapePts].reverse() : shapePts)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1, length), bevelEnabled: false, curveSegments: 1 })
  geometry.rotateY(Math.PI / 2)
  geometry.translate(Math.max(0, Math.min(space.length, left)), 0, 0)
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04 })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  if (label) mesh.userData.name = label
  group.add(mesh)
  const edges = addEdges(geometry)
  edges.userData = { ...mesh.userData }
  group.add(edges)
  return mesh
}

// صفحه‌ی کابینتی: تکه‌ی قابل ساخت (یا سطح پیوسته‌ی سه‌بعدی) در صفحه‌ی افقی با
// - دوربرش ستون: لبه‌ی عقب (سمت دیوار) به اندازه‌ی عمق ستون کنده می‌شود
// - حفره‌های سینک/گاز
// - برش دیوارهای جلوآمده که از قبل تکه را جدا کرده است (این تابع فقط همان تکه را می‌سازد)
function addCountertopPiece(parent, layout, run, color, label = 'صفحه کابینت') {
  const space = wallSpace(layout, run.wall)
  if (!space) return null
  const group = wallGroup(parent, space)
  const sw = space.sw || 1
  const left = run.left
  const right = run.left + run.length
  const w0 = run.depthFrom || 0
  const w1 = w0 + Math.max(1, run.depth)
  const v0 = run.elevation
  const v1 = v0 + Math.max(1, run.thickness)
  // دوربرش ستون‌ها روی لبه‌ی عقب همین تکه؛ بازه‌های روی‌هم در یک کنده ادغام می‌شوند
  const bites = columnNotches(layout, run.wall, left, right, w0, w1, v0, v1)
    .map((n) => ({ a: Math.max(left, n.from), b: Math.min(right, n.to), d: Math.max(0, n.depthTo - w0) }))
    .filter((n) => n.b - n.a > 1 && n.d > 1)
    .sort((a, b) => a.a - b.a)
  const merged = []
  bites.forEach((n) => {
    const last = merged[merged.length - 1]
    if (last && n.a <= last.b + 1) last.b = Math.max(last.b, n.b)
    else merged.push({ ...n })
  })
  // چندضلعی در صفحه‌ی (طول، عمق)؛ بعد از آینه‌کردن دیوارهای برگشتی، جهت پادساعتگرد می‌شود
  const plan = [[left, w0]]
  merged.forEach((n) => {
    if (n.a > plan[plan.length - 1][0] + 0.5) plan.push([n.a, w0])
    plan.push([n.a, w0 + n.d])
    plan.push([n.b, w0 + n.d])
    plan.push([n.b, w0])
  })
  if (plan[plan.length - 1][0] < right - 0.5) plan.push([right, w0])
  plan.push([right, w1])
  plan.push([left, w1])
  // نقطه‌های تکراری (گاهی لبه‌ی کنده با لبه‌ی تکه یکی می‌شود) حذف می‌شوند
  const clean = plan.filter((pt, i) => i === 0 || Math.abs(pt[0] - plan[i - 1][0]) > 0.01 || Math.abs(pt[1] - plan[i - 1][1]) > 0.01)
  const points = clean.map(([x, y]) => new THREE.Vector2(x, sw * y))
  const shape = new THREE.Shape(THREE.ShapeUtils.isClockWise(points) ? [...points].reverse() : points)
  ;(run.holes || []).forEach((hole) => {
    const hu0 = Math.max(left, Math.min(right, hole.u0))
    const hu1 = Math.max(left, Math.min(right, hole.u1))
    const hw0 = Math.max(w0, Math.min(w1, hole.w0))
    const hw1 = Math.max(w0, Math.min(w1, hole.w1))
    const zA = sw * hw0
    const zB = sw * hw1
    const z0 = Math.min(zA, zB)
    const z1 = Math.max(zA, zB)
    if (!(hu1 - hu0 > 1) || !(z1 - z0 > 1)) return
    const path = new THREE.Path()
    path.moveTo(hu0, z0)
    path.lineTo(hu1, z0)
    path.lineTo(hu1, z1)
    path.lineTo(hu0, z1)
    path.closePath()
    shape.holes.push(path)
  })
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: v1 - v0, bevelEnabled: false, curveSegments: 1 })
  geometry.rotateX(Math.PI / 2)
  const material = materialFor(color, { roughness: 0.62, metalness: 0.05 })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(0, v1, 0)
  mesh.castShadow = true
  mesh.receiveShadow = true
  if (label) mesh.userData.name = label
  group.add(mesh)
  return mesh
}

// نقطه‌ی یراق: کره‌ی کوچک به شعاع r روی مختصات (x روی دیوار، y ارتفاع، w عمق از دیوار)
function addMarker(parent, layout, m) {
  const space = wallSpace(layout, m.wall)
  if (!space) return
  const group = wallGroup(parent, space)
  const r = 16
  const left = m.x - r
  const offset = isFromRight(m.wall) ? space.length - left - 2 * r : left
  const { center } = localBox({ wall: m.wall, width: 2 * r, offset, elevation: 0 }, space.length, space, [0, 2 * r], [m.y - r, m.y + r], [m.w - r, m.w + r])
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 12, 8),
    new THREE.MeshStandardMaterial({ color: MARKER_STYLE[m.type].color }),
  )
  mesh.position.set(...center)
  group.add(mesh)
}

// ابزار ساخت لوازم خانگی: جعبه و استوانه در مختصات محلی همان ماژول.
// v نسبت به کف ماژول گرفته می‌شود و این‌جا با ارتفاع نصب جمع می‌شود.
function applianceTools(group, p, wallLength, room) {
  const base = p.elevation
  // تکه‌ی جلویی (نمای درب/پنل) از بدنه جدا نام می‌گیرد تا نقشه‌ی انفجاری دو تکه‌ی جدا بسازد
  const partName = (w0) => `${p.name} · ${w0 >= p.depth - 60 ? 'نما' : 'بدنه'}`
  const box = (u0, u1, v0, v1, w0, w1, color, opts = {}) => {
    const { size, center } = localBox(p, wallLength, room, [u0, u1], [v0 + base, v1 + base], [w0, w1])
    // درب/نمای لوازم خانگی هم با دکمه‌ی «کمرنگ کردن درب‌ها» محو می‌شود
    const isDoor = w0 >= p.depth - 60
    addBox(group, size, center, color, { placementId: p.id, label: p.name, name: partName(w0), isDoor, offset: DEPTH_FACADE, ...opts })
  }
  // استوانه: axis = 'y' (افقی، مثل شعله‌ی گاز) یا 'depth' (رو به اتاق، مثل درب لباسشویی و دکمه‌ها)
  const cyl = (u, v, w, radius, height, axis, color, opts = {}) => {
    const { center } = localBox(p, wallLength, room, [u, u], [v + base, v + base], [w, w])
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.4,
      metalness: opts.metalness ?? 0.2,
      polygonOffset: true,
      polygonOffsetFactor: DEPTH_FACADE,
      polygonOffsetUnits: DEPTH_FACADE,
    })
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 28), material)
    mesh.position.set(...center)
    if (axis === 'depth') mesh.rotation.x = Math.PI / 2
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.placementId = p.id
    mesh.userData.name = `${p.name} · نما`
    mesh.userData.isDoor = true
    group.add(mesh)
  }
  return { W: p.width, H: p.height, D: p.depth, box, cyl }
}

// رنگ‌های یک ماژول: بدنه، نما و پشت. ورق/رنگ اختصاصی خود ماژول اولویت دارد، وگرنه رنگ پیش‌فرض پروژه.
// پشت: ورق پشت خودش؛ اگر ورق پشت انتخاب کرده ولی رنگش در انبار نیست (ورق حذف شده) رنگ پشت پروژه؛
// وگرنه هم‌رنگ بدنه‌ی همان ماژول.
function moduleColors(p, colors) {
  const bodyColor = colors.body || BUILT_COLOR
  const doorColor = colors.facade || DOOR_COLOR
  const backColor = colors.back || bodyColor
  const sheetColors = colors.sheetColors || {}
  const colorOf = (sheetId, fallback) => (sheetId && sheetColors[sheetId]) || fallback
  const own = p.backSheetId ? sheetColors[p.backSheetId] : ''
  return {
    body: colorOf(p.bodySheetId, bodyColor),
    facade: colorOf(p.facadeSheetId, doorColor),
    back: own || (p.backSheetId ? backColor : colorOf(p.bodySheetId, backColor)),
  }
}

// هندسه‌ی دستی برگشتی از اسکچ‌آپ: به‌جای قطعات پارامتریک همان مش ذخیره‌شده رسم می‌شود.
// مختصات مش محلی است: u روی طول دیوار از لبه‌ی چپ، v از کف یونیت (شامل پاخور)، w عمق رو به اتاق.
// قطعه‌هایی که نما/درب/کشو هستند (بر اساس نامشان) با دکمه‌ی «کمرنگ کردن درب‌ها» محو می‌شوند.
const FACADE_PIECE_RE = /درب|جلوی کشو|نما|کنج کور/
function addCustomGeometry(group, p, wallLength, space, pieces) {
  const left = leftEdge(p, wallLength)
  const y0 = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
  const sw = space && space.sw ? space.sw : 1
  pieces.forEach((piece, pi) => {
    if (!piece || !Array.isArray(piece.meshes)) return
    const pieceKey = `custom-${pi}`
    const pieceName = String(piece.name || `قطعه ${pi + 1}`)
    const isDoorPiece = FACADE_PIECE_RE.test(pieceName)
    piece.meshes.forEach((m) => {
      const verts = Array.isArray(m.vertices) ? m.vertices : []
      const tris = Array.isArray(m.triangles) ? m.triangles : []
      if (verts.length < 9 || tris.length < 3) return
      const count = Math.floor(verts.length / 3)
      const positions = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        positions[i * 3] = left + verts[i * 3]
        positions[i * 3 + 1] = y0 + verts[i * 3 + 1]
        positions[i * 3 + 2] = sw * verts[i * 3 + 2]
      }
      const index = []
      for (let i = 0; i + 2 < tris.length; i += 3) {
        const a = tris[i]
        const b = tris[i + 1]
        const c = tris[i + 2]
        if (a < 0 || b < 0 || c < 0 || a >= count || b >= count || c >= count) continue
        if (a === b || b === c || a === c) continue
        if (sw < 0) index.push(a, c, b)
        else index.push(a, b, c)
      }
      if (index.length < 3) return
      let geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      geometry.setIndex(index)
      // نرمال‌های تخت (مثل اسکچ‌آپ): بدون به‌اشتراک‌گذاشتن رأس‌ها بین وجه‌ها
      geometry = geometry.toNonIndexed()
      geometry.computeVertexNormals()
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(/^#[0-9a-fA-F]{6}$/.test(String(m.color || '')) ? m.color : '#cccccc'),
        roughness: 0.78,
        metalness: 0.04,
      })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.userData.placementId = p.id
      mesh.userData.name = `${p.name} · ${pieceName}`
      mesh.userData.pieceKey = pieceKey
      if (isDoorPiece) mesh.userData.isDoor = true
      group.add(mesh)
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry, 28),
        new THREE.LineBasicMaterial({ color: EDGE_COLOR, transparent: true, opacity: 0.35 }),
      )
      edges.userData = { ...mesh.userData }
      group.add(edges)
    })
  })
}

// یک ماژول (با لوازم داخل باکسش) را به گروه اضافه می‌کند.
// نمای سه‌بعدی کل اتاق و نقشه‌ی انفجاری هر دو از همین استفاده می‌کنند تا یک یونیت دقیقاً یک شکل ساخته شود.
// خروجی: true اگر بدنه‌ی ورقی (یا لوازم خانگی با پیکر) داشت، false اگر فقط یک جعبه‌ی ساده بود.
export function addPlacement(parent, layout, p, t, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, colors = {}, opts = {}) {
  const space = wallSpace(layout, p.wall)
  if (!space) return null
  // opts.local: بدون چرخش و مبدأ دیوار (نقشه‌ی انفجاری، همان محورهای محلی یونیت)
  const group = opts.local ? parent : wallGroup(parent, space)
  const wallLength = layout.walls[p.wall] || space.length
  // یونیتی که هندسه‌ی آن در اسکچ‌آپ دستی ویرایش شده: همان هندسه جای قطعات پارامتریک می‌نشیند
  if (p.customGeometry && Array.isArray(p.customGeometry.pieces) && p.customGeometry.pieces.length > 0) {
    addCustomGeometry(group, p, wallLength, space, p.customGeometry.pieces)
    return true
  }
  const shape = placementShape(p, wallLength, space)
  const isWindow = p.moduleId === 'window'
  if (isBuiltModule(p.moduleId)) {
    // باکس ظرفشویی/لباسشویی بین دو کابینت: بغل و سقف از همسایه‌ها و صفحه‌ی کابینتی
    const panels = boxPanels(layout, p)
    addCarcass(group, p, wallLength, space, moduleColors(p, colors), t, gaps, ties, panels, layout, opts.backGroove, opts.handleProfile, opts.doorDecor)
    // قاب نمای «باکس یخچال با قاب» (چپ + بالا + راست) جلوی باکس؛ «باکس یخچال» ساده قابی ندارد
    if (hasFridgeFrame(p.moduleId)) addFridgeFrame(group, p, wallLength, space, moduleColors(p, colors), opts.frameProfile, t)
    // لوازم داخل باکس (یخچال/فر/ظرفشویی/ماکروویو): با همان ابعاد فضای داخلی باکس رسم می‌شود.
    // ماژول دوطبقه‌ی باکس فر دو لوازم دارد (فر پایین، ماکروویو بالا)، پس چند شکل می‌آید.
    // Placement جداگانه‌ای ندارد، پس قطعه‌ی ورقی هم تولید نمی‌کند؛ کلیک روی آن همان باکس را انتخاب می‌کند.
    const insides = isCoffeeBar(p.moduleId) ? coffeeInsertShapes(p, wallLength, t, panels) : boxInsertShapes(p, wallLength, t, panels, ties)
    insides.forEach((inside) => {
      const virtual = {
        ...p,
        moduleId: inside.moduleId,
        name: inside.name,
        width: inside.width,
        height: inside.height,
        depth: inside.depth,
        // داخل باکس هم به اندازه‌ی پاخور بالا می‌رود تا با بدنه هم‌تراز بماند
        elevation: inside.bottom + plinthLift(p.moduleId, space.plinth),
        offset: offsetForLeft(inside.left, p.wall, wallLength, inside.width),
        // لوازم داخل نیچ کافی بار نزدیک لبه‌ی جلوی نیچ می‌نشینند (setback از خود شکل می‌آید)
        setback: inside.setback != null ? inside.setback : p.setback,
      }
      buildAppliance(inside.moduleId, applianceTools(group, virtual, wallLength, space))
    })
    return true
  }
  // لوازم خانگی پیکر اختصاصی دارند (یخچال، گاز، سینک، هود، فر، ظرفشویی، لباسشویی)
  if (isApplianceModule(p.moduleId) && buildAppliance(p.moduleId, applianceTools(group, p, wallLength, space))) return true
  addBox(group, shape.size, shape.center, isWindow ? GLASS_COLOR : APPLIANCE_COLOR, { opacity: isWindow ? 0.5 : 1, placementId: p.id, label: p.name })
  return false
}

// تمام اشیای صحنه را می‌سازد: کف، شبکه، دیوارها، ماژول‌ها، درب‌ها و صفحه‌ی کابینتی
// hidden: دیوارهایی که نباید رسم شوند (از hiddenWallsOf)
// markers: نقاط یراق (از hardwareMarkers)؛ روی دیوارهای پنهان رسم نمی‌شوند
// colors: رنگ ورق بدنه و نما از انبار (body/facade)؛ خالی باشد از رنگ پیش‌فرض استفاده می‌شود
// opts.onlyCountertop: فقط صفحه‌ی کابینتی (خام، با حفره‌های سینک/گاز و دوربرش ستون) رسم شود؛
// برای «نمایش خام صفحه» در نمای سه‌بعدی.
export function buildScene(layout, hidden, t, countertop, plinthSheet, crownSheet, markers = [], colors = {}, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, opts = {}) {
  const room = roomSize(layout)
  const { H, geo } = room
  const group = new THREE.Group()
  const hiddenMap = hidden || {}
  const onlyCountertop = Boolean(opts && opts.onlyCountertop)
  // بافت چوب پروژه (اسلات‌های نما/بدنه/صفحه) روی رنگ همان بخش‌ها سوار می‌شود
  setWoodContext(opts && opts.wood, colors)

  const grid = new THREE.GridHelper(Math.max(room.W, room.D) * 3, 30, 0x94a3b8, 0xcbd5e1)
  grid.position.set(room.minX + room.W / 2, 1, room.minY + room.D / 2)
  grid.renderOrder = 1
  grid.material.depthWrite = false
  group.add(grid)

  // دیوارها: نوار ضخامت‌دار بیرون هر ضلع اتاق، با چرخش همان ضلع
  if (!onlyCountertop) {
    geo.walls.forEach((wall) => {
      if (hiddenMap[wall.id]) return
      const space = wallSpace(layout, wall.id)
      if (!space) return
      const thickness = wall.thickness > 0 ? wall.thickness : WALL_THICKNESS
      const wallGroupNode = wallGroup(group, space)
      addBox(
        wallGroupNode,
        [space.length, H, thickness],
        [space.length / 2, H / 2, (-space.sw * thickness) / 2],
        WALL_COLOR,
        { opacity: 0.3, castShadow: false, depthWrite: false, offset: DEPTH_WALL },
      )
    })
  }

  // سطح رویی صفحه‌کابینتی هر ران + برش‌های سینک/گاز؛ یک بار حساب می‌شود تا هم صفحه با حفره
  // رسم شود و هم سینک/گاز روی همان سطح بنشیند.
  const topRuns = countertopVisualRuns(layout, countertop, { ignoreColumns: true })
  const surfaceTops = new Map()
  topRuns.forEach((run) => {
    (run.holes || []).forEach((hole) => surfaceTops.set(hole.id, run.elevation + run.thickness))
  })

  if (!onlyCountertop) {
    layout.placements.forEach((p) => {
      // سینک و گاز رومیزی روی سطح صفحه می‌نشینند: بدنه از سطح صفحه به پایین می‌رود
      // (نه این‌که از ارتفاع ثبت‌شده به بالا شناور بماند).
      const surfaceTop = surfaceTops.get(p.id)
      const placed = surfaceTop === undefined ? p : { ...p, elevation: surfaceApplianceElevation(p, surfaceTop) }
      addPlacement(group, layout, placed, t, gaps, ties, colors, { backGroove: opts.backGroove, handleProfile: opts.handleProfile, frameProfile: opts.frameProfile, doorDecor: opts.doorDecor })
    })

    ;((layout.room && layout.room.columns) || []).forEach((column) => {
      const space = wallSpace(layout, column.wall)
      if (!space) return
      const groupNode = wallGroup(group, space)
      const offset = isFromRight(column.wall) ? space.length - column.offset - column.width : column.offset
      const { size, center } = localBox({ wall: column.wall, width: column.width, offset, elevation: column.elevation }, space.length, space, [0, column.width], [0, column.height], [0, column.depth])
      addBox(groupNode, size, center, 0x94a3b8, { label: column.name || 'ستون', offset: DEPTH_WALL })
    })
  }

  // صفحه‌ی کابینتی: در نمای معمول سطح پیوسته (پل روی شکاف‌های اجرایی) و در «نمای خام»
  // دقیقاً همان تکه‌های قابل ساخت لیست برش. در هر دو حالت دوربرش ستون روی لبه‌ی عقب اعمال
  // می‌شود و در نمای خام، دیوارهای جلوآمده صفحه را واقعاً به چند تکه می‌شکنند.
  const topPieces = onlyCountertop
    ? countertopRuns(layout, countertop, { ignoreColumns: true })
    : countertopVisualRuns(layout, countertop, { ignoreColumns: true })
  topPieces.forEach((r) => {
    addCountertopPiece(group, layout, r, TOP_COLOR, 'صفحه کابینت')
  })

  // پاخور و تاج: اگر پروفیل تزئینی انتخاب شده باشد مقطع خطی در طول دیوار اکسترود می‌شود،
  // وگرنه همان ورق ساده‌ی قبلی (نوار جعبه‌ای) رسم می‌شود.
  if (!onlyCountertop) {
    const plinthShape = profileShapeOf(opts && opts.plinthProfile, 'plinth')
    if (plinthShape) {
      plinthProfileRuns(layout).forEach((r) => {
        const outline = profileOutline(plinthShape, r.height, r.maxDepth)
        addProfileRun(group, layout, r.wall, r.left, r.length, outline.points, 0, r.back, PLINTH_COLOR, 'پاخور')
      })
    } else {
      plinthSheetRuns(layout, plinthSheet).forEach((r) => {
        addOnWall(group, layout, r.wall, r.left, r.length, [0, r.height], [r.depthFrom, r.depthFrom + r.thickness], PLINTH_COLOR, 'پاخور')
      })
    }

    // تاج: نوار صاف بالای کابینت‌های هوایی از خط جلوی کم‌عمق‌ترین کابینت گروه — یا پروفیل تزئینی
    const crownShape = profileShapeOf(opts && opts.crownProfile, 'crown')
    if (crownShape) {
      crownBands(layout).forEach((b) => {
        const outline = profileOutline(crownShape, b.height)
        addProfileRun(group, layout, b.wall, b.left, b.length, outline.points, b.bottom, b.front ?? b.depth, CROWN_COLOR, 'تاج')
      })
    } else {
      crownSheetRuns(layout, crownSheet).forEach((r) => {
        addOnWall(group, layout, r.wall, r.left, r.length, [r.bottom, r.bottom + r.height], [r.depthFrom, r.depthFrom + r.thickness], CROWN_COLOR, 'تاج')
      })
    }

    // پرکن و پنل برگشتی شکاف کنج: شکاف بین یونیت روی دیوار برگشتی و ردیف کابینت دیوار عمود
    // با یک پرکن هم‌جنس درب (هم‌سطح خط جلو) و یک پوستِ تمام‌شده روی کناره‌ی همسایه بسته می‌شود.
    allFillers(layout).forEach((r) => {
      addOnWall(group, layout, r.wall, r.left, r.length, [r.elevation, r.elevation + r.height], [r.depthFrom, r.depthTo], DOOR_COLOR, 'پرکن')
      if (r.returnDepth > 1) {
        addOnWall(group, layout, r.wall, r.returnLeft, r.returnLength, [r.elevation, r.elevation + r.height], [r.returnW0, r.returnW1], DOOR_COLOR, 'پنل برگشتی')
      }
    })

    markers.forEach((m) => {
      if (hiddenMap[m.wall]) return
      addMarker(group, layout, m)
    })
  }

  return group
}
