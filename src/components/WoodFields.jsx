import { useRef, useState } from 'react'
import { WOOD_PRESETS, WOOD_SLOTS, woodOf, woodRefLabel, woodSwatchUrl } from '../lib/woodTextures.js'

// انتخاب بافت چوب هر بخش پروژه برای «رندر واقع‌گرا»: بافت آماده یا عکس دلخواه کاربر.
// کنار انتخابگر، کادر نمونه (رنگ و طرح) و یک ردیف نمونه‌ی کوچک برای انتخاب سریع نشان داده می‌شود.
// value = project.wood، images = کتابخانه‌ی چوب (data.woodImages)؛ onChange وصله (patch) می‌فرستد و
// onAddImage(file, slotId) عکس را در کتابخانه ذخیره و روی همان اسلات سوار می‌کند.
export default function WoodFields({ value, images = [], onChange = () => {}, onAddImage = null }) {
  const v = woodOf(value)
  const inputRef = useRef(null)
  const slotRef = useRef(null)
  const [busy, setBusy] = useState(false)

  function pickImage(slotId) {
    slotRef.current = slotId
    if (inputRef.current) inputRef.current.click()
  }

  async function handleFile(event) {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    const slot = slotRef.current
    slotRef.current = null
    if (!file || !slot || !onAddImage) return
    setBusy(true)
    try {
      await onAddImage(file, slot)
    } finally {
      setBusy(false)
    }
  }

  // گزینه‌های قابل انتخاب در ردیف نمونه‌ها: بدون بافت + بافت‌های آماده + عکس‌های کتابخانه
  const choices = [
    { ref: '', label: 'بدون بافت (رنگ ساده)' },
    ...WOOD_PRESETS.map((p) => ({ ref: `preset:${p.id}`, label: p.label })),
    ...(images || []).map((img) => ({ ref: `img:${img.id}`, label: img.name || 'عکس چوب' })),
  ]

  return (
    <>
      {WOOD_SLOTS.map((slot) => {
        const current = v[slot.id]
        const url = woodSwatchUrl(current, images)
        return (
          <div className="wood-field" key={slot.id}>
            <span className="wood-title">{slot.label}</span>
            <div className="wood-pick">
              <span
                className={`wood-swatch${url ? '' : ' is-none'}`}
                style={url ? { backgroundImage: `url(${url})` } : undefined}
                title={woodRefLabel(current, images)}
              />
              <select value={current} onChange={(e) => onChange({ [slot.id]: e.target.value })}>
                <option value="">بدون بافت (رنگ ساده)</option>
                <optgroup label="بافت‌های آماده">
                  {WOOD_PRESETS.map((p) => (
                    <option key={p.id} value={`preset:${p.id}`}>{p.label}</option>
                  ))}
                </optgroup>
                {images.length > 0 && (
                  <optgroup label="عکس‌های کتابخانه">
                    {images.map((img) => (
                      <option key={img.id} value={`img:${img.id}`}>{img.name || 'عکس چوب'}</option>
                    ))}
                  </optgroup>
                )}
              </select>
              {onAddImage && (
                <button type="button" onClick={() => pickImage(slot.id)} disabled={busy}>
                  {busy ? 'در حال خواندن…' : 'عکس چوب…'}
                </button>
              )}
            </div>
            <div className="wood-chips">
              {choices.map((c) => {
                const chipUrl = c.ref ? woodSwatchUrl(c.ref, images, 64) : ''
                return (
                  <button
                    key={c.ref || 'none'}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    className={`wood-chip${c.ref === current ? ' is-active' : ''}${chipUrl ? '' : ' is-none'}`}
                    style={chipUrl ? { backgroundImage: `url(${chipUrl})` } : undefined}
                    onClick={() => onChange({ [slot.id]: c.ref })}
                  />
                )
              })}
            </div>
          </div>
        )
      })}
      <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
      <p className="hint">
        بافت‌ها در «رندر واقع‌گرا»ی نمای سه‌بعدی دیده می‌شوند: تکرار چوب ۶۰ سانتی‌متر است و رگه در راستای طول
        قطعه می‌افتد (درب: عمودی). عکس انتخابی داخل داده‌ی برنامه ذخیره می‌شود و با پشتیبان و کپی پروژه همراه است.
      </p>
    </>
  )
}
