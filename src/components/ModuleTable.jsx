import { Fragment, useState } from 'react'
import { MODULES, boxInsertDef, boxInsertTopDef } from '../lib/modules.js'
import { num } from '../lib/format.js'

// جدول ماژول‌ها. با کلیک روی «افزودن روی/زیر» یک انتخابگر زیر همان ردیف باز می‌شود
// و ماژول با یک کلیک روی «روی» یا «زیر» همان‌جا ساخته می‌شود.
export default function ModuleTable({ placements, selectedId, onEdit, onCopy, onRemove, onStack, stackError }) {
  const [openId, setOpenId] = useState(null)
  const [pick, setPick] = useState(MODULES[0].id)

  if (placements.length === 0) {
    return <p className="hint">روی این دیوار ماژولی وجود ندارد.</p>
  }

  function togglePicker(id) {
    setOpenId(openId === id ? null : id)
  }

  function stack(p, direction) {
    if (onStack(p, direction, pick)) setOpenId(null)
  }

  return (
    <div className="card table-wrap">
      <table>
        <thead>
          <tr>
            <th>ماژول</th>
            <th>فاصله از ابتدا</th>
            <th>فاصله از کف</th>
            <th>عرض</th>
            <th>ارتفاع</th>
            <th>عمق</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          {placements.map((p) => (
            <Fragment key={p.id}>
              <tr className={p.id === selectedId ? 'row-selected' : ''}>
                <td>
                  {p.name}
                  {boxInsertDef(p) && <span className="inset-tag">{boxInsertDef(p).name}</span>}
                  {boxInsertTopDef(p) && <span className="inset-tag">{boxInsertTopDef(p).name}</span>}
                </td>
                <td>{num(p.offset)}</td>
                <td>{num(p.elevation)}</td>
                <td>{num(p.width)}</td>
                <td>{num(p.height)}</td>
                <td>{num(p.depth)}</td>
                <td className="actions">
                  <button type="button" onClick={() => onEdit(p)}>ویرایش</button>
                  <button type="button" onClick={() => onCopy(p)}>کپی</button>
                  <button type="button" className={openId === p.id ? 'primary' : ''} onClick={() => togglePicker(p.id)}>
                    افزودن روی/زیر
                  </button>
                  <button type="button" className="danger" onClick={() => onRemove(p.id)}>حذف</button>
                </td>
              </tr>
              {openId === p.id && (
                <tr>
                  <td colSpan={7}>
                    <div className="stack-picker">
                      <span>ماژول روی/زیر «{p.name}»:</span>
                      <select value={pick} onChange={(e) => setPick(e.target.value)}>
                        {MODULES.map((m) => (
                          <option key={m.id} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                      <button type="button" className="primary" onClick={() => stack(p, 'above')}>روی این ماژول</button>
                      <button type="button" className="primary" onClick={() => stack(p, 'below')}>زیر این ماژول</button>
                      <button type="button" onClick={() => setOpenId(null)}>بستن</button>
                    </div>
                    {stackError && <p className="error">{stackError}</p>}
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
