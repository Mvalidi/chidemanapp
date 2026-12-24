import { num } from '../lib/format.js'
import { DEFAULT_CLASSIC_STYLE } from '../lib/storage.js'
// تنظیمات سبک کلاسیک — فاز ۲: درب قابدار/فیلد. سبک هر پروژه از سرصفحه‌ی همان پروژه انتخاب می‌شود
// (مدرن / کلاسیک)؛ در پروژه‌ی کلاسیک درب‌ها و جلوی کشوها با همین عرض قاب، قابدار ساخته می‌شوند.
export default function ClassicStyleSettings({ classicStyle, onChange }) {
  const value = { ...DEFAULT_CLASSIC_STYLE, ...(classicStyle || {}) }

  function setDoorFrame(raw) {
    const n = Math.round(Number(raw))
    const doorFrame = Number.isFinite(n) && n > 0 ? Math.max(20, Math.min(200, n)) : DEFAULT_CLASSIC_STYLE.doorFrame
    onChange({ ...value, doorFrame })
  }

  return (
    <div className="card">
      <h3>سبک کلاسیک</h3>
      <p className="hint">
        سبک هر پروژه از سرصفحه‌ی همان پروژه انتخاب می‌شود (مدرن / کلاسیک). در پروژه‌ی کلاسیک همه‌ی این‌ها با هم فعال‌اند:
        تاج و پاخور با پروفیل تزئینی خطی (بالا) و درب‌ها و جلوی کشوها قاب‌دار: دو ترکه‌ی عمودی + دو ترکه‌ی افقی به عرض
        قابِ زیر + یک پنل وسط. جمع مساحت و نوار لبه‌ی قاب و پنل دقیقاً برابر خود درب است، پس متراژ نما و پیش‌فاکتور عوض
        نمی‌شود.
      </p>
      <div className="form-grid">
        <label>
          عرض قاب درب قاب‌دار (mm)
          <input type="number" min="20" max="200" step="5" value={num(value.doorFrame)} onChange={(e) => setDoorFrame(e.target.value)} />
          <span className="hint">
            پیش‌فرض ۶۰؛ درب کوچک‌تر از دو برابر قاب + ۴۰ میلی‌متر بازشو، صاف (بدون قاب) می‌ماند
          </span>
        </label>
      </div>
    </div>
  )
}
