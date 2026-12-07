import { num } from '../lib/format.js'
import { HARDWARE_ITEMS } from '../lib/hardwareConfig.js'

const RULE_FIELDS = [
  { key: 'hingeHeightLimit', label: 'حد ارتفاع لولا (mm)' },
  { key: 'hingesBelowLimit', label: 'تعداد لولا تا حد ارتفاع' },
  { key: 'hingesAboveLimit', label: 'تعداد لولا بالاتر از حد ارتفاع' },
  { key: 'handlesPerFront', label: 'دستگیره برای هر درب یا کشو' },
  { key: 'gasPerVerticalDoor', label: 'جک گاز برای هر درب عمودی' },
  { key: 'hingesPerVerticalDoor', label: 'لولا برای هر درب عمودی' },
  { key: 'railsPerDrawer', label: 'جفت ریل برای هر کشو' },
  { key: 'levelersPerBase', label: 'پایه‌ی تنظیم برای هر کابینت زمینی' },
  { key: 'connectorsPerCarcass', label: 'رابط اتصال برای هر بدنه' },
]

// قواعد تعداد و قیمت یراق‌آلات در موجودی انبار. تعداد هر پروژه از این قواعد و چیدمان محاسبه می‌شود.
export default function HardwareSettings({ hardware, onChange }) {
  const { rules, prices } = hardware

  function setRule(key, raw) {
    onChange({ ...hardware, rules: { ...rules, [key]: Math.max(0, Number(raw) || 0) } })
  }

  function setPrice(id, raw) {
    onChange({ ...hardware, prices: { ...prices, [id]: Math.max(0, Number(raw) || 0) } })
  }

  return (
    <>
      <h3>یراق‌آلات</h3>
      <p className="hint">قواعد تعداد هر قلم و قیمت آن. تعداد هر پروژه بر اساس چیدمان همان پروژه محاسبه می‌شود.</p>
      <div className="card form-grid">
        {RULE_FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input type="number" min="0" value={rules[f.key]} onChange={(e) => setRule(f.key, e.target.value)} />
          </label>
        ))}
      </div>
      <div className="card form-grid">
        {HARDWARE_ITEMS.map((item) => (
          <label key={item.id}>
            قیمت {item.name} (تومان / {item.unit})
            <input type="number" min="0" value={num(prices[item.id])} onChange={(e) => setPrice(item.id, e.target.value)} />
          </label>
        ))}
      </div>
    </>
  )
}
