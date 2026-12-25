import { num } from '../lib/format.js'
import { DEFAULT_CLASSIC_STYLE } from '../lib/storage.js'
import { DOOR_DECORS, FRAME_JOINS, doorDecorText } from '../lib/classicDoor.js'

// فیلدهای دکور درب سبک کلاسیک (بدون کارت): هم در فرم ساخت پروژه و هم در نوار «سبک پروژه» استفاده می‌شود.
// value = تنظیمات دکور درب همین پروژه (project.classic)؛ onChange یک وصله (patch) می‌فرستد.
// پنج حالت: بدون دکور / قاب داخلی (CNC) / قاب خارجی (روکار) / عمق داخلی (CNC) / عمق خارجی (پنل برجسته).
export default function DoorDecorFields({ value, onChange, showHint = true }) {
  const v = { ...DEFAULT_CLASSIC_STYLE, ...(value || {}) }
  const mode = DOOR_DECORS.some((d) => d.id === v.doorDecor) ? v.doorDecor : DEFAULT_CLASSIC_STYLE.doorDecor
  const join = FRAME_JOINS.some((j) => j.id === v.frameJoin) ? v.frameJoin : DEFAULT_CLASSIC_STYLE.frameJoin

  // فیلد عددی: تا وقتی عدد معتبر است وصله فرستاده می‌شود؛ خالی‌شدن موقت فیلد مقدار قبلی را نگه می‌دارد
  function setNumber(key, raw) {
    if (raw === '' || raw === null) return
    const n = Math.round(Number(raw))
    if (Number.isFinite(n)) onChange({ [key]: n })
  }

  const numberField = (key, label, hint, min, max) => (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={v[key] === '' || v[key] === undefined || v[key] === null ? '' : num(v[key])}
        onChange={(e) => setNumber(key, e.target.value)}
      />
      <span className="hint">{hint}</span>
    </label>
  )

  return (
    <>
      <label>
        دکور درب
        <select value={mode} onChange={(e) => onChange({ doorDecor: e.target.value })}>
          {DOOR_DECORS.map((d) => (
            <option key={d.id} value={d.id}>{d.label}</option>
          ))}
        </select>
        {showHint && <span className="hint">{doorDecorText(v)}</span>}
      </label>
      {mode === 'frame-in' && numberField('doorFrame', 'عرض قاب (mm)', 'حاشیه‌ی دست‌نخورده‌ی خود درب تا شروع فرز', 20, 200)}
      {mode === 'frame-out' && numberField('doorFrame', 'پهنای قاب روکار (mm)', 'عرض ترکه‌های قاب که روی درب چسبانده می‌شود', 20, 200)}
      {mode === 'frame-out' && (
        <label>
          اتصال ترکه‌های قاب روکار
          <select value={join} onChange={(e) => onChange({ frameJoin: e.target.value })}>
            {FRAME_JOINS.map((j) => (
              <option key={j.id} value={j.id}>{j.label}</option>
            ))}
          </select>
        </label>
      )}
      {(mode === 'frame-in' || mode === 'depth-in') &&
        numberField('cncDepth', 'عمق فرز CNC (mm)', 'وسط درب به این عمق پایین می‌رود (کمتر از ضخامت ورق نما)', 1, 16)}
      {(mode === 'depth-in' || mode === 'depth-out' || mode === 'frame-out') && (
        <>
          {numberField(
            'marginX',
            mode === 'frame-out' ? 'فاصله‌ی افقی قاب از لبه (mm)' : 'حاشیه‌ی افقی ناحیه (mm)',
            mode === 'frame-out' ? 'از لبه‌ی چپ و راست درب تا لبه‌ی بیرونی قاب' : 'از لبه‌ی چپ و راست درب',
            0,
            500,
          )}
          {numberField(
            'marginY',
            mode === 'frame-out' ? 'فاصله‌ی عمودی قاب از لبه (mm)' : 'حاشیه‌ی عمودی ناحیه (mm)',
            mode === 'frame-out' ? 'از لبه‌ی بالا و پایین درب تا لبه‌ی بیرونی قاب' : 'از لبه‌ی بالا و پایین درب (ناحیه وسط‌چین است)',
            0,
            500,
          )}
        </>
      )}
      {(mode === 'frame-out' || mode === 'depth-out') &&
        numberField('panelThickness', 'ضخامت قاب روکار / پنل برجسته (mm)', 'برآمدگی روی سطح درب؛ از ورق هم‌ضخامت بریده می‌شود', 1, 50)}
      {mode === 'depth-in' && numberField('cncStepover', 'پیش‌روی هر پاس فرز (mm)', 'برای تبدیل مساحت خال به متر طول مسیر فرز در پیش‌فاکتور', 2, 40)}
    </>
  )
}
