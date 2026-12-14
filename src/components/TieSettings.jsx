// قید: نوار بالای یونیت زمینی برای بستن بدنه‌های مجاور به هم (پشت ۳ میلی استقامت ندارد).
// یک تنظیم برای کل پروژه: عرض و ضخامت نوار؛ طول خودکار = عرض داخلی هر یونیت (منهای دو بغل).
import { DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE } from '../lib/storage.js'

const FIELDS = [
  { key: 'width', label: 'عرض قید (mm)', hint: 'نوار در لبه‌ی بالای بدنه (جلو) و لبه‌ی پشتی (بالا و پایین)، از لبه به داخل' },
  { key: 'thickness', label: 'ضخامت قید (mm)', hint: 'ضخامت ورق قید؛ پیش‌فرض ۱۶' },
]

// پنج عدد پروفیل دستگیره‌ی مخفی؛ همین اعداد هم در لیست برش و هم در نمای سه‌بعدی استفاده می‌شوند
const HANDLE_FIELDS = [
  { key: 'baseHeight', label: 'ارتفاع نوار زیر صفحه (mm)', hint: 'نوار عمودی L داخل بالاترین بخش بدنه؛ پیش‌فرض ۵۰', step: 5, min: 10 },
  { key: 'projection', label: 'بیرون‌زدگی افقی (mm)', hint: 'برگشت افقی پایین نوار و عمق فضای انگشت؛ پیش‌فرض ۲۰', step: 5, min: 1 },
  { key: 'baseDoorReduction', label: 'کوتاه‌شدن درب زمینی (mm)', hint: 'درب و نمای کشوی بالاترین طبقه از بالا کوتاه می‌شود؛ پیش‌فرض ۳۰', step: 5, min: 0 },
  { key: 'wallDoorReduction', label: 'پایین‌آمدن درب هوایی (mm)', hint: 'لبه‌ی پایین درب کابینت هوایی این مقدار پایین‌تر از کف بدنه می‌آید تا دست از زیرش جا شود (پروفیل L اجرا نمی‌شود)؛ پیش‌فرض ۲۰', step: 5, min: 0 },
  { key: 'thickness', label: 'ضخامت MDF پروفیل (mm)', hint: 'قطعه‌ی عمودی و افقی از این ضخامت بریده می‌شوند؛ پیش‌فرض ۱۶', step: 1, min: 1 },
]

export default function TieSettings({
  ties = {},
  onChange = () => {},
  backGroove = {},
  onBackGrooveChange = () => {},
  handleProfile = {},
  onHandleProfileChange = () => {},
}) {
  const value = { ...DEFAULT_TIES, ...ties }
  const groove = { ...DEFAULT_BACK_GROOVE, ...backGroove }
  const handle = { ...DEFAULT_HANDLE_PROFILE, ...handleProfile }

  function setField(key, raw) {
    onChange({ ...value, [key]: Math.max(1, Number(raw) || DEFAULT_TIES[key]) })
  }

  function setHandle(key, raw) {
    const field = HANDLE_FIELDS.find((f) => f.key === key)
    const fallback = DEFAULT_HANDLE_PROFILE[key]
    const n = Math.round(Number(raw))
    const next = Number.isFinite(n) ? Math.max(field.min, Math.min(300, n)) : fallback
    onHandleProfileChange({ ...handle, [key]: next })
  }

  function setGroove(patch) {
    const next = { ...groove, ...patch }
    onBackGrooveChange({
      ...next,
      inset: Math.max(1, Math.round(Number(next.inset) || DEFAULT_BACK_GROOVE.inset)),
      depth: Math.max(1, Math.round(Number(next.depth) || DEFAULT_BACK_GROOVE.depth)),
    })
  }

  return (
    <div className="card">
      <h3>قید اتصال یونیت‌های زمینی</h3>
      <p className="hint">
        هر کابینت زمینی سه قید می‌گیرد: یکی در لبه‌ی جلوی بالا و دو تا در لبه‌ی پشتی (بالا و پایین) و بدنه‌های مجاور
        از طریق آن‌ها به هم بسته می‌شوند؛ چون پشت یونیت ۳ میلی است و پیچ اتصال را نگه نمی‌دارد. قید آب‌چکان (طبقه‌ی کابینت
        هوایی که کفش حذف می‌شود) یکی است و در سقف همان طبقه، چسبیده به لبه‌ی جلویی، کار می‌شود تا لولا و کپسولی روی خودش
        نصب شوند. طول هر قید خودکار برابر عرض داخلی یونیت (منهای دو بغل) است، قید پشتی پایین روی کف (و شیار ورق پشت)
        نمی‌نشیند، در «لیست برش» با ورق بدنه حساب می‌شود، نوار لبه نمی‌خورد و در نمای سه‌بعدی آبی نمایش داده می‌شود.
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

      <h3>شیار ورق پشت</h3>
      <p className="hint">
        ورق پشت در شیار بغل سمت راست، بغل سمت چپ و کف می‌نشیند (سقف شیار ندارد). شیار از لبه‌ی عقب پنل فاصله دارد و
        عرضش خودکار برابر ضخامت ورق پشت انتخاب‌شده است؛ فضای عقبِ شیار جای قید پشت است و قید عقب به پشتِ ورق تکیه می‌کند.
        شیار در لیست برش، برچسب قطعات و نمای سه‌بعدی دیده می‌شود و ابعاد ورق پشت به اندازه‌ی عمق شیار بزرگ‌تر می‌شود.
      </p>
      <div className="form-grid">
        <label>
          فاصله‌ی شیار از لبه‌ی عقب (mm)
          <input type="number" min="1" step="5" value={groove.inset} onChange={(e) => setGroove({ inset: e.target.value })} />
          <span className="hint">پیش‌فرض ۲۰</span>
        </label>
        <label>
          عمق شیار (mm)
          <input type="number" min="1" step="1" value={groove.depth} onChange={(e) => setGroove({ depth: e.target.value })} />
          <span className="hint">پیش‌فرض ۸؛ کمتر از نصف ضخامت بدنه باشد</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={groove.enabled !== false} onChange={(e) => setGroove({ enabled: e.target.checked })} />
          شیار ورق پشت روی بغل‌ها و کف زده شود
        </label>
      </div>

      <h3>دستگیره‌ی مخفی (پروفیل L زیر صفحه)</h3>
      <p className="hint">
        در کابینت زمینی، نوار MDF به شکل L داخل بالاترین بخش بدنه می‌نشیند: نوار عمودی زیر صفحه و برگشت افقی
        به سمت درب، تا فضای انگشت باز شود. درب (و نمای کشوی بالاترین طبقه) به اندازه‌ی «کوتاه‌شدن درب زمینی»
        از بالا کوتاه می‌شود و سقف بدنه به اندازه‌ی بیرون‌زدگی + ضخامت پروفیل عقب می‌رود تا تداخل نکند.
        دو ردیف «دستگیره مخفی L» در لیست برش و یک منشور L در نمای سه‌بعدی همین اعداد را نشان می‌دهند.
        در کابینت هوایی پروفیل L اجرا نمی‌شود و فقط درب از پایین کوتاه می‌شود. نوع دستگیره برای هر کابینت
        جداگانه در فرم «طبقات و درب» همان کابینت انتخاب می‌شود.
      </p>
      <div className="form-grid">
        {HANDLE_FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <input
              type="number"
              min={f.min}
              step={f.step}
              value={handle[f.key]}
              onChange={(e) => setHandle(f.key, e.target.value)}
            />
            <span className="hint">{f.hint}</span>
          </label>
        ))}
      </div>
    </div>
  )
}
