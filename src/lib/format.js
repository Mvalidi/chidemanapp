// نمایش عدد در جدول‌ها، برچسب‌ها و راهنماها: حداکثر **دو رقم اعشار** و بدون صفرهای اضافی.
// ۱۲ → «12» · ۱۲.۵ → «12.5» · ۱۲.۳۴۵ → «12.35» · ۰.۱+۰.۲ → «0.3» · مقدار نامعتبر → «—»
// عدد صحیح هم بدون اعشار نمایش داده می‌شود تا جدول‌ها مثل قبل تمیز بمانند.
// زمان و تاریخ برای قفل نسخه‌ی لیست برش و سرصفحه‌ی چاپ
export function nowMs() {
  return Date.now()
}

export function todayStamp() {
  return new Date().toISOString().slice(0, 10)
}

export function todayText() {
  try {
    return new Date().toLocaleDateString('fa-IR')
  } catch {
    return ''
  }
}

export function dateTimeText(ms) {
  try {
    return new Date(Number(ms) || 0).toLocaleString('fa-IR')
  } catch {
    return ''
  }
}

// ساعت ذخیره‌ی خودکار: «۱۴:۰۵» (ورودی می‌تواند ISO یا میلی‌ثانیه باشد)
export function clockText(value) {
  try {
    const date = typeof value === 'number' ? new Date(value) : new Date(String(value))
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}


export function num(value, fallback = '—') {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return String(Math.round(n * 100) / 100)
}

// «طول × عرض» با همان قاعده‌ی دو رقم اعشار
export function dimText(a, b) {
  return `${num(a)}×${num(b)}`
}

// جا دادن یک متن در عرض مشخص (برچسب ماژول روی نقشه): یک خط اگر جا شود، وگرنه دو خط با
// شکست نزدیک وسط جمله. ۰٫۶ عرض میانگین هر حرف در وازیرمتن است (با فاصله و رقم).
export function fitLabel(text, boxWidth, baseSize, maxLines = 2) {
  const clean = String(text || '').trim()
  const usable = Math.max(40, Number(boxWidth) - 20)
  const base = Math.max(6, Number(baseSize) || 10)
  const one = Math.min(base, usable / (Math.max(3, clean.length) * 0.6))
  const words = clean.split(/\s+/).filter(Boolean)
  if (one >= base * 0.72 || maxLines < 2 || words.length < 2) return { size: one, lines: [clean] }
  const mid = Math.ceil(words.length / 2)
  const lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')]
  const longest = Math.max(lines[0].length, lines[1].length)
  const two = Math.min(base, usable / (Math.max(3, longest) * 0.6))
  if (two <= one) return { size: one, lines: [clean] }
  return { size: two, lines }
}
