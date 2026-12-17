import { useState } from 'react'
import { designChecklist, checklistSummary } from '../lib/checklist.js'
import Icon from './Icon.jsx'

// چک‌لیست طراحی: خطا/هشدارهای طرح فعلی. کلیک روی هر ردیف ماژول مربوطه را برای ویرایش باز می‌کند.
export default function Checklist({ layout, bodyThickness, countertop, gaps, ties = null, onFocus = () => {} }) {
  const [open, setOpen] = useState(false)
  const items = designChecklist(layout, { bodyThickness, countertop, gaps, ties })
  const sum = checklistSummary(items)
  const worst = sum.errors ? 'error' : sum.warns ? 'warn' : 'ok'

  return (
    <div className={`card checklist is-${worst}`}>
      <button type="button" className="checklist-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Icon name={worst === 'ok' ? 'check' : 'alert'} size={16} />
        <b>چک‌لیست طراحی</b>
        <span className="checklist-counts">
          {sum.errors > 0 && <i className="chip error">{sum.errors} خطا</i>}
          {sum.warns > 0 && <i className="chip warn">{sum.warns} هشدار</i>}
          {sum.infos > 0 && <i className="chip">{sum.infos} نکته</i>}
          {sum.total === 0 && <i className="chip ok">موردی نیست</i>}
        </span>
        <Icon name={open ? 'undo' : 'expand'} size={14} className="checklist-toggle" />
      </button>
      {open && (
        <ul className="checklist-list">
          {items.length === 0 && <li className="ok">طرح فعلی هیچ خطای شناخته‌شده‌ای ندارد.</li>}
          {items.map((item) => (
            <li key={item.key} className={item.level}>
              <span>{item.text}</span>
              {item.moduleId && (
                <button type="button" onClick={() => onFocus(item.moduleId)}>
                  ویرایش
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
