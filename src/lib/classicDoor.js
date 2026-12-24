// درب قابدار/فیلد (فاز ۲ سبک کلاسیک): هر درب یا جلوی کشو از ۴ ترکه‌ی قاب + یک پنل وسط ساخته می‌شود.
// - قاب: دو ترکه‌ی عمودی به ارتفاع کل درب + دو ترکه‌ی افقی بین آن‌ها (اتصال ساده، بدون فارسی‌بر)
// - پنل وسط: به اندازه‌ی بازشوی داخل قاب، عقب‌تر از روی قاب (در سه‌بعدی با recess دیده می‌شود)
// - نوار لبه: ترکه‌ی عمودی یک لبه‌ی طول + دو سر (TLR)، ترکه‌ی افقی یک لبه‌ی طول (T)، پنل وسط بدون نوار؛
//   جمع آن دقیقاً همان «دور تا دور» خود درب است، پس متراژ نوار لبه عوض نمی‌شود.
// - جمع مساحت قاب + پنل وسط دقیقاً مساحت خود درب است، پس متراژ نما و پیش‌فاکتور هم عوض نمی‌شود.

export const DEFAULT_DOOR_FRAME = 60 // عرض قاب پیش‌فرض (mm)
export const MIN_DOOR_FIELD = 40 // کوچک‌ترین بازشوی قابل قبول پنل وسط (mm)

// ابعاد قابل قاب‌شدن: هر دو بعد باید از دو برابر عرض قاب + بازشوی حداقل بزرگ‌تر باشند
export function doorFrameFits(span, rise, frameWidth) {
  const f = Math.round(Number(frameWidth) || 0)
  const w = Math.round(Number(span) || 0)
  const h = Math.round(Number(rise) || 0)
  return f > 0 && w >= 2 * f + MIN_DOOR_FIELD && h >= 2 * f + MIN_DOOR_FIELD
}

// قطعه‌های قابدار یک درب؛ span = عرض درب (افقی) و rise = ارتفاع درب.
// خروجی null یعنی این درب قابدار نمی‌شود و صاف (یک تکه) می‌ماند.
export function doorFrameParts(span, rise, frameWidth) {
  if (!doorFrameFits(span, rise, frameWidth)) return null
  const f = Math.round(Number(frameWidth) || 0)
  const W = Math.round(Number(span) || 0)
  const H = Math.round(Number(rise) || 0)
  const innerW = W - 2 * f
  const innerH = H - 2 * f
  return {
    frameWidth: f,
    inner: { width: innerW, height: innerH },
    // ترکه‌ی عمودی: طول = ارتفاع درب، عرض = عرض قاب
    stile: { length: H, width: f, quantity: 2, edges: 'TLR' },
    // ترکه‌ی افقی: طول = بازشوی عرض، عرض = عرض قاب (بین دو ترکه‌ی عمودی)
    rail: { length: innerW, width: f, quantity: 2, edges: 'T' },
    // پنل وسط: بازشوی داخل قاب؛ لبه‌هایش پشت قاب پنهان است و نوار لبه نمی‌خورد
    field: { length: innerW, width: innerH, quantity: 1, edges: '' },
  }
}
