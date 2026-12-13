import * as THREE from 'three'
import { leftEdge, isFromRight, isBuiltModule, hasTopPanel, hasBottomPanel, plinthLift, plinthSheetRuns, crownSheetRuns, countertopVisualRuns, columnNotches, allFillers, wallCutRects, boxInsertShape, boxPanels, offsetForLeft, blindInfo, surfaceApplianceElevation } from './layout.js'
import { isBaseCabinet, isCabinetModule, isDrainer, cabinetPieces, pieceLabel, floorsOf } from './cabinet.js'
import { curveInfo, cornerInfo, cornerPiece, bowOfPlacement, CORNER_FLAP } from './curve.js'
import { MARKER_STYLE } from './hardware.js'
import { DEFAULT_GAPS, DEFAULT_TIES } from './storage.js'
import { isApplianceModule } from './modules.js'
import { roomGeometry } from './room.js'
import { buildAppliance } from './appliances3d.js'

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
const CROWN_COLOR = 0xa8a29e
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

function addBox(group, size, center, color, opts = {}) {
  const dims = size.map((v) => Math.max(1, Number(v) || 0))
  const geometry = new THREE.BoxGeometry(dims[0], dims[1], dims[2])
  const layer = Number(opts.offset) || 0
  const opacity = opts.opacity === undefined ? 1 : opts.opacity
  const material = new THREE.MeshStandardMaterial({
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
  })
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
  const material = new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.78, metalness: opts.metalness ?? 0.04 })
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(center[0], center[1] - h / 2, center[2]); mesh.castShadow = opts.castShadow !== false; mesh.receiveShadow = true
  if (opts.placementId) mesh.userData.placementId = opts.placementId
  if (opts.label || opts.name) mesh.userData.name = opts.name || opts.label
  if (opts.pieceKey) mesh.userData.pieceKey = opts.pieceKey
  group.add(mesh); return mesh
}

// ---------- بدنه‌ی ماژول ----------
// هر میز/کابینت از بغل‌ها، کف، سقف، پشت، درب‌ها و قطعات داخلی (قفسه/تقسیم/کشو از cabinet.js)
// ساخته می‌شود؛ همان قطعاتی که لیست برش از آن‌ها درست می‌شود. تاج/پاخور/صفحه جدا رسم می‌شوند.
const CURVE_SLICES = 24

function writeBox(group, p, wallLength, space, layout) {
  // ارتفاع نصب + پاخور: کابینت زمینی روی ورق پاخور می‌نشیند (همان plinthLift دوبعدی/صفحه‌ی کابینتی)
  const lift = (Number(p.elevation) || 0) + plinthLift(p.moduleId, space && space.plinth)
  return (u0, u1, v0, v1, w0, w1, color, opts = {}) => {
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
      return addBox(group, size, center, color, { placementId: p.id, label: p.name, ...opts })
    })
  }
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

// ماژول بدنه‌دار بدون طبقه‌بندی چندطبقه (جزیره، تی‌وی وال، کمد دیواری، کمد ایستاده، باکس‌ها):
// بغل، کف، سقف و پشت ورقی؛ کمدها یک نمای سراسری هم دارند ولی باکس‌ها نه (لوازم داخلشان دیده می‌شود).
function addBodyOnly(group, p, wallLength, space, colors, t, layout) {
  const { width: W, height: H, depth: D } = p
  const box = writeBox(group, p, wallLength, space, layout)
  const part = (label, extra = {}) => ({ name: `${p.name} · ${label}`, ...extra })
  const topOn = hasTopPanel(p.moduleId)
  box(0, t, 0, H, 0, D, colors.body, part('بغل چپ'))
  box(W - t, W, 0, H, 0, D, colors.body, part('بغل راست'))
  if (hasBottomPanel(p.moduleId)) box(t, W - t, 0, t, 0, D, colors.body, part('کف', { uShape: true }))
  if (topOn) box(t, W - t, H - t, H, 0, D, colors.body, part('سقف'))
  box(t, W - t, t, topOn ? H - t : H, 0, t, colors.back, part('پشت', { offset: DEPTH_BACK }))
  if (hasFrontFacade(p.moduleId)) box(0, W, 0, H, D, D + t, colors.facade, part('نما', { offset: DEPTH_FACADE, isDoor: true }))
}

// بدنه‌ی صاف: بغل، کف، سقف، پشت، درب/کشو و قطعات داخلی
function addPlainCarcass(group, p, wallLength, space, colors, t, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, panels = null, layout = null) {
  const { width: W, height: H, depth: D } = p
  const box = writeBox(group, p, wallLength, space, layout)
  const blind = blindInfo(p)
  const floors = floorsOf(p)
  const use = panels || { sides: true, top: hasTopPanel(p.moduleId), bottom: hasBottomPanel(p.moduleId) }
  const curved = curveInfo(p).on

  // هر پنل نام خودش را دارد؛ نقشه‌ی انفجاری قطعه‌ها را با همین نام از هم جدا می‌کند
  const part = (label, extra = {}) => ({ name: `${p.name} · ${label}`, ...extra })
  if (use.sides !== false) {
    box(0, t, 0, H, 0, D, colors.body, part('بغل چپ'))
    box(W - t, W, 0, H, 0, D, colors.body, part('بغل راست'))
  }
  const bottomOn = use.bottom !== false && !isDrainer(floors[0])
  const topOn = use.top !== false
  if (bottomOn) box(t, W - t, 0, t, 0, D, colors.body, part('کف', { uShape: true }))
  if (topOn) box(t, W - t, H - t, H, 0, D, colors.body, part('سقف'))
  // پشت‌بند داخل بغل‌ها و بین کف/سقف
  box(t, W - t, bottomOn ? t : 0, topOn ? H - t : H, 0, t, colors.back, part('پشت', { offset: DEPTH_BACK }))

  // قطعات داخلی از cabinet.js (قفسه، تقسیم، بدنه‌ی کشو، نمای کشو، درب آب‌چکان).
  // کلید هر قطعه `piece-i` است تا نقشه‌ی انفجاری همان قطعه را بشناسد.
  cabinetPieces(p, t, gaps).pieces.forEach((pc, i) => {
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
    } else {
      box(pc.u[0], pc.u[1], pc.v[0], pc.v[1], pc.w[0], pc.w[1], color, opts)
    }
  })

  // درب‌ها و نمای کشوها از cabinetPieces می‌آیند (یونیت خمیده با addCurvedFront رسم می‌شود)

  // بخش کور کنج: پنل پر پشت ماژول دیوار مجاور
  if (blind.on) {
    box(blind.blind[0], blind.blind[1], 0, H, D, D + t, colors.facade, { offset: DEPTH_FACADE, name: `${p.name} · پنل کنج کور` })
  }

  // قید (نوار اتصال) کابینت زمینی: دو نوار افقی بالا، جلو و عقب
  const tieWidth = Math.max(0, Number(ties && ties.width) || 0)
  const tieThickness = Math.max(0, Number(ties && ties.thickness) || 0)
  if (ties && ties.enabled !== false && isBaseCabinet(p) && tieWidth > 0 && tieThickness > 0 && H > t * 4) {
    const v = [H - t - tieWidth, H - t]
    box(t, W - t, v[0], v[1], D - tieThickness, D, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · قید جلو` })
    box(t, W - t, v[0], v[1], 0, tieThickness, TIE_COLOR, { offset: DEPTH_TIE, name: `${p.name} · قید عقب` })
  }
}

// بدنه‌ی خمیده: بدنه مثل حالت صاف است و فقط نما روی قوس ساخته می‌شود
function addCurvedCarcass(group, p, wallLength, space, colors, t, gaps = DEFAULT_GAPS, layout = null) {
  addPlainCarcass(group, p, wallLength, space, colors, t, gaps, { enabled: false }, null, layout)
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
function addCarcass(group, p, wallLength, space, colors, t, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, panels = null, layout = null) {
  if (!isCabinetModule(p.moduleId)) addBodyOnly(group, p, wallLength, space, colors, t, layout)
  else if (curveInfo(p).on) addCurvedCarcass(group, p, wallLength, space, colors, t, gaps, layout)
  else addPlainCarcass(group, p, wallLength, space, colors, t, gaps, ties, panels, layout)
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

// ورق افقی با حفره (صفحه‌ی کابینتی): مستطیل به ابعاد ران، سوراخ‌های سینک/گاز داخلش.
// شکل در صفحه‌ی (x محلی دیوار، z عمق) ساخته می‌شود و با extrude ضخامت می‌گیرد.
function addSheetWithHoles(parent, layout, wall, left, length, v, w, holes, color, label = null) {
  const space = wallSpace(layout, wall)
  if (!space) return null
  const group = wallGroup(parent, space)
  const sw = space.sw || 1
  const [v0, v1] = v
  const zA = sw * w[0]
  const zB = sw * w[1]
  const z0 = Math.min(zA, zB)
  const z1 = Math.max(zA, zB)
  const shape = new THREE.Shape()
  shape.moveTo(left, z0)
  shape.lineTo(left + length, z0)
  shape.lineTo(left + length, z1)
  shape.lineTo(left, z1)
  shape.closePath()
  ;(holes || []).forEach((hole) => {
    const hu0 = Math.max(left, Math.min(left + length, hole.u0))
    const hu1 = Math.max(left, Math.min(left + length, hole.u1))
    const hz0 = Math.min(sw * hole.w0, sw * hole.w1)
    const hz1 = Math.max(sw * hole.w0, sw * hole.w1)
    if (!(hu1 - hu0 > 1) || !(hz1 - hz0 > 1)) return
    const path = new THREE.Path()
    path.moveTo(hu0, hz0)
    path.lineTo(hu1, hz0)
    path.lineTo(hu1, hz1)
    path.lineTo(hu0, hz1)
    path.closePath()
    shape.holes.push(path)
  })
  const thickness = Math.max(1, v1 - v0)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
  geometry.rotateX(Math.PI / 2)
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05 })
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

// یک ماژول (با لوازم داخل باکسش) را به گروه اضافه می‌کند.
// نمای سه‌بعدی کل اتاق و نقشه‌ی انفجاری هر دو از همین استفاده می‌کنند تا یک یونیت دقیقاً یک شکل ساخته شود.
// خروجی: true اگر بدنه‌ی ورقی (یا لوازم خانگی با پیکر) داشت، false اگر فقط یک جعبه‌ی ساده بود.
export function addPlacement(parent, layout, p, t, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, colors = {}, opts = {}) {
  const space = wallSpace(layout, p.wall)
  if (!space) return null
  // opts.local: بدون چرخش و مبدأ دیوار (نقشه‌ی انفجاری، همان محورهای محلی یونیت)
  const group = opts.local ? parent : wallGroup(parent, space)
  const wallLength = layout.walls[p.wall] || space.length
  const shape = placementShape(p, wallLength, space)
  const isWindow = p.moduleId === 'window'
  if (isBuiltModule(p.moduleId)) {
    // باکس ظرفشویی/لباسشویی بین دو کابینت: بغل و سقف از همسایه‌ها و صفحه‌ی کابینتی
    const panels = boxPanels(layout, p)
    addCarcass(group, p, wallLength, space, moduleColors(p, colors), t, gaps, ties, panels, layout)
    // لوازم داخل باکس (یخچال/فر/ظرفشویی): با همان ابعاد فضای داخلی باکس رسم می‌شود.
    // Placement جداگانه‌ای ندارد، پس قطعه‌ی ورقی هم تولید نمی‌کند؛ کلیک روی آن همان باکس را انتخاب می‌کند.
    const inside = boxInsertShape(p, wallLength, t, panels)
    if (inside) {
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
      }
      buildAppliance(inside.moduleId, applianceTools(group, virtual, wallLength, space))
    }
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
      addPlacement(group, layout, placed, t, gaps, ties, colors)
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

  countertopVisualRuns(layout, countertop, { ignoreColumns: true }).forEach((r) => {
    // صفحه با حفره‌ی سینک/گاز رسم می‌شود تا لوازم داخلِ صفحه بنشیند، نه روی آن
    addSheetWithHoles(group, layout, r.wall, r.left, r.length, [r.elevation, r.elevation + r.thickness], [r.depthFrom || 0, (r.depthFrom || 0) + r.depth], r.holes || [], TOP_COLOR, 'صفحه کابینت')
  })

  // ورق پاخور: فضای خالی زیر کابینت‌های زمینی با رنگ متفاوت پوشانده می‌شود
  if (!onlyCountertop) {
    plinthSheetRuns(layout, plinthSheet).forEach((r) => {
      addOnWall(group, layout, r.wall, r.left, r.length, [0, r.height], [r.depthFrom, r.depthFrom + r.thickness], PLINTH_COLOR, 'پاخور')
    })

    // تاج: نوار صاف بالای کابینت‌های هوایی، از خط جلوی کم‌عمق‌ترین کابینت گروه شروع می‌شود
    crownSheetRuns(layout, crownSheet).forEach((r) => {
      addOnWall(group, layout, r.wall, r.left, r.length, [r.bottom, r.bottom + r.height], [r.depthFrom, r.depthFrom + r.thickness], CROWN_COLOR, 'تاج')
    })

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
