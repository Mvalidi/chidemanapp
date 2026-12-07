// درز استاندارد درب و کشو: مقدار به میلی‌متر.
// هم در نمای سه‌بعدی و دوبعدی دیده می‌شود و هم ابعاد درب/کشو در لیست برش و پیش‌فاکتور را کوتاه می‌کند.
const FIELDS = [
  { key: 'door', label: 'درز درب (mm)', hint: 'بین دو درب و بین لبه‌ی درب و لبه‌ی یونیت' },
  { key: 'drawer', label: 'درز کشو (mm)', hint: 'بین نماهای کشو و لبه‌ها' },
]

export default function GapSettings({ gaps, onChange }) {
  function setField(key, raw) {
    onChange({ ...gaps, [key]: Math.max(0, Number(raw) || 0) })
  }

  return (
    <div className="card">
      <h3>درز درب و کشو</h3>
      <p className="hint">
        مقدار درز به میلی‌متر است و برای همه‌ی کابینت‌های پروژه یکسان اعمال می‌شود: هر درز کامل بین دو درب/دو کشو، و نصف
        درز از هر لبه‌ی بیرونی. با این اعداد ابعاد درب و کشو در «لیست برش» و نقشه‌های دوبعدی و سه‌بعدی هم‌خوان می‌مانند.
        صفر یعنی درب‌ها کامل به هم می‌چسبند.
      </p>
      <div className="form-grid">
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input type="number" min="0" step="0.5" value={gaps[f.key] ?? 0} onChange={(e) => setField(f.key, e.target.value)} />
            <span className="hint">{f.hint}</span>
          </label>
        ))}
      </div>
    </div>
  )
}