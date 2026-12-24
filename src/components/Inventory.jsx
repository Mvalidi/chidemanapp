import { useState } from 'react'
import { createId } from '../lib/storage.js'
import { num } from '../lib/format.js'
import CountertopSettings from './CountertopSettings.jsx'
import PlinthSheetSettings from './PlinthSheetSettings.jsx'
import CrownSheetSettings from './CrownSheetSettings.jsx'
import ClassicStyleSettings from './ClassicStyleSettings.jsx'
import HardwareSettings from './HardwareSettings.jsx'
import CncSettings from './CncSettings.jsx'
import EdgeBandSettings from './EdgeBandSettings.jsx'
import GapSettings from './GapSettings.jsx'
import TieSettings from './TieSettings.jsx'
import { DEFAULT_SHEET_COLOR, grainLabel } from '../lib/sheets.js'
import Icon from './Icon.jsx'

const EMPTY_FORM = {
  name: '',
  thickness: '',
  length: '',
  width: '',
  quantity: '',
  unitPrice: '',
  patterned: false,
  grain: 'length',
  color: DEFAULT_SHEET_COLOR,
}

function toPositiveNumber(value) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

export default function Inventory({
  inventory,
  onChange,
  countertop,
  onCountertopChange,
  plinthSheet,
  onPlinthSheetChange,
  crownSheet,
  onCrownSheetChange,
  plinthProfile,
  onPlinthProfileChange,
  crownProfile,
  onCrownProfileChange,
  classicStyle,
  onClassicStyleChange,
  hardware,
  onHardwareChange,
  cnc,
  onCncChange,
  edgeBands,
  onEdgeBandsChange,
  gaps,
  onGapsChange,
  ties,
  onTiesChange,
  backGroove,
  onBackGrooveChange,
  handleProfile,
  onHandleProfileChange,
  frameProfile,
  onFrameProfileChange,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setError('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    const thickness = toPositiveNumber(form.thickness)
    const length = toPositiveNumber(form.length)
    const width = toPositiveNumber(form.width)
    const quantity = toPositiveNumber(form.quantity)
    const unitPrice = toPositiveNumber(form.unitPrice)

    if (!form.name.trim()) return setError('نام ورق را وارد کنید.')
    if (!thickness || !length || !width) return setError('ضخامت، طول و عرض باید عدد مثبت باشند.')
    if (!quantity) return setError('تعداد باید عدد مثبت باشد.')
    if (!unitPrice) return setError('قیمت واحد باید عدد مثبت باشد.')

    const item = {
      id: editingId || createId(),
      name: form.name.trim(),
      thickness,
      length,
      width,
      quantity,
      unitPrice,
      patterned: Boolean(form.patterned),
      grain: form.grain === 'width' ? 'width' : 'length',
      color: form.color || DEFAULT_SHEET_COLOR,
    }

    if (editingId) {
      onChange(inventory.map((x) => (x.id === editingId ? item : x)))
    } else {
      onChange([...inventory, item])
    }
    resetForm()
  }

  function startEdit(item) {
    setEditingId(item.id)
    setError('')
    setForm({
      name: item.name,
      thickness: String(item.thickness),
      length: String(item.length),
      width: String(item.width),
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
      patterned: Boolean(item.patterned),
      grain: item.grain === 'width' ? 'width' : 'length',
      color: item.color || DEFAULT_SHEET_COLOR,
    })
  }

  function removeItem(id) {
    if (!window.confirm('این ورق از موجودی حذف شود؟')) return
    onChange(inventory.filter((x) => x.id !== id))
    if (editingId === id) resetForm()
  }

  return (
    <section>
      <h2>موجودی انبار</h2>
      <p className="hint">ابعاد بر حسب میلی‌متر و قیمت بر حسب تومان است.</p>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <label>
          نام ورق
          <input value={form.name} onChange={(e) => updateField('name', e.target.value)} placeholder="مثلاً ملامین سفید" />
        </label>
        <label>
          ضخامت (mm)
          <input type="number" min="0" value={form.thickness} onChange={(e) => updateField('thickness', e.target.value)} />
        </label>
        <label>
          طول (mm)
          <input type="number" min="0" value={form.length} onChange={(e) => updateField('length', e.target.value)} />
        </label>
        <label>
          عرض (mm)
          <input type="number" min="0" value={form.width} onChange={(e) => updateField('width', e.target.value)} />
        </label>
        <label>
          تعداد (ورق)
          <input type="number" min="0" value={form.quantity} onChange={(e) => updateField('quantity', e.target.value)} />
        </label>
        <label>
          قیمت واحد (تومان)
          <input type="number" min="0" value={form.unitPrice} onChange={(e) => updateField('unitPrice', e.target.value)} />
        </label>
        <label>
          رنگ در نمای سه‌بعدی
          <input type="color" value={form.color} onChange={(e) => updateField('color', e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={form.patterned} onChange={(e) => updateField('patterned', e.target.checked)} />
          طرح‌دار (رگه‌دار)
        </label>
        <label>
          جهت رگه ورق
          <select value={form.grain} disabled={!form.patterned} onChange={(e) => updateField('grain', e.target.value)}>
            <option value="length">طولی (در راستای طول ورق)</option>
            <option value="width">عرضی (در راستای عرض ورق)</option>
          </select>
        </label>
        <p className="hint">
          ورق طرح‌دار در «لیست برش» چرخانده نمی‌شود؛ جهت هر قطعه را ستون «رگه قطعه» در بخش «پروژه و قطعات» تعیین می‌کند.
        </p>

        {error && <p className="error">{error}</p>}

        <div className="actions">
          <button type="submit" className="primary">{editingId ? 'ذخیره‌ی تغییرات' : 'افزودن ورق'}</button>
          {editingId && (
            <button type="button" onClick={resetForm}>انصراف</button>
          )}
        </div>
      </form>

      {inventory.length === 0 ? (
        <p className="hint empty-state">
          <Icon name="boxes" size={22} />
          هنوز ورقی ثبت نشده است؛ ورق‌های انبار را از فرم بالا اضافه کنید.
        </p>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>نام</th>
                <th>ضخامت</th>
                <th>طول × عرض</th>
                <th>تعداد</th>
                <th>قیمت واحد</th>
                <th>ارزش کل</th>
                <th>رنگ</th>
                <th>طرح و رگه</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{num(item.thickness)}</td>
                  <td>{num(item.length)} × {num(item.width)}</td>
                  <td>{num(item.quantity)}</td>
                  <td>{item.unitPrice.toLocaleString('fa-IR')}</td>
                  <td>{(item.quantity * item.unitPrice).toLocaleString('fa-IR')}</td>
                  <td>
                    <span className="sheet-color" style={{ background: item.color || DEFAULT_SHEET_COLOR }} title={item.color || DEFAULT_SHEET_COLOR} />
                  </td>
                  <td>{item.patterned ? `طرح‌دار · رگه ${grainLabel(item.grain)}` : 'ساده'}</td>
                  <td className="actions">
                    <button type="button" onClick={() => startEdit(item)}>ویرایش</button>
                    <button type="button" className="danger" onClick={() => removeItem(item.id)}>حذف</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CountertopSettings countertop={countertop} onChange={onCountertopChange} />
      <PlinthSheetSettings
        plinthSheet={plinthSheet}
        onChange={onPlinthSheetChange}
        plinthProfile={plinthProfile}
        onProfileChange={onPlinthProfileChange}
      />
      <CrownSheetSettings
        crownSheet={crownSheet}
        onChange={onCrownSheetChange}
        crownProfile={crownProfile}
        onProfileChange={onCrownProfileChange}
      />
      <ClassicStyleSettings classicStyle={classicStyle} onChange={onClassicStyleChange} />
      <HardwareSettings hardware={hardware} onChange={onHardwareChange} />
      <CncSettings cnc={cnc} onChange={onCncChange} />
      <GapSettings gaps={gaps || {}} onChange={onGapsChange} />
      <TieSettings
        ties={ties || {}}
        onChange={onTiesChange}
        backGroove={backGroove || {}}
        onBackGrooveChange={onBackGrooveChange}
        handleProfile={handleProfile || {}}
        onHandleProfileChange={onHandleProfileChange}
        frameProfile={frameProfile || {}}
        onFrameProfileChange={onFrameProfileChange}
      />
      <EdgeBandSettings edgeBands={edgeBands || []} onChange={onEdgeBandsChange} />
    </section>
  )
}
