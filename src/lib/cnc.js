import { isBuiltModule, hasTopPanel } from './layout.js'
import { isCabinetModule, cabinetPieces } from './cabinet.js'
import { curveInfo, cornerInfo } from './curve.js'

// متراژ مسیر CNC و خم یک ماژول (mm).
// خمیده راست/چپ: کف، سقف، قفسه‌ها، درب/کشوها و جداره‌ی همان سمت مسیر منحنی دارند.
// خمیده بالا/پایین: فقط لبه‌ی درب/کشوها قوس دارد و خم ندارد.
// کنج گرد: دو تکه‌ی خم بیرون بغل‌ها؛ خط خم به اندازه‌ی ارتفاع یونیت و بدون مسیر CNC اضافه.
export function moduleCnc(p, t) {
  const curve = curveInfo(p)
  const corner = cornerInfo(p)
  if (!isBuiltModule(p.moduleId) || (!curve.on && !corner.on)) return null

  const pieces = isCabinetModule(p.moduleId) ? cabinetPieces(p, t) : null
  const fronts = pieces
    ? pieces.pieces.filter((pc) => pc.material === 'facade').length
    : p.hasFront ? 1 : 0
  const shelves = pieces ? pieces.pieces.filter((pc) => pc.kind === 'shelf').length : 0
  const bottom = pieces ? (pieces.bottomInset > 0 ? 1 : 0) : 0
  const top = hasTopPanel(p.moduleId) ? 1 : 0

  let arc = 0
  let bend = 0
  // کنج گرد: هر سمت یک خط خم به اندازه‌ی ارتفاع یونیت
  if (corner.on) bend += p.height * corner.sides.length
  if (curve.on && curve.plan) {
    // +1 برای جداره‌ی همان سمت که پنل خمیده است
    arc = curve.arc * (fronts + shelves + bottom + top + 1)
    bend = curve.arc * (fronts + 1)
  } else if (curve.on) {
    arc = curve.arc * fronts
  }

  return { arc, bend }
}

// مجموع متراژ پروژه: arc متر مسیر CNC و bend متر خم
export function cncMeters(layout, t) {
  let arc = 0
  let bend = 0
  layout.placements.forEach((p) => {
    const m = moduleCnc(p, t)
    if (!m) return
    arc += m.arc
    bend += m.bend
  })
  return { arc: arc / 1000, bend: bend / 1000 }
}
