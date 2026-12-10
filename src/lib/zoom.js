// زوم و پیمایش نقشه‌های دوبعدی (SVG). کادر دید همیشه با { x, y, w, h } در واحد خود نقشه
// (میلی‌متر) نگه داشته می‌شود؛ نسبت به کادر پایه سنجیده می‌شود تا هر دو نقشه یک رفتار داشته باشند.
// این فایل بدون وابستگی به React است تا در تست Node هم اجرا شود.

// کوچک‌ترین/بزرگ‌ترین بزرگ‌نمایی نسبت به کادر کامل (۱ = جا دادن کامل نقشه)
export const ZOOM_MIN = 0.35
export const ZOOM_MAX = 8
// هر کلیک دکمه یا هر پله‌ی چرخ ماوس
export const ZOOM_STEP = 1.3
// چقدر می‌شود نقشه را از کادر پایه بیرون کشید (نسبت به عرض کادر)
export const PAN_SLACK = 0.6

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

// بزرگ‌نمایی فعلی: ۱ یعنی نقشه کامل جا داده شده، ۲ یعنی دو برابر
export function zoomLevel(box, base) {
  if (!box || !base || !(box.w > 0) || !(base.w > 0)) return 1
  return base.w / box.w
}

// آیا کادر دید همان کادر کامل است؟ (برای غیرفعال کردن دکمه‌ی بازنشانی)
export function isFitted(box, base, epsilon = 0.5) {
  if (!box || !base) return true
  return (
    Math.abs(box.w - base.w) <= epsilon &&
    Math.abs(box.h - base.h) <= epsilon &&
    Math.abs(box.x - base.x) <= epsilon &&
    Math.abs(box.y - base.y) <= epsilon
  )
}

// زوم حول یک نقطه‌ی نقشه (پیش‌فرض: مرکز کادر فعلی). نقطه‌ی کانونی سر جایش می‌ماند
// تا با چرخ ماوس روی نقشه، همان نقطه زیر نشانگر بماند.
export function zoomAt(box, base, factor, focus = null) {
  if (!box || !base || !(base.w > 0) || !(base.h > 0)) return box
  if (!(factor > 0) || factor === 1) return box
  const minWidth = base.w / ZOOM_MAX
  const maxWidth = base.w / ZOOM_MIN
  const nextWidth = clamp(box.w / factor, minWidth, maxWidth)
  if (!(nextWidth > 0)) return box
  const k = nextWidth / box.w
  const pivot = focus || { x: box.x + box.w / 2, y: box.y + box.h / 2 }
  return {
    x: pivot.x - (pivot.x - box.x) * k,
    y: pivot.y - (pivot.y - box.y) * k,
    w: nextWidth,
    h: box.h * k,
  }
}

// چند پله زوم (مثبت = بزرگ‌نمایی، منفی = کوچک‌نمایی)
export function zoomBy(box, base, steps, focus = null) {
  return zoomAt(box, base, ZOOM_STEP ** steps, focus)
}

// پیمایش: فقط جابه‌جایی کادر دید؛ بیشتر از حاشیه‌ی مجاز از نقشه دور نمی‌شود تا نقشه گم نشود.
export function panBy(box, base, dx, dy, slack = PAN_SLACK) {
  if (!box || !base) return box
  const marginX = base.w * slack
  const marginY = base.h * slack
  // اگر کادر از نقشه بزرگ‌تر شده باشد، این دو عدد جای هم را می‌گیرند؛ min/max مرتبشان می‌کند
  const xs = [base.x - marginX, base.x + base.w + marginX - box.w]
  const ys = [base.y - marginY, base.y + base.h + marginY - box.h]
  return {
    x: clamp(box.x + dx, Math.min(...xs), Math.max(...xs)),
    y: clamp(box.y + dy, Math.min(...ys), Math.max(...ys)),
    w: box.w,
    h: box.h,
  }
}

// مقدار viewBox برای همان کادر دید
export function viewBoxOf(box) {
  return `${box.x} ${box.y} ${box.w} ${box.h}`
}
