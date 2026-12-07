import { num } from '../lib/format.js'
// تنظیمات ورق پاخور در موجودی انبار. مساحت از طول کابینت‌های زمینی و ارتفاع پاخور محاسبه می‌شود.
export default function PlinthSheetSettings({ plinthSheet, onChange }) {
  function update(field, value) {
    onChange({ ...plinthSheet, [field]: value })
  }

  function updateNumber(field, raw) {
    update(field, Math.max(0, Number(raw) || 0))
  }

  return (
    <>
      <h3>ورق پاخور</h3>
      <p className="hint">فضای خالی زیر کابینت‌های زمینی با این ورق پوشانده می‌شود. ارتفاع آن از پاخور طراحی چیدمان می‌آید.</p>
      <div className="card form-grid">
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
    </>
  )
}
