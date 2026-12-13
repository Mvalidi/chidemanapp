// مغناطیس مرز «محدوده‌ی زرد» (تداخل عمقی با یونیت دیوار مجاور) هنگام تغییر عرض یا جابه‌جایی ماژول.
// قاعده: لبه‌ی متحرک روی مرز زرد می‌چسبد و ماژول مماس می‌ایستد؛ اگر کاربر درگ را ادامه دهد و
// بیشتر از فاصله‌ی رهاشدن (پیکسل صفحه) از مرز رد شود، مغناطیس آزاد می‌شود و ورود به کادر زرد مجاز است.
// زرد فقط هشدار است (validatePlacement آن را رد نمی‌کند)، پس این لایه فقط حس «مقاومت» می‌دهد.

// فاصله‌ی رهاشدن مغناطیس زرد بر حسب پیکسل صفحه (در هر بزرگ‌نمایی حس یکسان دارد)
export const YELLOW_RELEASE_PX = 40

// فقط محدوده‌های زردی که با بازه‌ی ارتفاعی ماژول در حال درگ هم‌پوشانی دارند حساب می‌شوند؛
// وگرنه کابینت زمینی به زردِ کابینت هوایی می‌چسبد که بی‌معنی است.
export function yellowSpansAt(spans, bottom, top) {
  const lo = Math.min(Number(bottom) || 0, Number(top) || 0)
  const hi = Math.max(Number(bottom) || 0, Number(top) || 0)
  return (spans || []).filter((span) => {
    const base = Number(span.base) || 0
    const height = Number(span.height) || 0
    return base < hi - 1 && lo < base + height - 1
  })
}

// لبه‌ی متحرک را به نزدیک‌ترین مرز می‌چسباند.
// side = 'right': لبه‌ی رو به افزایش (راست/بالا)؛ مرزها = ابتدای محدوده‌ها
// side = 'left' : لبه‌ی رو به کاهش (چپ/پایین)؛ مرزها = انتهای محدوده‌ها
// originEdge: مقدار همان لبه در لحظه‌ی شروع درگ؛ اگر ماژول از قبل داخل محدوده بوده باشد،
// مغناطیس اعمال نمی‌شود تا کاربر بتواند همان وضعیت را جابه‌جا/اصلاح کند.
// این تابع محورمحور است: هم برای عرض (x) و هم برای ارتفاع (y) استفاده می‌شود.
//
// ترازهای عمودی برای تغییر ارتفاع با موس: لبه‌ی بالای همسایه‌ها، لبه‌ی پایین همسایه‌ها،
// سقف (منهای تاج) و کف (تراز پاخور). خودِ همسایه‌ها در کامپوننت فیلتر می‌شوند (هم‌دیوار و
// هم‌پوشان افقی)، این‌جا فقط فهرست ترازها ساخته می‌شود.
export function verticalSnapLevels(neighbours, { floor = 0, ceiling = Infinity } = {}) {
  const list = Array.isArray(neighbours) ? neighbours : []
  const tops = list.map((n) => Number(n.top)).filter((v) => Number.isFinite(v))
  const bottoms = list.map((n) => Number(n.bottom)).filter((v) => Number.isFinite(v))
  const top = Number(ceiling)
  const base = Number(floor)
  if (Number.isFinite(top)) tops.push(top)
  if (Number.isFinite(base)) bottoms.push(base)
  return {
    tops: [...new Set(tops.map((v) => Math.round(v)))],
    bottoms: [...new Set(bottoms.map((v) => Math.round(v)))],
  }
}

// لبه‌ی متحرک را به نزدیک‌ترین مرز می‌چسباند (مرز هم‌ارتفاع یا محدوده‌ی زرد).
// resistAtOrigin = false: مرزی که درگ از همان‌جا شروع شده، فقط با تلورانس می‌چسبد و
// «ناحیه‌ی مقاومت» نمی‌سازد (برای تغییر ارتفاع: از تراز فعلی آزادانه بلند/کوتاه می‌شود
// ولی هر بار که به همان تراز برگردد، دقیقاً روی آن قفل می‌شود).
export function snapEdgeToBounds(
  edge,
  originEdge,
  boundaries,
  side,
  { threshold = 0, release = 0, resistAtOrigin = true } = {},
) {
  let value = Number(edge)
  if (!Number.isFinite(value)) return edge
  const origin = Number(originEdge)
  if (!Number.isFinite(origin)) return edge
  const tol = Math.max(0, Number(threshold) || 0)
  const free = Math.max(0, Number(release) || 0)
  boundaries.forEach((boundary) => {
    const b = Number(boundary)
    if (!Number.isFinite(b)) return
    const ownLevel = !resistAtOrigin && Math.abs(b - origin) <= 1
    if (side === 'right') {
      // side = 'right' (یا لبه‌ی رو به افزایش): ماژول از پایین‌تر/چپ‌تر مرز شروع کرده است
      if (!(origin <= b + 1)) return
      if (value > b) {
        // از مرز گذشته: تا فاصله‌ی رهاشدن روی مرز نگهش دار
        if (!ownLevel && value - b <= free) value = b
      } else if (b - value <= tol) {
        value = b
      }
      return
    }
    // side = 'left' (یا لبه‌ی رو به کاهش): ماژول از بالاتر/راست‌تر مرز شروع کرده است
    if (!(origin >= b - 1)) return
    if (value < b) {
      if (!ownLevel && b - value <= free) value = b
    } else if (value - b <= tol) {
      value = b
    }
  })
  return value
}
