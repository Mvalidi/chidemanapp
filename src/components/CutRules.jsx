import { useState } from 'react'
import { DEFAULT_CUT_RULES } from '../lib/storage.js'

const FIELDS = [
  { key: 'sheetWidth', label: 'عرض ورق (mm)' },
  { key: 'sheetLength', label: 'طول ورق (mm)' },
  { key: 'kerf', label: 'عرض برش اره (kerf) (mm)' },
  { key: 'wasteMargin', label: 'حاشیه‌ی ضایعات هر لبه (mm)' },
  { key: 'minStrip', label: 'حداقل عرض نوار قابل برش (mm)' },
  { key: 'offcutMin', label: 'حداقل ابعاد باقی‌مانده‌ی قابل نگهداری (mm)' },
  { key: 'bandWastePercent', label: 'ضایعات نوار لبه برای خرید (٪)' },
]

export default function CutRules({ cutRules, onChange }) {
  const [form, setForm] = useState({ ...cutRules })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setMessage('')
  }

  function handleSave(event) {
    event.preventDefault()
    const next = {
      sheetWidth: Number(form.sheetWidth),
      sheetLength: Number(form.sheetLength),
      kerf: Number(form.kerf),
      wasteMargin: Number(form.wasteMargin),
      minStrip: Number(form.minStrip) || 0,
      offcutMin: Number(form.offcutMin) || 0,
      bandWastePercent: Number(form.bandWastePercent) || 0,
    }
    const values = Object.values(next)
    if (values.some((v) => !Number.isFinite(v))) return setError('همه‌ی مقادیر باید عدد باشند.')
    if (next.sheetWidth <= 0 || next.sheetLength <= 0) return setError('ابعاد ورق باید بزرگ‌تر از صفر باشد.')
    if (next.kerf < 0 || next.wasteMargin < 0) return setError('عرض برش و حاشیه نمی‌توانند منفی باشند.')
    if (next.minStrip < 0 || next.offcutMin < 0 || next.bandWastePercent < 0) {
      return setError('حداقل نوار، حداقل باقی‌مانده و درصد ضایعات نمی‌توانند منفی باشند.')
    }
    if (next.sheetWidth - 2 * next.wasteMargin <= 0 || next.sheetLength - 2 * next.wasteMargin <= 0) {
      return setError('حاشیه‌ی ضایعات بیش از حد بزرگ است.')
    }

    setError('')
    onChange(next)
    setMessage('قوانین برش ذخیره شد.')
  }

  function restoreDefaults() {
    setForm({ ...DEFAULT_CUT_RULES })
    onChange({ ...DEFAULT_CUT_RULES })
    setError('')
    setMessage('قوانین استاندارد بازگردانی شد.')
  }

  return (
    <section>
      <h2>قوانین برش</h2>
      <p className="hint">
        مقادیر استاندارد از پیش تنظیم شده‌اند و هر وقت بخواهید قابل تغییر هستند. «حداقل عرض نوار قابل برش» جلوگیری می‌کند
        قطعه طوری چیده شود که یک نوار باریک‌تر از گیره‌ی اره باقی بماند؛ «حداقل ابعاد باقی‌مانده» تعیین می‌کند کدام
        نوارهای آزاد در لیست «باقی‌مانده‌های قابل استفاده» بیایند؛ درصد ضایعات نوار لبه، متراژ خرید نوار را حساب می‌کند.
      </p>

      <form className="card form-grid" onSubmit={handleSave}>
        {FIELDS.map((field) => (
          <label key={field.key}>
            {field.label}
            <input
              type="number"
              min="0"
              value={form[field.key]}
              onChange={(e) => updateField(field.key, e.target.value)}
            />
          </label>
        ))}

        {error && <p className="error">{error}</p>}
        {message && <p className="success">{message}</p>}

        <div className="actions">
          <button type="submit" className="primary">ذخیره</button>
          <button type="button" onClick={restoreDefaults}>بازگردانی استاندارد</button>
        </div>
      </form>
    </section>
  )
}
