// انتخاب ورق بدنه، نما و پشت برای یک ماژول ساخته‌شده. خالی یعنی ورق پیش‌فرض پروژه.
// «اعمال به همه» همین سه انتخاب را روی همه‌ی ماژول‌های ساخته‌شده‌ی همان دیوار می‌گذارد.
import { num } from '../lib/format.js'
const SHEET_FIELDS = [
  { field: 'bodySheetId', label: 'ورق بدنه' },
  { field: 'facadeSheetId', label: 'ورق نما (درب)' },
  { field: 'backSheetId', label: 'ورق پشت' },
]

export default function ModuleSheets({ placement, inventory, defaultSheetNames, onChange, onApplyToWall }) {
  return (
    <div className="card">
      <h3>ورق‌های این ماژول: {placement.name}</h3>
      <p className="hint">اگر خالی بماند، ورق پیش‌فرض پروژه (بخش «پروژه و قطعات» و «لیست برش») استفاده می‌شود.</p>
      <div className="form-grid">
        {SHEET_FIELDS.map((f) => (
          <label key={f.field}>
            {f.label}
            <select value={placement[f.field] || ''} onChange={(e) => onChange({ [f.field]: e.target.value })}>
              <option value="">پیش‌فرض پروژه{defaultSheetNames[f.field] ? ` (${defaultSheetNames[f.field]})` : ''}</option>
              {inventory.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {num(s.thickness)} mm
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="actions">
        <button type="button" onClick={onApplyToWall}>اعمال به همه ماژول‌های این دیوار</button>
      </div>
    </div>
  )
}
