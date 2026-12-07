// پخش‌کردن برچسب‌های ابعاد روی صفحه‌ی مدل سه‌بعدی.
// هر برچسب از محل واقعی خودش (وسط دیوار) به این تابع می‌آید؛ خروجی جای پایانی است
// که روی هم نیفتد و از لنگرگاه خودش زیاد دور نشود (خط راهنما ارتباط را نگه می‌دارد).
const DEFAULT_MARGIN = 6 // فاصله‌ی لازم بین دو برچسب (پیکسل)
const DEFAULT_PAD = 8 // فاصله از لبه‌ی کادر مدل

export function spreadLabels(items, options = {}) {
  const margin = options.margin ?? DEFAULT_MARGIN
  const pad = options.pad ?? DEFAULT_PAD
  const maxShift = options.maxShift ?? 140
  const iterations = options.iterations ?? 30
  const width = options.width || 0
  const height = options.height || 0
  const out = items.map((item) => ({
    key: item.key,
    anchorX: item.x,
    anchorY: item.y,
    x: item.x,
    y: item.y,
    w: Math.max(1, item.w || 0),
    h: Math.max(1, item.h || 0),
  }))
  for (let pass = 0; pass < iterations; pass += 1) {
    let moved = false
    for (let i = 0; i < out.length; i += 1) {
      for (let j = i + 1; j < out.length; j += 1) {
        const a = out[i]
        const b = out[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const overlapX = (a.w + b.w) / 2 + margin - Math.abs(dx)
        const overlapY = (a.h + b.h) / 2 + margin - Math.abs(dy)
        if (overlapX <= 0 || overlapY <= 0) continue
        moved = true
        // در محور کم‌همپوشان‌تر جدا می‌شوند تا جابه‌جایی کمتر شود
        if (overlapX < overlapY) {
          const push = (dx >= 0 ? 1 : -1) * (overlapX / 2 + 0.5)
          a.x -= push
          b.x += push
        } else {
          const push = (dy >= 0 ? 1 : -1) * (overlapY / 2 + 0.5)
          a.y -= push
          b.y += push
        }
      }
    }
    // همان‌جا مهار می‌شوند تا پاس‌های بعد هم بتوانند بقیه‌ی برخوردها را باز کنند
    out.forEach((item) => {
      const dx = item.x - item.anchorX
      const dy = item.y - item.anchorY
      const dist = Math.hypot(dx, dy)
      if (dist > maxShift) {
        item.x = item.anchorX + (dx / dist) * maxShift
        item.y = item.anchorY + (dy / dist) * maxShift
      }
      if (width && height) {
        item.x = Math.min(width - item.w / 2 - pad, Math.max(item.w / 2 + pad, item.x))
        item.y = Math.min(height - item.h / 2 - pad, Math.max(item.h / 2 + pad, item.y))
      }
    })
    if (!moved) break
  }
  return out.map((item) => {
    item.shift = Math.hypot(item.x - item.anchorX, item.y - item.anchorY)
    return item
  })
}
