// کتابخانه‌ی بافت چوب برای «رندر واقع‌گرا»:
// - بافت‌های آماده که روی canvas کشیده می‌شوند (بدون فایل و بدون کتابخانه‌ی بیرونی)
// - عکس چوب دلخواه کاربر (dataURL که در «کتابخانه‌ی چوب» داده ذخیره می‌شود)
// هر بافت با شناسه‌ی رشته‌ای ارجاع داده می‌شود: '' (بدون بافت) | 'preset:<id>' | 'img:<id>'
// این ماژول به three وابسته نیست تا بدون WebGL هم تست شود؛ ساخت Texture در scene3d.js است.

// اندازه‌ی یک تکرار کامل بافت روی مدل (میلی‌متر) — مختصات UV قطعه‌ها بر حسب میلی‌متر است
export const WOOD_TILE_MM = 600

export const WOOD_PRESETS = [
  { id: 'oak', label: 'بلوط روشن', base: '#d9bb8d', grain: '#b98f5b', streak: '#ecd9bb', lines: 26 },
  { id: 'walnut', label: 'گردو', base: '#7b5335', grain: '#4d3020', streak: '#96684a', lines: 20 },
  { id: 'beech', label: 'راش', base: '#e4cba6', grain: '#c9a878', streak: '#f0dcc0', lines: 32 },
  { id: 'cherry', label: 'گیلاس', base: '#a9603c', grain: '#7c3f24', streak: '#c07a51', lines: 22 },
  { id: 'wenge', label: 'ونگ', base: '#4b3a31', grain: '#2a1f1a', streak: '#6a5648', lines: 18 },
  { id: 'white', label: 'سفید (MDF)', base: '#f0ede6', grain: '#e2ddd2', streak: '#f7f5f0', lines: 0 },
]

// سه اسلات چوب هر پروژه: روی رنگ همان بخش در سه‌بعدی می‌نشیند
export const WOOD_SLOTS = [
  { id: 'facade', label: 'چوب نما (درب و کشو)' },
  { id: 'body', label: 'چوب بدنه' },
  { id: 'sheet', label: 'صفحه‌ی کابینتی' },
]

export const DEFAULT_WOOD = { facade: '', body: '', sheet: '' }

export function presetOf(ref) {
  const s = String(ref || '')
  return s.startsWith('preset:') ? WOOD_PRESETS.find((p) => p.id === s.slice(7)) || null : null
}

function refOk(ref) {
  if (!ref) return false
  return ref.startsWith('img:') || Boolean(presetOf(ref))
}

// مقدار امن تنظیمات چوب پروژه (اسلات‌های ناشناخته/خراب → بدون بافت)
export function woodOf(saved) {
  const src = saved && typeof saved === 'object' ? saved : {}
  const out = {}
  WOOD_SLOTS.forEach((slot) => {
    const ref = String(src[slot.id] || '')
    out[slot.id] = refOk(ref) ? ref : ''
  })
  return out
}

// برچسب خوانا برای نمایش در تنظیمات
export function woodRefLabel(ref, images = []) {
  if (!ref) return 'بدون بافت (رنگ ساده)'
  const preset = presetOf(ref)
  if (preset) return preset.label
  const img = (images || []).find((i) => i && `img:${i.id}` === ref)
  return img ? img.name || 'عکس چوب' : 'عکس حذف‌شده'
}

// رنگ‌ها در سه‌بعدی دو شکل‌اند: عدد هگز (ثابت‌های scene3d) یا رشته‌ی '#rrggbb' (رنگ ورق‌ها)
export function woodColorKey(color) {
  if (color === null || color === undefined || color === '') return ''
  const s = String(color).trim()
  if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase()
  const n = Number(s)
  if (Number.isFinite(n)) return `#${(n & 0xffffff).toString(16).padStart(6, '0')}`
  return ''
}

// مولد شبه‌تصادفی ساده با بذر ثابت (هر بافت آماده همیشه یک شکل است)
function seeded(seed) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// کشیدن رگه‌های چوب روی canvas مربعی؛ رگه‌ها افقی‌اند (محور U) و در هر دو راستا بدون درز تکرار می‌شوند
export function paintWoodPreset(ctx, preset, size = 512) {
  ctx.fillStyle = preset.base
  ctx.fillRect(0, 0, size, size)
  if (!preset || !preset.lines) return
  const rand = seeded(String(preset.id || 'wood'))
  for (let i = 0; i < preset.lines; i++) {
    const y0 = rand() * size
    const amp = size * (0.008 + rand() * 0.03)
    // تعداد موج صحیح در عرض → دو سر خط روی هم می‌افتند و تکرار افقی درز ندارد
    const wave = 1 + Math.floor(rand() * 2)
    ctx.strokeStyle = i % 3 === 0 ? preset.streak : preset.grain
    ctx.lineWidth = 1 + rand() * size * 0.012
    ctx.globalAlpha = 0.1 + rand() * 0.28
    // سه نسخه: خودش و جابه‌جا در بالا/پایین تا تکرار عمودی هم بدون درز باشد
    for (const dy of [-size, 0, size]) {
      ctx.beginPath()
      for (let x = 0; x <= size; x += 8) {
        const t = (x / size) * Math.PI * 2 * wave
        const y = y0 + dy + Math.sin(t + i) * amp + Math.sin(t * 2 + i * 1.7) * amp * 0.35
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

const presetCanvases = new Map()
const imageCache = new Map()

export function woodPresetCanvas(preset, size = 512) {
  if (!preset || typeof document === 'undefined') return null
  if (presetCanvases.has(preset.id)) return presetCanvases.get(preset.id)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  paintWoodPreset(ctx, preset, size)
  presetCanvases.set(preset.id, canvas)
  return canvas
}

// عکس dataURL کاربر را یک بار می‌خواند و در حافظه نگه می‌دارد (ساخت صحنه هم‌زمان است)
export function loadWoodImage(dataUrl) {
  if (!dataUrl || typeof document === 'undefined' || typeof Image === 'undefined') return Promise.resolve(null)
  if (imageCache.has(dataUrl)) return Promise.resolve(imageCache.get(dataUrl))
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      imageCache.set(dataUrl, img)
      resolve(img)
    }
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}

// آماده‌کردن همه‌ی عکس‌های کتابخانه‌ی چوب قبل از ساخت صحنه
export function prepareWoodImages(images = []) {
  return Promise.all((images || []).filter((i) => i && i.data).map((i) => loadWoodImage(i.data)))
}

// canvas منبع بافت برای یک ارجاع؛ null یعنی هنوز آماده نیست (عکس بارگذاری نشده) یا ارجاع نامعتبر
export function woodSourceCanvas(ref, images = []) {
  if (!ref || typeof document === 'undefined') return null
  const preset = presetOf(ref)
  if (preset) return woodPresetCanvas(preset)
  const img = (images || []).find((i) => i && `img:${i.id}` === ref)
  const el = img && imageCache.get(img.data)
  if (!el) return null
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.min(1024, el.naturalWidth || 512))
  canvas.height = Math.max(1, Math.min(1024, el.naturalHeight || 512))
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(el, 0, 0, canvas.width, canvas.height)
  return canvas
}
