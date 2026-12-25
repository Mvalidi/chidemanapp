import { num } from '../lib/format.js'
import { DEFAULT_CLASSIC_STYLE } from '../lib/storage.js'
import { DOOR_DECORS, FRAME_JOINS, doorDecorText } from '../lib/classicDoor.js'

// تنظیمات سبک کلاسیک — دکور درب (پنج حالت):
// بدون دکور / قاب داخلی (CNC) / قاب خارجی (روکار) / عمق داخلی (CNC بدون قاب) / عمق خارجی (پنل برجسته).
// سبک هر پروژه از سرصفحه‌ی همان پروژه انتخاب می‌شود (مدرن / کلاسیک)؛ این‌ها فقط پیش‌فرض کلاسیک انبارند.
export default function ClassicStyleSettings({ classicStyle, onChange }) {
  const value = { ...DEFAULT_CLASSIC_STYLE, ...(classicStyle || {}) }
  const mode = value.doorDecor

  function setField(key, raw) {
    onChange({ ...value, [key]: raw })
  }

  // فیلد عددی: خالی → خالی (نرمال‌سازی در doorDecorOf پیش‌فرض را می‌گذارد)، در غیر این صورت عدد
  function setNumber(key, raw, fallback) {
    if (raw === '' || raw === null) return setField(key, '')
    const n = Math.round(Number(raw))
    setField(key, Number.isFinite(n) ? n : fallback)
  }

  const numberField = (key, label, hint, min, max) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={value[key] === '' || value[key] === undefined ? '' : num(value[key])}
        onChange={(e) => setNumber(key, e.target.value, DEFAULT_CLASSIC_STYLE[key])}
      />
      <span className="hint">{hint}</span>
    </label>
  )

  return (
    <div className="card">
      <h3>سبک کلاسیک</h3>
      <p className="hint">
        سبک هر پروژه از سرصفحه‌ی همان پروژه انتخاب می‌شود (مدرن / کلاسیک). در پروژه‌ی کلاسیک تاج و پاخور با پروفیل تزئینی
        خطی (بالا) و درب‌ها و جلوی کشوها با دکور درب زیر ساخته می‌شوند:
      </p>
      <div className="form-grid">
        <label>
          دکور درب
          <select value={mode} onChange={(e) => setField('doorDecor', e.target.value)}>
            {DOOR_DECORS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
          <span className="hint">{doorDecorText(value)}</span>
        </label>
        {(mode === 'frame-in' || mode === 'frame-out') &&
          numberField('doorFrame', 'عرض قاب (mm)', 'قاب داخلی: حاشیه‌ی دست‌نخورده‌ی خود درب — قاب خارجی: عرض ترکه‌ی روکار', 20, 200)}
        {mode === 'frame-out' && (
          <label>
            اتصال ترکه‌های قاب روکار
            <select value={value.frameJoin} onChange={(e) => setField('frameJoin', e.target.value)}>
              {FRAME_JOINS.map((j) => (
                <option key={j.id} value={j.id}>{j.label}</option>
              ))}
            </select>
          </label>
        )}
        {(mode === 'frame-in' || mode === 'depth-in') &&
          numberField('cncDepth', 'عمق فرز CNC (mm)', 'وسط درب به این عمق پایین می‌رود (کمتر از ضخامت ورق نما)', 1, 16)}
        {(mode === 'depth-in' || mode === 'depth-out') && (
          <>
            {numberField('marginX', 'حاشیه‌ی افقی ناحیه (mm)', 'فاصله‌ی ناحیه از لبه‌ی چپ و راست درب', 0, 500)}
            {numberField('marginY', 'حاشیه‌ی عمودی ناحیه (mm)', 'فاصله‌ی ناحیه از لبه‌ی بالا و پایین درب (ناحیه همیشه وسط درب است)', 0, 500)}
          </>
        )}
        {(mode === 'frame-out' || mode === 'depth-out') &&
          numberField('panelThickness', 'ضخامت قاب روکار / پنل برجسته (mm)', 'برآمدگی روی سطح درب؛ از ورق هم‌ضخامت بریده می‌شود', 1, 50)}
        {mode === 'depth-in' &&
          numberField('cncStepover', 'پیش‌روی هر پاس فرز (mm)', 'برای تبدیل مساحت خال به متر طول مسیر فرز در پیش‌فاکتور', 2, 40)}
      </div>
      <p className="hint">
        بدون دکور و حالت‌های CNC (قاب داخلی/عمق داخلی): لیست برش فقط یک ردیف درب کامل دارد و کار فرز به شکل «متر طول
        مسیر» در پیش‌فاکتور می‌آید (قاب داخلی: دور تا دور بازشو؛ عمق داخلی: دور تا دور ناحیه + مساحت خال ÷ پیش‌روی هر
        پاس). قاب خارجی: ردیف‌های «قاب روکار عمودی/افقی» اضافه می‌شود. عمق خارجی: ردیف «پنل برجسته» با نوار لبه‌ی چهار طرف.
      </p>
    </div>
  )
}
