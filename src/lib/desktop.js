// دسترسی به پوسته‌ی دسکتاپ (Electron). در مرورگر همه‌ی این توابع خروجی خالی می‌دهند.
export function desktop() {
  if (typeof window === 'undefined') return null
  return window.cabinetDesktop || null
}

export function isDesktop() {
  return Boolean(desktop())
}

// وضعیت لایسنس در لحظه‌ی باز شدن برنامه (قفل یا باز) که فرایند اصلی تعیین کرده است
export function desktopStartup() {
  const shell = desktop()
  if (!shell) return null
  return shell.startup || { locked: false, mode: 'unknown' }
}

// لایسنس صفحه‌ی «حساب کاربری» را با فایل این دستگاه همگام می‌کند تا بررسی شروع بعدی درست باشد
export function syncDesktopLicense(record) {
  const shell = desktop()
  if (!shell || !shell.sync) return
  shell.sync(record).catch(() => {})
}

export function clearDesktopLicense() {
  const shell = desktop()
  if (!shell || !shell.clear) return Promise.resolve({ ok: false })
  return shell.clear()
}
