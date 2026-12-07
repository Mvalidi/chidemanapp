import { useState } from 'react'
import { createId, DEFAULT_EDGE_BAND } from '../lib/storage.js'
import { num } from '../lib/format.js'

const EMPTY_FORM = { name: '', thickness: String(DEFAULT_EDGE_BAND.thickness), pricePerMeter: '' }

const toPositive = (v) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

// نوار لبه‌های انبار: نام، ضخامت و قیمت هر متر. در «لیست برش» برای لبه‌های در دید قطعات استفاده می‌شود.
export default function EdgeBandSettings({ edgeBands = [], onChange }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setError('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    const thickness = toPositive(form.thickness)
    const pricePerMeter = toPositive(form.pricePerMeter)
    if (!form.name.trim()) return setError('نام نوار را وارد کنید.')
    if (!thickness) return setError('ضخامت نوار باید عدد مثبت باشد.')
    if (!pricePerMeter) return setError('قیمت هر متر باید عدد مثبت باشد.')

    const item = { id: editingId || createId(), name: form.name.trim(), thickness, pricePerMeter }
    if (editingId) onChange(edgeBands.map((b) => (b.id === editingId ? item : b)))
    else onChange([...edgeBands, item])
    resetForm()
  }

  function startEdit(band) {
    setEditingId(band.id)
    setError('')
    setForm({ name: band.name, thickness: String(band.thickness), pricePerMeter: String(band.pricePerMeter) })
  }

  function removeItem(id) {
    if (!window.confirm('این نوار از موجودی حذف شود؟')) return
    onChange(edgeBands.filter((b) => b.id !== id))
    if (editingId === id) resetForm()
  }

  return (
    <div className="card">
      <h3>نوار لبه</h3>
      <p className="hint">
        نوار لبه روی لبه‌های در دید قطعات می‌خورد: درب و کشوی نما چهار لبه، بدنه و صفحه و پاخور و تاج فقط لبه‌ی جلو،
        پشت بدون نوار. تعداد لبه و متراژ در «لیست برش کارگاه» حساب می‌شود.
      </p>
      <form className="form-grid" onSubmit={handleSubmit}>
        <label>
          نام نوار
          <input value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="مثلاً نوار PVC سفید" />
        </label>
        <label>
          ضخامت (mm)
          <input type="number" min="0" step="0.1" value={form.thickness} onChange={(e) => setField('thickness', e.target.value)} />
        </label>
        <label>
          قیمت هر متر (تومان)
          <input type="number" min="0" value={form.pricePerMeter} onChange={(e) => setField('pricePerMeter', e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="submit" className="primary">
            {editingId ? 'ذخیره‌ی تغییرات' : 'افزودن نوار'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm}>
              انصراف
            </button>
          )}
        </div>
      </form>

      {edgeBands.length === 0 ? (
        <p className="hint">هنوز نواری ثبت نشده است.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>نام نوار</th>
                <th>ضخامت (mm)</th>
                <th>قیمت هر متر (تومان)</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {edgeBands.map((band) => (
                <tr key={band.id}>
                  <td>{band.name}</td>
                  <td>{num(band.thickness)}</td>
                  <td>{band.pricePerMeter.toLocaleString('fa-IR')}</td>
                  <td className="actions">
                    <button type="button" onClick={() => startEdit(band)}>
                      ویرایش
                    </button>
                    <button type="button" className="danger" onClick={() => removeItem(band.id)}>
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}