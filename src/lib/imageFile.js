// عکس انتخابی کاربر (سند تأیید طرح) را به dataURL کوچک تبدیل می‌کند تا داخل داده‌ی پروژه
// ذخیره شود و با پشتیبان/کپی پروژه هم برود. عکس بزرگ‌تر از سقف، با کیفیت ۰٫۸۵ به JPEG تبدیل می‌شود.
export async function readImageAsDataUrl(file, { maxWidth = 1600, maxHeight = 1600, quality = 0.85 } = {}) {
  if (!file) return ''
  const raw = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('file-read-error'))
    reader.readAsDataURL(file)
  })
  if (!raw || typeof document === 'undefined') return raw
  const img = await new Promise((resolve) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => resolve(null)
    el.src = raw
  })
  // اگر مرورگر نتوانست عکس را باز کند، همان فایل خام می‌ماند (PNG/SVG کوچک)
  if (!img) return raw
  const w = img.naturalWidth || maxWidth
  const h = img.naturalHeight || maxHeight
  const scale = Math.min(1, maxWidth / w, maxHeight / h)
  if (scale >= 1 && raw.length < 700000) return raw
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return raw
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const jpeg = canvas.toDataURL('image/jpeg', quality)
  return jpeg.length < raw.length ? jpeg : raw
}
