// ماژول خمیده (جلوی قوسی) و کنج گرد. ابعاد mm و زاویه‌ها درجه‌اند.
// خمیده راست/چپ: جلو در پلان قوس می‌گیرد (مسیر CNC و خم).
// خمیده بالا/پایین: فقط لبه‌ی درب‌ها قوس بریده می‌شود (مسیر CNC بدون خم).
export const CURVE_SIDES = [
  { id: 'right', label: 'راست' },
  { id: 'left', label: 'چپ' },
  { id: 'top', label: 'بالا' },
  { id: 'bottom', label: 'پایین' },
]

// سمت تکه‌ی خم کنج گرد: هر دو سمت، فقط راست یا فقط چپ
export const CORNER_SIDES = [
  { id: 'both', label: 'هر دو سمت' },
  { id: 'right', label: 'سمت راست' },
  { id: 'left', label: 'سمت چپ' },
]

export const DEFAULT_CURVE = { side: 'right', radius: 300, angle: 90 }
// کنج گرد: یونیت مثل یونیت ساده است و بیرون هر بغل یک تکه‌ی خم اضافه می‌شود.
// radius = شعاع خط مرکزی کمان ۱۸۰ درجه‌ی گوشه‌ی جلو، flap = طول نوار صاف ثابت (mm)
export const CORNER_FLAP = 80
export const DEFAULT_CORNER = { side: 'both', radius: 30 }

const clampAngle = (value) => Math.min(360, Math.max(0, Number(value) || 0))
const clampRadius = (value) => Math.max(0, Number(value) || 0)

export function arcLength(radius, angle) {
  return (clampRadius(radius) * clampAngle(angle) * Math.PI) / 180
}

// برآمدگی وسط قوس نسبت به خط وتر؛ برای مستطیل دور قطعه (ابعاد ورق) و رسم قوس
export function sagitta(radius, angle) {
  return clampRadius(radius) * (1 - Math.cos((clampAngle(angle) * Math.PI) / 360))
}

// برآمدگی جلوی ماژول خمیده‌ی راست/چپ در فاصله‌ی u از لبه‌ی چپ (mm).
// کمان دایره‌ای واقعی: از دو انتها (صفر) تا وسط (bulge) با همان وتر عرض ماژول.
export function bowAt(width, bulge, u) {
  if (!(width > 0) || !(bulge > 0)) return 0
  const h = width / 2
  const s = bulge
  if (s >= h) {
    // برآمدگی بیش از نصف عرض: کمان دایره‌ای ممکن نیست، از سهمی استفاده می‌شود
    const x = (2 * u) / width - 1
    return bulge * Math.max(0, 1 - x * x)
  }
  const R = (h * h + s * s) / (2 * s)
  const d = u - h
  return Math.sqrt(Math.max(0, R * R - d * d)) - (R - s)
}

// برآمدگی قوس یک ماژول خمیده (راست/چپ) در u محلی؛ برای ماژول صاف صفر است.
export function bowOfPlacement(p, u) {
  const c = curveInfo(p)
  return c.plan ? bowAt(p.width, c.bulge, u) : 0
}

// طول واقعی لبه‌ی جلوی بازه‌ی [u0, u1] از ماژول (mm). برای ماژول صاف همان u1-u0 است.
// برای ماژول خمیده، طول کمان (جمع پاره‌خط‌ها) است، پس طول برش درست می‌شود.
export function frontLength(p, u0, u1, steps = 24) {
  if (!(u1 > u0)) return 0
  if (!curveInfo(p).plan) return u1 - u0
  const du = (u1 - u0) / steps
  let len = 0
  let prev = bowOfPlacement(p, u0)
  for (let i = 1; i <= steps; i++) {
    const cur = bowOfPlacement(p, u0 + i * du)
    len += Math.hypot(du, cur - prev)
    prev = cur
  }
  return len
}

// توصیف شکل کمانی یک قطعه برای لیست برش و نقشه‌ی ورق (mm، درجه).
// قطعه با ابعاد خودش (length × width) به‌صورت مستطیل با یک گوشه‌ی گرد توصیف می‌شود؛
// «outline» مرز کامل قطعه در مختصات محلی است: x از لبه‌ی چپ، y از لبه‌ی جلو به‌سمت پشت.
// نقطه‌های مرز به ترتیب و پیوسته‌اند، پس با یک polyline/polygon بسته رسم می‌شوند.
export function arcDescriptor(c, length, width) {
  const l = Math.max(1, Math.round(length))
  const w = Math.max(1, Math.round(width))
  const r = Math.min(c.radius, l, w)
  // کمان از لبه‌ی پهلو تا لبه‌ی جلو؛ در مختصات نقشه y = فاصله از لبه‌ی جلو
  const arcPts = cornerArcLocal(l, w, r, c.angle, c.side, 0, 16).map(([u, d]) => [Math.round(u), Math.round(w - d)])
  const last = arcPts[arcPts.length - 1]
  // ادامه‌ی مرز: از انتهای کمان به لبه‌ی جلو و دور تا دور قطعه
  const rest =
    c.side === 'right'
      ? [[last[0], 0], [0, 0], [0, w], [l, w]]
      : [[last[0], 0], [l, 0], [l, w], [0, w]]
  const outline = []
  ;[...arcPts, ...rest].forEach((pt) => {
    const prev = outline[outline.length - 1]
    if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) outline.push(pt)
  })
  return {
    side: c.side,
    radius: r,
    angle: Math.round(c.angle),
    trim: Math.round(c.trim),
    arcLength: Math.round(arcLength(r, c.angle)),
    length: l,
    width: w,
    outline,
  }
}

// طول کمان یک برآمدگی روی عرض مشخص (برای طول نوار تاج روی قوس)
export function bowArcLength(width, bulge, steps = 24) {
  if (!(width > 0) || !(bulge > 0)) return Math.max(0, width)
  const du = width / steps
  let len = 0
  let prev = bowAt(width, bulge, 0)
  for (let i = 1; i <= steps; i++) {
    const cur = bowAt(width, bulge, i * du)
    len += Math.hypot(du, cur - prev)
    prev = cur
  }
  return len
}

// خط مرکزی ورق کنج گرد در مختصات محلی ماژول (u از لبه‌ی چپ، w عمق از دیوار).
// مرکز کمان در گوشه‌ی داخلی است و شعاع خط مرکزی r - t/2 تا بیرون ورق روی لبه‌ی بیرونی بنشیند.
// خروجی: [[u, w], ...] از بغل تا جلو.
export function cornerArcLocal(width, depth, radius, angle, side, t = 0, segments = 24) {
  const r = Math.min(clampRadius(radius), width, depth)
  const rc = Math.max(1, r - t / 2)
  const sweep = (clampAngle(angle) * Math.PI) / 180
  const left = side === 'left'
  const cu = left ? r : width - r
  const cw = depth - r
  const points = []
  for (let i = 0; i <= segments; i++) {
    const s = (i / segments) * sweep
    // کنج راست: از ۰° (بغل) به ۹۰° (جلو)؛ کنج چپ: از ۱۸۰° به ۹۰°
    const theta = left ? Math.PI - s : s
    points.push([cu + rc * Math.cos(theta), cw + rc * Math.sin(theta)])
  }
  return points
}

function pickSide(list, id, fallback) {
  return list.some((s) => s.id === id) ? id : fallback
}

const labelOf = (list, id) => (list.find((s) => s.id === id) || list[0]).label

// وضعیت خمیدگی یک ماژول. plan یعنی قوس در پلان (راست/چپ)، otherwise قوس لبه‌ی بالا/پایین.
export function curveInfo(p) {
  const on = Boolean(p.curved)
  const side = pickSide(CURVE_SIDES, p.curveSide, DEFAULT_CURVE.side)
  const radius = clampRadius(p.curveRadius ?? DEFAULT_CURVE.radius)
  const angle = clampAngle(p.curveAngle ?? DEFAULT_CURVE.angle)
  const plan = on && (side === 'left' || side === 'right')
  return {
    on,
    side,
    sideLabel: labelOf(CURVE_SIDES, side),
    radius,
    angle,
    plan,
    arc: on ? arcLength(radius, angle) : 0,
    bulge: on ? sagitta(radius, angle) : 0,
  }
}

// وضعیت کنج گرد: کنج جلوی پهلوی ماژول. یونیت مثل یونیت ساده است (بغل، کف، سقف، قفسه و درب
// مستطیلی و کامل) و بیرون هر بغل یک تکه‌ی خم اضافه می‌شود؛ درب‌ها صاف می‌مانند.
export function cornerInfo(p) {
  const on = Boolean(p.roundedCorner)
  const side = pickSide(CORNER_SIDES, p.cornerSide, DEFAULT_CORNER.side)
  const radius = clampRadius(p.cornerRadius ?? DEFAULT_CORNER.radius)
  return {
    on,
    side,
    sideLabel: labelOf(CORNER_SIDES, side),
    radius,
    // کمان گوشه‌ی جلو-پهلو ۹۰ درجه است
    angle: 90,
    arc: on ? arcLength(radius, 90) : 0,
    flap: CORNER_FLAP,
    // سمت‌هایی که تکه‌ی خم می‌گیرند
    sides: side === 'both' ? ['left', 'right'] : [side],
    trim: 0,
  }
}

// هندسه‌ی قطعه‌ی کنج گرد (mm) در مختصات محلی ماژول:
// u روی عرض از لبه‌ی چپ (منفی = بیرون بدنه)، w عمق از دیوار (لبه‌ی جلوی بدنه = depth، رویه‌ی درب = depth + t).
// قطعه (نمای بالا):
//   ۱) تکه‌ی صاف ۸۰ میلی‌متری موازی و چسبیده به بغل، هم‌تراز رویه‌ی درب، به سمت عقب
//   ۲) کمان **۹۰ درجه** به سمت بیرون و عقب
//   ۳) تکه‌ی صاف بیرونی موازی بغل تا انتهای یونیت (دیوار)
// اتصال تکه‌ی صاف به کمان **فارسی‌بر ۴۵ درجه** است: لبه‌ی جلوی تکه‌ی صاف مورب بریده می‌شود
// تا سطح بیرونی‌اش بی‌پله به سطح بیرونی کمان برسد (لبه‌ی بیرونی در `miterOuterW`، لبه‌ی داخلی در `miterInnerW`).
export function cornerPiece(p, t = 0) {
  const c = cornerInfo(p)
  if (!c.on) return null
  const radius = Math.max(t / 2 + 1, Math.min(c.radius, p.depth / 2, p.width / 4))
  const rOut = radius + t / 2
  const rIn = Math.max(1, radius - t / 2)
  // تکه‌ی صاف: ۸۰ میلی‌متر، هم‌تراز رویه‌ی درب، به سمت عقب (برش ساده، بدون فارسی‌بر)
  const tangent = p.depth + t
  const flapStart = Math.max(0, tangent - CORNER_FLAP)
  // کمان ۹۰ درجه با خط مرکزی از جلوی همان تکه شروع می‌شود (روی هم، اتصال ساده)
  const arcCenterW = p.depth + t / 2 - radius
  const legLen = Math.max(0, arcCenterW)
  return {
    radius,
    sides: c.sides,
    tangent,
    arcCenterU: t / 2,
    arcCenterW,
    rOut,
    rIn,
    flapStart,
    // نوار بیرونی موازی بغل، تا انتهای یونیت (دیوار)
    legCenterU: radius + t / 2,
    legLen,
    // طول برش دو تکه
    flapLen: Math.max(0, tangent - flapStart),
    arcLegLen: arcLength(radius, 90) + legLen,
  }
}
