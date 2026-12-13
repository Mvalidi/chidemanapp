import { num } from '../lib/format.js'
// تنظیمات صفحه‌ی کابینتی در موجودی انبار. طول صفحه از کابینت‌های زمینی هر دیوار خودکار محاسبه می‌شود.
export default function CountertopSettings({ countertop, onChange }) {
  function update(field, value) {
    onChange({ ...countertop, [field]: value })
  }

  function updateNumber(field, raw) {
    update(field, Math.max(0, Number(raw) || 0))
  }

  return (
    <>
      <h3>صفحه‌ی کابینتی</h3>
      <p className="hint">طول صفحه به‌صورت خودکار از کابینت‌های زمینی هر دیوار محاسبه می‌شود. ابعاد، قیمت و روش برخورد با دیوارهای جلوآمده را اینجا تغییر دهید.</p>
      <p className="hint">«تقسیم به قطعات مستطیلی» برای ساخت ساده‌تر است؛ «حذف بخش‌های داخل حجم دیوار» قسمت قابل‌استفاده‌ی صفحه را نگه می‌دارد و ممکن است چند قطعه‌ی عمقی بسازد.</p>
      <div className="card form-grid">
        <label>
          نام
          <input value={countertop.name} onChange={(e) => update('name', e.target.value)} />
        </label>
        <label>
          ضخامت (mm)
          <input type="number" min="0" value={num(countertop.thickness)} onChange={(e) => updateNumber('thickness', e.target.value)} />
        </label>
        <label>
          عمق از دیوار (mm)
          <input type="number" min="0" value={num(countertop.depth)} onChange={(e) => updateNumber('depth', e.target.value)} />
        </label>
        <label>
          قیمت هر متر طول (تومان)
          <input type="number" min="0" value={num(countertop.pricePerMeter)} onChange={(e) => updateNumber('pricePerMeter', e.target.value)} />
        </label>
        <label>
          روش برش صفحه در محل دیوارهای جلوآمده
          <select value={countertop.cornerCutMode || 'split'} onChange={(e) => update('cornerCutMode', e.target.value)}>
            <option value="split">تقسیم به قطعات مستطیلی</option>
            <option value="trim">حذف بخش‌های داخل حجم دیوار</option>
          </select>
        </label>
      </div>
    </>
  )
}
