import { useMemo, useState } from 'react'
import { createId } from '../lib/storage.js'
import { sumAreaByMaterial, MATERIAL_LABELS } from '../lib/parts.js'
import { num, dimText } from '../lib/format.js'
import { bandMeters, canonicalEdges, edgeLabel, MATERIAL_ORDER } from '../lib/nesting.js'
import EdgePicker from './EdgePicker.jsx'
import CountertopCutView from './CountertopCutView.jsx'
import { arcDescriptor } from '../lib/curve.js'
import { GRAIN_OPTIONS } from '../lib/sheets.js'
import { CHANGE_LABELS, revertPart, reviewParts } from '../lib/review.js'
import ReviewCard from './ReviewCard.jsx'
import Icon from './Icon.jsx'
const EMPTY_FORM = { partName: '', length: '', width: '', quantity: '1', material: 'body', grain: 'none' }
// انواع ردیف‌های لیست قطعات: ورق‌ها + پروفیل تزئینی متری (در چیدمان ورق نمی‌آید)
const PARTS_MATERIALS = [...MATERIAL_ORDER, 'profile']

// برچسب کوتاه پرچم‌های کنترل کنار نام قطعه (چیپ کوچک روی خود ردیف)
const ROW_TAGS = {
  'no-grain': 'بدون رگه',
  'no-edge': 'بدون نوار',
  duplicate: 'تکراری',
  'orphan-part': 'ماژول حذف‌شده',
  oversized: 'جا نشد',
}

export default function Parts({
  parts,
  bodyThickness,
  onChange,
  onRegenerate,
  hardwareList = [],
  showHardwareOnPlan,
  onToggleHardwareOnPlan,
  freshParts = [],
  layout = null,
  sheetMap = null,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [bulkMaterial, setBulkMaterial] = useState('facade')
  const [bulkGrain, setBulkGrain] = useState('length')
  // قطعه‌ای که «نمای برش» آن باز است (فقط ردیف‌های صفحه‌ی کابینتی)
  const [previewId, setPreviewId] = useState(null)
  const previewPart = previewId ? parts.find((p) => p.id === previewId) : null
  // کنترل سریع و ابزارهای جدول: پرچم فعال، جست‌وجو، فیلتر نوع ورق، مرتب‌سازی، گروه‌بندی
  const [activeFlag, setActiveFlag] = useState('')
  const [query, setQuery] = useState('')
  const [materialFilter, setMaterialFilter] = useState('all')
  const [sortBy, setSortBy] = useState('order')
  const [grouped, setGrouped] = useState(true)

  const areas = sumAreaByMaterial(parts)
  // پرچم‌های کنترل و وضعیت هر ردیف نسبت به خروجی تازه‌ی چیدمان
  const review = useMemo(() => reviewParts(parts, { freshParts, layout, sheetMap }), [parts, freshParts, layout, sheetMap])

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

  // بازگشت ردیف ویرایش‌شده به همان چیزی که چیدمان می‌دهد (شناسه‌ی ردیف عوض نمی‌شود)
  function revertEdited(p) {
    const state = review.states && review.states.get(p.id)
    if (!state || !state.fresh) return
    onChange(parts.map((row) => (row.id === p.id ? revertPart(row, state.fresh) : row)))
  }

  // ابزارهای جدول: فیلتر پرچم فعال، جست‌وجو، فیلتر نوع ورق، مرتب‌سازی و گروه‌بندی
  const activeFlagObj = activeFlag ? review.flags.find((f) => f.id === activeFlag) : null
  const activeIds = activeFlagObj ? new Set(activeFlagObj.partIds) : null
  const q = query.trim()
  const visible = parts.filter((p) => {
    if (activeIds && !activeIds.has(p.id)) return false
    if (materialFilter !== 'all' && p.material !== materialFilter) return false
    if (q && !`${p.partName} ${p.moduleName || ''}`.includes(q)) return false
    return true
  })
  const areaOf = (p) => (Number(p.length) * Number(p.width) * Math.max(1, Number(p.quantity) || 1)) / 1e6
  const sorted = [...visible].sort((a, b) => {
    if (sortBy === 'length-desc') return b.length - a.length || b.width - a.width
    if (sortBy === 'length-asc') return a.length - b.length || a.width - b.width
    if (sortBy === 'module') return String(a.moduleName || '').localeCompare(String(b.moduleName || ''), 'fa') || b.length - a.length
    if (sortBy === 'area') return areaOf(b) - areaOf(a)
    return 0
  })
  const groups = grouped
    ? PARTS_MATERIALS.map((material) => ({ material, rows: sorted.filter((p) => p.material === material) })).filter((g) => g.rows.length > 0)
    : [{ material: null, rows: sorted }]

  return (
    <section>
      <h2>پروژه و قطعات</h2>
      <p className="hint">
        این لیست از روی چیدمان ساخته می‌شود و هر قطعه را می‌توانید ویرایش، کپی یا حذف کنید. ضخامت ورق بدنه: {num(bodyThickness)} mm
      </p>

      <ReviewCard totals={review.totals} flags={review.flags} active={activeFlag} onPick={setActiveFlag} />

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
          <div className="card table-tools">
            <input
              type="search"
              placeholder="جست‌وجو در نام قطعه یا ماژول…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="جست‌وجو در قطعات"
            />
            <select value={materialFilter} onChange={(e) => setMaterialFilter(e.target.value)} aria-label="فیلتر نوع ورق">
              <option value="all">همه‌ی ورق‌ها</option>
              {PARTS_MATERIALS.map((m) => (
                <option key={m} value={m}>{MATERIAL_LABELS[m]}</option>
              ))}
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="مرتب‌سازی">
              <option value="order">ترتیب چیدمان</option>
              <option value="length-desc">طول (بلندترین)</option>
              <option value="length-asc">طول (کوتاه‌ترین)</option>
              <option value="module">نام ماژول</option>
              <option value="area">مساحت</option>
            </select>
            <label className="check">
              <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />
              گروه‌بندی بر اساس نوع ورق
            </label>
            <span className="hint">
              {num(visible.length)} ردیف از {num(parts.length)} ردیف
              {activeFlagObj ? ` · فیلتر: ${activeFlagObj.label}` : ''}
            </span>
          </div>
          {visible.length === 0 ? (
            <p className="hint empty-state">هیچ قطعه‌ای با این فیلترها پیدا نشد.</p>
          ) : (
            <div className="card table-wrap">
              <table className="parts-table">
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
                    <th>عملیات برش</th>
                    <th>دستورها</th>
                  </tr>
                </thead>
                {groups.map((group) => {
                  const pieces = group.rows.reduce((s, p) => s + Math.max(1, Number(p.quantity) || 1), 0)
                  const groupArea = group.rows.reduce((s, p) => s + areaOf(p), 0)
                  const groupBand = group.rows.reduce(
                    (s, p) => s + bandMeters(edgesOf(p), p.length, p.width) * Math.max(1, Number(p.quantity) || 1),
                    0,
                  )
                  // پروفیل تزئینی متری است: جمع گروه بر حسب متر طول، نه متر مربع و نوار
                  const groupMeters =
                    group.rows.reduce((s, p) => s + (Number(p.length) || 0) * Math.max(1, Number(p.quantity) || 1), 0) / 1000
                  return (
                    <tbody key={group.material || 'all'}>
                      {group.material && (
                        <tr className="group-row">
                          <td colSpan={10}>
                            <strong>{MATERIAL_LABELS[group.material]}</strong>
                            <span className="hint">
                              {' '}· {num(group.rows.length)} ردیف · {num(pieces)} قطعه ·{' '}
                              {group.material === 'profile'
                                ? `${groupMeters.toFixed(2)} متر طول · بدون نوار`
                                : `${groupArea.toFixed(2)} m² · نوار ${groupBand.toFixed(2)} m`}
                            </span>
                          </td>
                        </tr>
                      )}
                      {group.rows.map((p) => {
                        const state = review.states && review.states.get(p.id)
                        const flagIds = (review.partFlags.get(p.id) || []).filter((id) => id !== 'edited' && id !== 'manual')
                        const ops = []
                        if (p.arc) {
                          ops.push(
                            `کمان R${num(p.arc.radius)} · ${num(p.arc.angle)}° · طول کمان ${num(p.arc.arcLength)} · سمت ${
                              p.arc.side === 'left' ? 'چپ' : 'راست'
                            }`,
                          )
                        }
                        if (p.notches?.length) {
                          ops.push(`دوربرش ستون: ${p.notches.map((n) => `${num(n.to - n.from)}×${num(n.depthTo - n.depthFrom)} mm`).join('، ')}`)
                        }
                        if (p.holes?.length) {
                          ops.push(`برش صفحه (سینک/گاز): ${p.holes.map((h) => `${num(h.x1 - h.x0)}×${num(h.y1 - h.y0)} mm`).join('، ')}`)
                        }
                        if (p.thickness) {
                          ops.push(`ضخامت ${num(p.thickness)} mm (از ورق هم‌ضخامت)`)
                        }
                        if (p.cnc > 0) {
                          const what = p.cncMode === 'frame-in' ? 'قاب داخلی' : 'عمق داخلی'
                          ops.push(`فرز CNC ${what}: ${num(p.cnc)} متر مسیر · عمق ${num(p.cncDepth)} mm`)
                        }
                        if (p.grooves?.length) {
                          ops.push(`شیار ورق پشت: ${p.grooves.map((g) => `${num(g.width)}×${num(g.depth)} mm · ${num(g.at)} mm از لبه‌ی عقب`).join('، ')}`)
                        }
                        return (
                          <tr key={p.id}>
                            <td>{p.moduleName}</td>
                            <td>
                              {p.partName}
                              {state?.state === 'edited' && (
                                <span
                                  className="tag tag-edited"
                                  title={`با چیدمان فرق دارد: ${state.changes.map((c) => CHANGE_LABELS[c] || c).join('، ')}`}
                                >
                                  ویرایش دستی
                                </span>
                              )}
                              {state?.state === 'manual' && <span className="tag tag-manual">افزوده‌ی دستی</span>}
                              {flagIds.map((id) => (
                                <span key={id} className={`tag${id === 'orphan-part' ? ' tag-warn' : ''}`}>
                                  {ROW_TAGS[id] || id}
                                </span>
                              ))}
                            </td>
                            <td className="num-cell">{num(p.length)}</td>
                            <td className="num-cell">{num(p.width)}</td>
                            <td className="num-cell">{num(p.quantity)}</td>
                            <td>{MATERIAL_LABELS[p.material]}</td>
                            <td>
                              <select
                                className="inline-select"
                                value={p.grain || 'none'}
                                onChange={(e) => setGrain(p.id, e.target.value)}
                              >
                                {GRAIN_OPTIONS.map((g) => (
                                  <option key={g.id} value={g.id}>{g.label}</option>
                                ))}
                              </select>
                            </td>
                            <td>
                              {p.material === 'profile' ? (
                                <span className="hint">پروفیل متری · بدون نوار</span>
                              ) : (
                                <>
                                  <EdgePicker
                                    value={p.edges}
                                    material={p.material}
                                    caption={dimText(p.length, p.width)}
                                    onChange={(edges) => setEdges(p.id, edges)}
                                  />
                                  <span className="hint band-meters">
                                    {edgeLabel(p.edges, p.material)} · {bandMeters(edgesOf(p), p.length, p.width).toFixed(2)} م
                                  </span>
                                </>
                              )}
                            </td>
                            <td>
                              {ops.length > 0 && (
                                <span className="op-tags">
                                  {ops.map((text) => (
                                    <span key={text} className="tag">{text}</span>
                                  ))}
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
                              {ops.length === 0 && !(p.cuts?.length > 0) && <span className="hint">—</span>}
                            </td>
                            <td className="actions">
                              <button type="button" onClick={() => startEdit(p)}>ویرایش</button>
                              {state?.state === 'edited' && (
                                <button
                                  type="button"
                                  onClick={() => revertEdited(p)}
                                  title="رگه، وجه نوار، جنس و ورق این ردیف به مقدار چیدمان برمی‌گردد"
                                >
                                  بازگشت به چیدمان
                                </button>
                              )}
                              <button type="button" onClick={() => copyPart(p)}>کپی</button>
                              <button type="button" className="danger" onClick={() => removePart(p.id)}>حذف</button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  )
                })}
              </table>
            </div>
          )}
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
