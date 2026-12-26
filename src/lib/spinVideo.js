// تنظیمات ویدیوی «چرخش ۳۶۰°» نمای سه‌بعدی (برای فرستادن به مشتری در واتس‌اپ)
// ضبط بلادرنگ با MediaRecorder از خود بوم سه‌بعدی انجام می‌شود؛ اول MP4 با کدک H.264
// (سازگار با واتس‌اپ/گوشی/کامپیوتر) و اگر پشتیبانی نشد WebM.
export const SPIN_VIDEO_TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']

// یک دور کامل در ۱۲ ثانیه (۳۰ درجه بر ثانیه) تا مشتری فرصت دیدن محیط را داشته باشد
export const SPIN_VIDEO = {
  durationSec: 12,
  fps: 30,
}

// سه کیفیت: هر چه رندر هر فریم کندتر باشد، اندازه‌ی پایین‌تر (با نرخ بیت مناسب) انتخاب می‌شود
// تا ویدیو روان بماند. بر اساس میانگین میلی‌ثانیه‌ی رندر هر فریم در همین دستگاه.
export const SPIN_QUALITIES = [
  { width: 1920, height: 1080, bitrate: 9000000, maxMs: 20 },
  { width: 1280, height: 720, bitrate: 6000000, maxMs: 30 },
  { width: 960, height: 540, bitrate: 4000000, maxMs: Infinity },
]

export function pickSpinVideoMime(isSupported) {
  const check = typeof isSupported === 'function' ? isSupported : () => false
  for (const type of SPIN_VIDEO_TYPES) {
    try {
      if (check(type)) return type
    } catch {
      // این نوع پشتیبانی نمی‌شود؛ بعدی
    }
  }
  return ''
}

export function spinVideoExt(mime) {
  return String(mime || '').startsWith('video/mp4') ? 'mp4' : 'webm'
}

// انتخاب کیفیت بر اساس زمانی که رندر یک فریم طول می‌کشد (میلی‌ثانیه)
export function spinQualityFor(msPerFrame) {
  const ms = Number(msPerFrame) || 0
  return SPIN_QUALITIES.find((q) => ms <= q.maxMs) || SPIN_QUALITIES[SPIN_QUALITIES.length - 1]
}
