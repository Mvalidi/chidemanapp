import { num } from '../lib/format.js'
import { PROFILE_SHAPES, profileShapeOf } from '../lib/profiles.js'
// تنظیمات پاخور زیر کابینت‌های زمینی. «سبک» روی خود پروژه است (مدرن / کلاسیک — سرصفحه‌ی پروژه و فرم ساخت پروژه)؛
// این‌جا هر دو حالت تعریف می‌شود: ورق ساده برای پروژه‌های مدرن و پروفیل تزئینی خطی متری برای پروژه‌های کلاسیک.
export default function PlinthSheetSettings({ plinthSheet, onChange, plinthProfile, onProfileChange }) {
  const profile = plinthProfile || { shapeId: '', pricePerMeter: 0 }
  const shapes = PROFILE_SHAPES.filter((s) => s.kind === 'plinth')
  const shape = profileShapeOf(profile, 'plinth')

  function update(field, value) {
    onChange({ ...plinthSheet, [field]: value })
  }

  function updateNumber(field, raw) {
    update(field, Math.max(0, Number(raw) || 0))
  }

  function updateProfile(patch) {
    if (onProfileChange) onProfileChange({ ...profile, ...patch })
  }

  return (
    <div className="card">
      <h3>پاخور زیر کابینت‌های زمینی</h3>
      <p className="hint">
        سبک هر پروژه از سرصفحه‌ی همان پروژه انتخاب می‌شود: در سبک «مدرن» پاخور با ورق پاخور زیر پوشانده می‌شود و در
        سبک «کلاسیک» با پروفیل تزئینی خطی متری. ارتفاع پاخور از طراحی چیدمان می‌آید؛ اگر آن‌جا صفر باشد پاخوری ساخته
        نمی‌شود.
      </p>
      <h4>ورق پاخور (برای پروژه‌های مدرن)</h4>
      <div className="form-grid">
        <label>
          نام
          <input value={plinthSheet.name} onChange={(e) => update('name', e.target.value)} />
        </label>
        <label>
          ضخامت (mm)
          <input type="number" min="0" value={num(plinthSheet.thickness)} onChange={(e) => updateNumber('thickness', e.target.value)} />
        </label>
        <label>
          قیمت هر متر مربع (تومان)
          <input
            type="number"
            min="0"
            value={num(plinthSheet.pricePerSquareMeter)}
            onChange={(e) => updateNumber('pricePerSquareMeter', e.target.value)}
          />
        </label>
      </div>
      <h4>پروفیل تزئینی خطی (برای پروژه‌های کلاسیک)</h4>
      <div className="form-grid">
        <label>
          مدل پروفیل
          <select value={shape ? shape.id : profile.shapeId || ''} onChange={(e) => updateProfile({ shapeId: e.target.value })}>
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
            onChange={(e) => updateProfile({ pricePerMeter: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
      </div>
    </div>
  )
}
