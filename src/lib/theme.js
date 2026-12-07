// تم ظاهری برنامه: تیره (پیش‌فرض) یا روشن. فقط یک تنظیم ظاهری است و
// هیچ داده‌ی پروژه‌ای را تغییر نمی‌دهد؛ کلید جداگانه در localStorage نگه داشته می‌شود.
// تنظیمات ظاهری محیط کار (فقط روی همین دستگاه): بسته‌بودن نوار کنار و نسبت
// دو فضای «محیط کار حرفه‌ای». هیچ داده‌ی پروژه‌ای را تغییر نمی‌دهد.
const NAV_KEY = 'architect-cabinet:nav-collapsed'
const SPLIT_KEY = 'architect-cabinet:pro-split'
// نسبت پیش‌فرض: نیمه‌نیمه
export const DEFAULT_SPLIT = 50
// حداقل/حداکثر عرض فضای نقشه (درصد) تا هیچ‌کدام از دو فضا از بین نرود
export const MIN_SPLIT = 25
export const MAX_SPLIT = 75

// نوار کنار بسته است؟ (پیش‌فرض: باز)
export function readNavCollapsed() {
  try {
    return localStorage.getItem(NAV_KEY) === '1'
  } catch {
    return false
  }
}

export function saveNavCollapsed(collapsed) {
  try {
    localStorage.setItem(NAV_KEY, collapsed ? '1' : '0')
  } catch {
    // ذخیره نشد؛ فقط در همین اجرا اعمال می‌شود
  }
}

// عرض فضای «طراحی چیدمان» در محیط کار حرفه‌ای، به درصد (بقیه مال نمای سه‌بعدی)
export function readProSplit() {
  try {
    const n = Number(localStorage.getItem(SPLIT_KEY))
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_SPLIT
    return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, n))
  } catch {
    return DEFAULT_SPLIT
  }
}

export function saveProSplit(percent) {
  try {
    localStorage.setItem(SPLIT_KEY, String(Math.round(percent)))
  } catch {
    // ذخیره نشد؛ فقط در همین اجرا اعمال می‌شود
  }
}

// تم ظاهری برنامه: تیره (پیش‌فرض) یا روشن. فقط یک تنظیم ظاهری است و
// هیچ داده‌ی پروژه‌ای را تغییر نمی‌دهد؛ کلید جداگانه در localStorage نگه داشته می‌شود.
const THEME_KEY = 'architect-cabinet:theme'


export function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(theme) {
  const value = theme === 'light' ? 'light' : 'dark'
  if (typeof document !== 'undefined') document.documentElement.dataset.theme = value
  return value
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme === 'light' ? 'light' : 'dark')
  } catch {
    // ذخیره نشد؛ فقط در همین اجرا اعمال می‌شود
  }
}
