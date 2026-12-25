import { num } from '../lib/format.js'
// هزینه‌ی کار CNC و خم ورق: نرخ هر متر مسیر. در پیش‌فاکتور اعمال می‌شود.
const FIELDS = [
  { key: 'cncPerMeter', label: 'هزینه CNC هر متر مسیر (تومان)' },
  { key: 'bendPerMeter', label: 'هزینه خم ورق هر متر (تومان)' },
]

export default function CncSettings({ cnc, onChange }) {
  function setField(key, raw) {
    onChange({ ...cnc, [key]: Math.max(0, Number(raw) || 0) })
  }

  return (
    <div className="card">
      <h3>هزینه CNC و خم</h3>
      <p className="hint">
        مسیر منحنی ماژول‌های خمیده و کنج گرد از «طراحی چیدمان» خوانده می‌شود و در پیش‌فاکتور با نرخ هر متر حساب می‌شود. همین نرخ برای «کار CNC قاب داخلی/عمق داخلی درب‌ها» در پروژه‌های کلاسیک هم استفاده می‌شود.
        خم ورق فقط برای ماژول خمیده‌ی راست یا چپ (قوس در پلان) اعمال می‌شود.
      </p>
      <div className="form-grid">
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input type="number" min="0" value={num(cnc[f.key])} onChange={(e) => setField(f.key, e.target.value)} />
          </label>
        ))}
      </div>
    </div>
  )
}
