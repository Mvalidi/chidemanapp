import { useRef, useState } from 'react'
import { WOOD_PRESETS, WOOD_SLOTS, woodOf, woodRefLabel, woodSwatchUrl } from '../lib/woodTextures.js'

// انتخاب بافت چوب هر بخش پروژه برای «رندر واقع‌گرا»: بافت آماده یا عکس دلخواه کاربر.
// هر بخش یک کارت دارد: کادر نمونه‌ی بزرگ + نام انتخاب فعلی + ردیف نمونه‌های کوچک قابل کلیک +
// انتخابگر و دکمه‌ی «عکس چوب…». value = project.wood، images = کتابخانه‌ی چوب (data.woodImages).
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

  // گزینه‌های ردیف نمونه‌ها: بدون بافت + بافت‌های آماده + عکس‌های کتابخانه
  const choices = [
    { ref: '', label: 'بدون بافت (رنگ ساده)' },
    ...WOOD_PRESETS.map((p) => ({ ref: `preset:${p.id}`, label: p.label })),
    ...(images || []).map((img) => ({ ref: `img:${img.id}`, label: img.name || 'عکس چوب' })),
  ]

  return (
    <>
      <div className="wood-grid">
        {WOOD_SLOTS.map((slot) => {
          const current = v[slot.id]
          const url = woodSwatchUrl(current, images)
          const name = woodRefLabel(current, images)
          return (
            <div className="wood-card" key={slot.id}>
              <div className="wood-head">
                <span
                  className={`wood-swatch${url ? '' : ' is-none'}`}
                  style={url ? { backgroundImage: `url(${url})` } : undefined}
                  aria-hidden="true"
                />
                <span className="wood-head-text">
                  <strong>{slot.label}</strong>
                  <span className="wood-name" title={name}>{name}</span>
                </span>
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
                      aria-pressed={c.ref === current}
                      className={`wood-chip${c.ref === current ? ' is-active' : ''}${chipUrl ? '' : ' is-none'}`}
                      style={chipUrl ? { backgroundImage: `url(${chipUrl})` } : undefined}
                      onClick={() => onChange({ [slot.id]: c.ref })}
                    />
                  )
                })}
              </div>
              <div className="wood-foot">
                <select
                  value={current}
                  title={name}
                  aria-label={`بافت ${slot.label}`}
                  onChange={(e) => onChange({ [slot.id]: e.target.value })}
                >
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
                    {busy ? '…' : 'عکس چوب…'}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
    </>
  )
}
