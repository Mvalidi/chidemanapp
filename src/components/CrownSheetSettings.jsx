import { num } from '../lib/format.js'
// تنظیمات ورق تاج در موجودی انبار. مساحت از طول کابینت‌های هوایی و ارتفاع تاج محاسبه می‌شود.
export default function CrownSheetSettings({ crownSheet, onChange }) {
  function update(field, value) {
    onChange({ ...crownSheet, [field]: value })
  }

  function updateNumber(field, raw) {
    update(field, Math.max(0, Number(raw) || 0))
  }

  return (
    <>
      <h3>ورق تاج</h3>
      <p className="hint">نوار بالای کابینت‌های هوایی با این ورق ساخته می‌شود. ارتفاع آن از «ارتفاع تاج» در طراحی چیدمان می‌آید.</p>
      <div className="card form-grid">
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
      </div>
    </>
  )
}
