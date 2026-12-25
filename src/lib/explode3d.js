import * as THREE from 'three'
import { addPlacement, wallSpace } from './scene3d.js'
import { leftEdge, plinthLift } from './layout.js'
import { isCabinetModule, cabinetPieces } from './cabinet.js'
import { DEFAULT_GAPS, DEFAULT_TIES } from './storage.js'

// شدت باز شدن قطعات در نقشه‌ی انفجاری، نسبت به ابعاد خود یونیت:
// بغل‌ها به چپ/راست، کف/سقف به پایین/بالا و درب/پشت در راستای عمق باز می‌شوند.
const EXPLODE_U = 0.55
const EXPLODE_V = 0.55
const EXPLODE_W = 0.75

// مختصات محلی یونیت: u روی طول دیوار (از لبه‌ی چپ ماژول)، v ارتفاع از کف یونیت و
// w عمق از دیوار به سمت اتاق — همان دستگاه localBox، ولی برعکس (جهانی → محلی).
// بدنه در حالت opts.local ساخته می‌شود، پس محور z محلی با علامت sw عمق را نشان می‌دهد.
function unitFrame(placement, layout) {
  const space = wallSpace(layout, placement.wall)
  const left = leftEdge(placement, layout.walls[placement.wall] || (space ? space.length : 0))
  const sw = space && space.sw ? space.sw : 1
  // کابینت زمینی روی پاخور می‌نشیند، پس مبدأ ارتفاع در بدنه هم همان‌جاست
  const y0 = (Number(placement.elevation) || 0) + plinthLift(placement.moduleId, layout.plinth)
  const toLocal = (point) => ({ u: point.x - left, v: point.y - y0, w: sw * point.z })
  const axis = (u, v, w) => new THREE.Vector3(u, v, sw * w)
  return { toLocal, axis }
}

// جهت باز شدن قطعه‌هایی که «مرکز» آن‌ها گمراه‌کننده است (مثل پشت جعبه‌ی کشو که نزدیک جلوی
// یونیت است و با مرکز قطعه روی نمای کشو می‌افتاد). کلید هر قطعه در scene3d همان `piece-N`
// بر اساس ترتیب خروجی cabinetPieces است، پس راهنما را از همان منبع می‌خوانیم.
function explodeHints(placement, thickness, gaps, handleProfile) {
  const map = new Map()
  if (!isCabinetModule(placement.moduleId)) return map
  cabinetPieces(placement, thickness, gaps, handleProfile).pieces.forEach((pc, i) => {
    if (pc.explode) map.set(`piece-${i}`, pc.explode)
  })
  return map
}

// تکه‌های «عقب شیار» و «جلوی شیار» بخشی از همان پنل بغل/کف‌اند، نه قطعه‌ی جدا؛
// اگر جدا بمانند، یک بغل به سه قطعه با جهت‌های مختلف پخش می‌شود و نقشه به‌هم می‌ریزد.
function panelName(name) {
  return String(name || '').replace(/ · (?:عقب شیار|جلوی شیار)$/, '')
}

// قطعه‌های یونیت را دسته می‌کند: هر جسم و لبه‌اش با هم (کلید قطعه)، تکه‌های یک قطعه‌ی خمیده با هم
// (مثل ۲۴ تکه‌ی جلو قوس) و اجزای یک لوازم خانگی داخل باکس با هم می‌مانند.
function groupPieces(group, placement) {
  const map = new Map()
  group.children.forEach((obj) => {
    const name = panelName(obj.userData.name || placement.name)
    const key = obj.userData.pieceKey || `name:${name}`
    let piece = map.get(key)
    if (!piece) {
      piece = { key, name, count: 0, objects: [], box: new THREE.Box3() }
      map.set(key, piece)
    }
    piece.objects.push(obj)
    if (obj.isMesh) piece.count += 1
    piece.box.expandByObject(obj)
  })
  return [...map.values()]
}

/**
 * نقشه‌ی انفجاری یک یونیت.
 * همان بدنه‌ای که در نمای سه‌بعدی دیده می‌شود ساخته می‌شود (با همان ورق‌ها، درزها، قیدها و
 * لوازم داخل باکس) و بعد هر قطعه از مرکز یونیت در جهت خودش بیرون می‌آید.
 * @returns {{ group, parts, setAmount, bounds, viewDir, dispose }}
 * parts: [{ index, name, count, origin, direction, at }] — at موقعیت فعلی مرکز قطعه است (برای شماره‌ی روی نقشه)
 */
export function buildExplodedUnit(layout, placement, opts = {}) {
  const { thickness = 18, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, colors = {}, backGroove, handleProfile, frameProfile, doorDecor = null } = opts
  const group = new THREE.Group()
  addPlacement(group, layout, placement, thickness, gaps, ties, colors, { local: true, backGroove, handleProfile, frameProfile, doorDecor })
  group.updateMatrixWorld(true)

  const frame = unitFrame(placement, layout)
  const halfW = Math.max(1, placement.width / 2)
  const halfH = Math.max(1, placement.height / 2)
  const halfD = Math.max(1, placement.depth / 2)
  const clamp = (v) => Math.max(-1, Math.min(1, v))
  const hints = explodeHints(placement, thickness, gaps, handleProfile)

  const pieces = groupPieces(group, placement)
  pieces.forEach((piece, i) => {
    const center = piece.box.getCenter(new THREE.Vector3())
    const local = frame.toLocal(center)
    // هر محور جدا حساب می‌شود: قطعه‌ای که وسط یونیت است جابه‌جا نمی‌شود،
    // قطعه‌ی چسبیده به یک لبه فقط در همان جهت باز می‌شود (مثل بغل، کف، سقف و درب).
    const fu = clamp((local.u - halfW) / halfW)
    const fv = clamp((local.v - halfH) / halfH)
    const fw = clamp((local.w - halfD) / halfD)
    // راهنمای صریح (اگر باشد) جای محاسبه‌ی مرکز را می‌گیرد
    const hint = hints.get(piece.key)
    piece.index = i + 1
    piece.origin = center.clone()
    piece.direction = frame.axis(
      (hint ? hint.u : fu) * EXPLODE_U * placement.width,
      (hint ? hint.v : fv) * EXPLODE_V * placement.height,
      (hint ? hint.w : fw) * EXPLODE_W * placement.depth,
    )
    piece.at = center.clone()
    piece.objects.forEach((obj) => {
      obj.userData.explodeBase = obj.position.clone()
    })
  })

  // ترتیب شماره‌ها: از چپ به راست، از بالا به پایین، از پشت به جلو (مثل نقشه‌های انفجاری)
  pieces.sort((a, b) => {
    const la = frame.toLocal(a.origin)
    const lb = frame.toLocal(b.origin)
    if (Math.abs(la.u - lb.u) > 1) return la.u - lb.u
    if (Math.abs(la.v - lb.v) > 1) return lb.v - la.v
    return la.w - lb.w
  })
  pieces.forEach((piece, i) => {
    piece.index = i + 1
  })

  function setAmount(amount = 1) {
    const k = Math.max(0, Number(amount) || 0)
    pieces.forEach((piece) => {
      const offset = piece.direction.clone().multiplyScalar(k)
      piece.at.copy(piece.origin).add(offset)
      piece.objects.forEach((obj) => {
        obj.position.copy(obj.userData.explodeBase).add(offset)
      })
    })
    group.updateMatrixWorld(true)
  }
  setAmount(opts.amount ?? 1)

  return {
    group,
    parts: pieces,
    setAmount,
    // کادر احاطه‌کننده‌ی نقشه برای تنظیم دوربین
    bounds: () => new THREE.Box3().setFromObject(group),
    // جهت دید: از سمت درب (جلوی یونیت) و کمی از راست و بالا
    viewDir: frame.axis(0.85, 0.55, 1.35).normalize(),
    dispose() {
      group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose()
        if (obj.material) obj.material.dispose()
      })
    },
  }
}
