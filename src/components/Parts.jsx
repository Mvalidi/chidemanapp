import { useState } from 'react'
import { createId } from '../lib/storage.js'
import { sumAreaByMaterial, MATERIAL_LABELS } from '../lib/parts.js'
import { num, dimText } from '../lib/format.js'
import { bandMeters, canonicalEdges, edgeLabel } from '../lib/nesting.js'
import EdgePicker from './EdgePicker.jsx'
import CountertopCutView from './CountertopCutView.jsx'
import { arcDescriptor } from '../lib/curve.js'
import { GRAIN_OPTIONS } from '../lib/sheets.js'
import Icon from './Icon.jsx'
const EMPTY_FORM = { partName: '', length: '', width: '', quantity: '1', material: 'body', grain: 'none' }

export default function Parts({ parts, bodyThickness, onChange, onRegenerate, hardwareList = [], showHardwareOnPlan, onToggleHardwareOnPlan }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [bulkMaterial, setBulkMaterial] = useState('facade')
  const [bulkGrain, setBulkGrain] = useState('length')
  // قطعه‌ای که «نمای برش» آن باز است (فقط ردیف‌های صفحه‌ی کابینتی)
  const [previewId, setPreviewId] = useState(null)
  const previewPart = previewId ? parts.find((p) => p.id === previewId) : null

  const areas = sumAreaByMaterial(parts)

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setError('')
  }

  function handleSave(event) {
    event.preventDefault()
    const length = Number(form.length)
    const width = Number(form.width)
    const quantity = Number(form.quantity)
    if (!form.partName.trim()) return setError('نام قطعه را وارد کنید.')
    if (!(length > 0) || !(width > 0)) return setError('طول و عرض باید عدد مثبت باشند.')
    if (!Number.isInteger(quantity) || quantity < 1) return setError('تعداد باید عدد صحیح و مثبت باشد.')

    const item = {
      id: editingId || createId(),
      moduleName: 'دستی',
      partName: form.partName.trim(),
      length,
      width,
      quantity,
      material: form.material,
      grain: form.grain,
    }
    if (editingId) {
      const old = parts.find((p) => p.id === editingId)
      item.moduleName = old ? old.moduleName : item.moduleName
      // ورق اختصاصی قطعه‌ی تولیدشده هنگام ویرایش حفظ می‌شود
      item.sheetId = old ? old.sheetId : undefined
      // شناسه‌ی ماژول و تعداد وجه نوار قطعه هنگام ویرایش حفظ می‌شود
      if (old) {
        item.sourceId = old.sourceId
        if (old.edges !== undefined) item.edges = old.edges
      }
      // شکل کمانی قطعه هم با ابعاد جدید بازسازی می‌شود تا نقشه‌ی ورق درست بماند
      if (old && old.arc) item.arc = arcDescriptor(old.arc, length, width)
      onChange(parts.map((p) => (p.id === editingId ? item : p)))
    } else {
      onChange([...parts, item])
    }
    resetForm()
  }

  function startEdit(p) {
    setEditingId(p.id)
    setError('')
    setForm({
      partName: p.partName,
      length: String(p.length),
      width: String(p.width),
      quantity: String(p.quantity),
      material: p.material,
      grain: p.grain || 'none',
    })
  }

  // رگه‌ی یک قطعه از جدول
  function setGrain(id, grain) {
    onChange(parts.map((p) => (p.id === id ? { ...p, grain } : p)))
  }

  // وجه‌های نوار هر قطعه: مقدار ذخیره‌شده روی قطعه، وگرنه پیش‌فرض همان نوع ورق
  const edgesOf = (p) => canonicalEdges(p.edges, p.material)

  function setEdges(id, edges) {
    onChange(parts.map((p) => (p.id === id ? { ...p, edges } : p)))
  }

  const bandTotal = parts.reduce((s, p) => s + bandMeters(edgesOf(p), p.length, p.width) * Math.max(1, p.quantity || 1), 0)

  // اعمال یک رگه به همه‌ی قطعات یک نوع ورق
  function applyBulkGrain() {
    onChange(parts.map((p) => (p.material === bulkMaterial ? { ...p, grain: bulkGrain } : p)))
  }

  function copyPart(p) {
    onChange([...parts, { ...p, id: createId(), partName: `${p.partName} (کپی)` }])
  }

  function removePart(id) {
    if (!window.confirm('این قطعه حذف شود؟')) return
    onChange(parts.filter((p) => p.id !== id))
    if (editingId === id) resetForm()
  }

  function regenerate() {
    if (!window.confirm('لیست قطعات با چیدمان فعلی جایگزین شود؟ ویرایش‌های دستی از بین می‌روند.')) return
    onRegenerate()
    resetForm()
  }

  return (
    <section>
      <h2>پروژه و قطعات</h2>
      <p className="hint">
        این لیست از روی چیدمان ساخته می‌شود و هر قطعه را می‌توانید ویرایش، کپی یا حذف کنید. ضخامت ورق بدنه: {num(bodyThickness)} mm
      </p>

      <div className="actions">
        <button type="button" onClick={regenerate}>تولید لیست قطعات از چیدمان</button>
      </div>

      <div className="card actions bulk-grain">
        <span className="hint">اعمال رگه به همه‌ی قطعات یک نوع ورق:</span>
        <select value={bulkMaterial} onChange={(e) => setBulkMaterial(e.target.value)}>
          {Object.entries(MATERIAL_LABELS).map(([id, label]) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>
        <select value={bulkGrain} onChange={(e) => setBulkGrain(e.target.value)}>
          {GRAIN_OPTIONS.map((g) => (
            <option key={g.id} value={g.id}>{g.label}</option>
          ))}
        </select>
        <button type="button" onClick={applyBulkGrain}>اعمال به همه</button>
      </div>

      <form className="card form-grid" onSubmit={handleSave}>
        <label>
          نام قطعه
          <input value={form.partName} onChange={(e) => setForm({ ...form, partName: e.target.value })} />
        </label>
        <label>
          طول (mm)
          <input type="number" min="0" value={form.length} onChange={(e) => setForm({ ...form, length: e.target.value })} />
        </label>
        <label>
          عرض (mm)
          <input type="number" min="0" value={form.width} onChange={(e) => setForm({ ...form, width: e.target.value })} />
        </label>
        <label>
          تعداد
          <input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        </label>
        <label>
          نوع ورق
          <select value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })}>
            <option value="body">بدنه</option>
            <option value="facade">نما</option>
          </select>
        </label>
        <label>
          رگه قطعه
          <select value={form.grain} onChange={(e) => setForm({ ...form, grain: e.target.value })}>
            {GRAIN_OPTIONS.map((g) => (
              <option key={g.id} value={g.id}>{g.label}</option>
            ))}
          </select>
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="submit" className="primary">{editingId ? 'ذخیره‌ی تغییرات' : 'افزودن قطعه'}</button>
          {editingId && <button type="button" onClick={resetForm}>انصراف</button>}
        </div>
      </form>

      <h3>یراق‌آلات و هزینه</h3>
      <p className="hint">تعداد هر قلم از چیدمان همین پروژه و قواعد موجودی انبار محاسبه شده است.</p>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>قلم</th>
              <th>واحد</th>
              <th>تعداد</th>
              <th>قیمت واحد</th>
              <th>جمع</th>
            </tr>
          </thead>
          <tbody>
            {hardwareList.map((h) => (
              <tr key={h.id}>
                <td>{h.name}</td>
                <td>{h.unit}</td>
                <td>{num(h.quantity)}</td>
                <td>{h.unitPrice.toLocaleString('fa-IR')}</td>
                <td>{h.total.toLocaleString('fa-IR')}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={4}>جمع کل یراق‌آلات</td>
              <td>{hardwareList.reduce((s, h) => s + h.total, 0).toLocaleString('fa-IR')}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <label className="check">
        <input type="checkbox" checked={showHardwareOnPlan} onChange={(e) => onToggleHardwareOnPlan(e.target.checked)} />
        نمایش یراق در نقشه‌ی دوبعدی (بخش «طراحی چیدمان»)
      </label>

      {parts.length === 0 ? (
        <p className="hint empty-state">
          <Icon name="list" size={22} />
          لیست قطعات خالی است. با دکمه‌ی بالا از چیدمان تولید کنید یا قطعه‌ای دستی اضافه کنید.
        </p>
      ) : (
        <>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ماژول</th>
                  <th>قطعه</th>
                  <th>طول (mm)</th>
                  <th>عرض (mm)</th>
                  <th>تعداد</th>
                  <th>نوع ورق</th>
                  <th>رگه قطعه</th>
                  <th>وجه نوار</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((p) => (
                  <tr key={p.id}>
                    <td>{p.moduleName}</td>
                    <td>
                      {p.partName}
                      {p.arc && (
                        <span className="hint arc-tag">
                          کمان R{num(p.arc.radius)} · {num(p.arc.angle)}° · طول کمان {num(p.arc.arcLength)} · سمت{' '}
                          {p.arc.side === 'left' ? 'چپ' : 'راست'}
                        </span>
                      )}
                      {p.notches?.length > 0 && <span className="hint arc-tag">دوربرش ستون: {p.notches.map((n) => `${num(n.to - n.from)}×${num(n.depthTo - n.depthFrom)} mm`).join('، ')}</span>}
                      {p.holes?.length > 0 && <span className="hint arc-tag">برش صفحه (سینک/گاز): {p.holes.map((h) => `${num(h.x1 - h.x0)}×${num(h.y1 - h.y0)} mm`).join('، ')}</span>}
                      {p.grooves?.length > 0 && (
                        <span className="hint arc-tag">
                          شیار ورق پشت: {p.grooves.map((g) => `${num(g.width)}×${num(g.depth)} mm · ${num(g.at)} mm از لبه‌ی عقب`).join('، ')}
                        </span>
                      )}
                      {p.cuts?.length > 0 && (
                        <button
                          type="button"
                          className={p.id === previewId ? 'primary arc-tag' : 'arc-tag'}
                          onClick={() => setPreviewId(p.id === previewId ? null : p.id)}
                        >
                          {p.id === previewId ? 'بستن نمای برش' : 'نمای برش صفحه'}
                        </button>
                      )}
                    </td>
                    <td>{num(p.length)}</td>
                    <td>{num(p.width)}</td>
                    <td>{num(p.quantity)}</td>
                    <td>{MATERIAL_LABELS[p.material]}</td>
                    <td>
                      <select className="inline-select" value={p.grain || 'none'} onChange={(e) => setGrain(p.id, e.target.value)}>
                        {GRAIN_OPTIONS.map((g) => (
                          <option key={g.id} value={g.id}>{g.label}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <EdgePicker
                        value={p.edges}
                        material={p.material}
                        caption={dimText(p.length, p.width)}
                        onChange={(edges) => setEdges(p.id, edges)}
                      />
                      <span className="hint band-meters">
                        {edgeLabel(p.edges, p.material)} · {bandMeters(edgesOf(p), p.length, p.width).toFixed(2)} م
                      </span>
                    </td>
                    <td className="actions">
                      <button type="button" onClick={() => startEdit(p)}>ویرایش</button>
                      <button type="button" onClick={() => copyPart(p)}>کپی</button>
                      <button type="button" className="danger" onClick={() => removePart(p.id)}>حذف</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {previewPart && <CountertopCutView part={previewPart} onClose={() => setPreviewId(null)} />}
          <p className="hint">
            مساحت کل قطعات بدنه: {areas.body.toFixed(2)} متر مربع · مساحت کل قطعات نما: {areas.facade.toFixed(2)} متر مربع · مساحت صفحه‌ی کابینتی: {areas.top.toFixed(2)} متر مربع · مساحت ورق پاخور: {areas.plinth.toFixed(2)} متر مربع · مساحت ورق تاج: {areas.crown.toFixed(2)} متر مربع
          </p>
          <p className="hint">
            وجه نوار: روی مستطیل قطعه، همان لبه‌ای را که نوار می‌خورد روشن کنید. وجه بالا «جلو» و وجه پایین «پشت» (هر دو لبه‌ی طول) و وجه چپ و راست «کنار چپ» و «کنار راست» (لبه‌های عرض) هستند؛ هیچ وجهی روشن نباشد یعنی بدون نوار. برای بغل، کف و قفسه، لبه‌ی جلو همان لبه‌ی طول است (مثلا بغل ۷۲۰×۵۶۰: «جلو» = همان لبه‌ی ۷۲۰ میلی‌متری).
            جمع نوار لبه‌ی این لیست: {bandTotal.toFixed(2)} متر (در «لیست برش» و «پیش‌فاکتور» به تفکیک گروه بدنه/نما/سایر حساب می‌شود).
          </p>
        </>
      )}
    </section>
  )
}
