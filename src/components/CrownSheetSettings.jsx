import { num } from '../lib/format.js'
import { PROFILE_SHAPES, profileShapeOf } from '../lib/profiles.js'
// تنظیمات تاج بالای کابینت‌های هوایی: ورق ساده‌ی متر مربعی (رفتار قبلی) یا پروفیل تزئینی خطی متری
// (سبک کلاسیک). ارتفاع تاج از «ارتفاع تاج» طراحی چیدمان می‌آید؛ پروفیل فقط مدل مقطع را تعیین می‌کند.
export default function CrownSheetSettings({ crownSheet, onChange, crownProfile, onProfileChange }) {
  const profile = crownProfile || { shapeId: '', pricePerMeter: 0 }
  const shapes = PROFILE_SHAPES.filter((s) => s.kind === 'crown')
  const usingProfile = Boolean(profileShapeOf(profile, 'crown'))

  function update(field, value) {
    onChange({ ...crownSheet, [field]: value })
  }

  function updateNumber(field, raw) {
    update(field, Math.max(0, Number(raw) || 0))
  }

  function setMode(mode) {
    if (!onProfileChange) return
    if (mode === 'profile') onProfileChange({ ...profile, shapeId: profile.shapeId || (shapes[0] ? shapes[0].id : '') })
    else onProfileChange({ ...profile, shapeId: '' })
  }

  function setShape(shapeId) {
    if (onProfileChange) onProfileChange({ ...profile, shapeId })
  }

  function setPricePerMeter(raw) {
    if (onProfileChange) onProfileChange({ ...profile, pricePerMeter: Math.max(0, Number(raw) || 0) })
  }

  return (
    <>
      <h3>تاج</h3>
      <p className="hint">
        بالای کابینت‌های هوایی: یا ورق ساده (محاسبه بر متر مربع) یا پروفیل تزئینی خطی (خرید بر متر، برای سبک کلاسیک).
        ارتفاع تاج از «ارتفاع تاج» در طراحی چیدمان می‌آید؛ اگر آن‌جا صفر باشد تاجی ساخته نمی‌شود.
      </p>
      <div className="card form-grid">
        <label>
          نوع تاج
          <select value={usingProfile ? 'profile' : 'sheet'} onChange={(e) => setMode(e.target.value)}>
            <option value="sheet">ورق ساده (متری مربع)</option>
            <option value="profile">پروفیل تزئینی خطی (متری)</option>
          </select>
        </label>
        {usingProfile ? (
          <>
            <label>
              مدل پروفیل
              <select value={profile.shapeId} onChange={(e) => setShape(e.target.value)}>
                {shapes.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label>
              قیمت هر متر (تومان)
              <input
                type="number"
                min="0"
                value={num(profile.pricePerMeter)}
                onChange={(e) => setPricePerMeter(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
            <label>
              نام
              <input value={crownSheet.name} onChange={(e) => update('name', e.target.value)} />
            </label>
            <label>
              ضخامت (mm)
              <input type="number" min="0" value={num(crownSheet.thickness)} onChange={(e) => updateNumber('thickness', e.target.value)} />
            </label>
            <label>
              قیمت هر متر مربع (تومان)
              <input
                type="number"
                min="0"
                value={num(crownSheet.pricePerSquareMeter)}
                onChange={(e) => updateNumber('pricePerSquareMeter', e.target.value)}
              />
            </label>
          </>
        )}
      </div>
    </>
  )
}
