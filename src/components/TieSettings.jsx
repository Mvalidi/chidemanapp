// قید: نوار بالای یونیت زمینی برای بستن بدنه‌های مجاور به هم (پشت ۳ میلی استقامت ندارد).
// یک تنظیم برای کل پروژه: عرض و ضخامت نوار؛ طول خودکار = عرض داخلی هر یونیت (منهای دو بغل).
import { DEFAULT_TIES } from '../lib/storage.js'

const FIELDS = [
  { key: 'width', label: 'عرض قید (mm)', hint: 'نوار در لبه‌ی جلو و لبه‌ی انتهایی، از لبه به داخل' },
  { key: 'thickness', label: 'ضخامت قید (mm)', hint: 'ضخامت ورق قید؛ پیش‌فرض ۱۶' },
]

export default function TieSettings({ ties = {}, onChange = () => {} }) {
  const value = { ...DEFAULT_TIES, ...ties }

  function setField(key, raw) {
    onChange({ ...value, [key]: Math.max(1, Number(raw) || DEFAULT_TIES[key]) })
  }

  return (
    <div className="card">
      <h3>قید اتصال یونیت‌های زمینی</h3>
      <p className="hint">
        بالای هر کابینت زمینی دو قید کار می‌شود (یکی لبه‌ی جلو، یکی لبه‌ی انتهایی) و بدنه‌های مجاور از طریق آن‌ها به هم
        بسته می‌شوند؛ چون پشت یونیت ۳ میلی است و پیچ اتصال را نگه نمی‌دارد. قید آب‌چکان (طبقه‌ی کابینت هوایی که کفش حذف
        می‌شود) یکی است و در سقف همان طبقه، چسبیده به لبه‌ی جلویی، کار می‌شود تا لولا و کپسولی روی خودش نصب شوند. طول هر
        قید خودکار برابر عرض داخلی یونیت (منهای دو بغل) است، در «لیست برش» با ورق بدنه حساب می‌شود، نوار لبه نمی‌خورد و در
        نمای سه‌بعدی آبی نمایش داده می‌شود.
      </p>
      <div className="form-grid">
        {FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input type="number" min="1" step={f.key === 'thickness' ? 1 : 5} value={value[f.key]} onChange={(e) => setField(f.key, e.target.value)} />
            <span className="hint">{f.hint}</span>
          </label>
        ))}
        <label className="check">
          <input
            type="checkbox"
            checked={value.enabled !== false}
            onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
          />
          قید در لیست برش و نمای سه‌بعدی حساب شود
        </label>
      </div>
    </div>
  )
}
