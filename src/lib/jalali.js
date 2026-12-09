// تبدیل تاریخ میلادی ⇄ شمسی (هجری خورشیدی) بدون وابستگی بیرونی.
// الگوریتم استاندارد jalaali با همان دقت روزانه؛ تاریخ داخلی برنامه میلادی می‌ماند
// و همه‌ی نمایش‌ها و تقویم از همین ماژول می‌آید.
export const JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند']
export const JALALI_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']

const div = (a, b) => Math.floor(a / b)
const mod = (a, b) => a - Math.floor(a / b) * b

export function toJalali(gy, gm, gd) {
  const gDaysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  let gy2 = gm > 2 ? gy + 1 : gy
  let days = 355666 + 365 * gy + div(gy2 + 3, 4) - div(gy2 + 99, 100) + div(gy2 + 399, 400) + gd
  for (let i = 0; i < gm - 1; i += 1) days += gDaysInMonth[i]
  let jy = -1595 + 33 * div(days, 12053)
  days %= 12053
  jy += 4 * div(days, 1461)
  days %= 1461
  if (days > 365) {
    jy += div(days - 1, 365)
    days = (days - 1) % 365
  }
  const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30)
  const jd = 1 + (days < 186 ? mod(days, 31) : mod(days - 186, 30))
  return { jy, jm, jd }
}

export function toGregorian(jy, jm, jd) {
  let jy2 = jy + 1595
  let days = -355668 + 365 * jy2 + div(jy2, 33) * 8 + div(mod(jy2, 33) + 3, 4) + jd
  days += jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186
  let gy = 400 * div(days, 146097)
  days %= 146097
  if (days > 36524) {
    gy += 100 * div(--days, 36524)
    days %= 36524
    if (days >= 365) days += 1
  }
  gy += 4 * div(days, 1461)
  days %= 1461
  if (days > 365) {
    gy += div(days - 1, 365)
    days = (days - 1) % 365
  }
  let gd = days + 1
  const leap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  let gm = 0
  while (gm < 12 && gd > monthDays[gm]) {
    gd -= monthDays[gm]
    gm += 1
  }
  return { gy, gm: gm + 1, gd }
}

export function isLeapJalaliYear(jy) {
  return mod(mod(jy + 12, 33) * 4 + 1, 33) % 4 === 0
}

export function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31
  if (jm <= 11) return 30
  return isLeapJalaliYear(jy) ? 30 : 29
}

// تاریخ میلادی → { jy, jm, jd }؛ ورودی می‌تواند Date یا رشته‌ی ISO باشد
export function jalaliOf(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

// ISO میلادی محلی برای ذخیره‌سازی (بدون ساعت)
export function isoDate(gy, gm, gd) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${gy}-${pad(gm)}-${pad(gd)}`
}

export function isoOfJalali(jy, jm, jd) {
  const g = toGregorian(jy, jm, jd)
  return isoDate(g.gy, g.gm, g.gd)
}

export function todayIso() {
  const now = new Date()
  return isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

// متن کوتاه شمسی: ۱۴۰۳/۰۵/۱۲
export function jalaliText(value, { withMonthName = false } = {}) {
  const j = jalaliOf(value)
  if (!j) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  if (withMonthName) return `${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`
  return `${j.jy}/${pad(j.jm)}/${pad(j.jd)}`
}

// شبکه‌ی ماه شمسی، هفته‌ها از شنبه شروع می‌شوند.
// هر خانه: { jy, jm, jd, iso, inMonth }
export function jalaliMonthGrid(jy, jm) {
  const length = jalaliMonthLength(jy, jm)
  const first = toGregorian(jy, jm, 1)
  const firstDate = new Date(first.gy, first.gm - 1, first.gd)
  // شنبه = ۰ در تقویم ایرانی (شنبه، یکشنبه، ...)
  const offset = (firstDate.getDay() + 1) % 7
  const cells = []
  for (let i = 0; i < offset; i += 1) cells.push(null)
  for (let d = 1; d <= length; d += 1) {
    cells.push({ jy, jm, jd: d, iso: isoOfJalali(jy, jm, d), inMonth: true })
  }
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function addJalaliMonths(jy, jm, delta) {
  let year = jy
  let month = jm + delta
  while (month > 12) {
    month -= 12
    year += 1
  }
  while (month < 1) {
    month += 12
    year -= 1
  }
  return { jy: year, jm: month }
}
