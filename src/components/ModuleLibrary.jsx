import { useState } from 'react'
import { createId } from '../lib/storage.js'
import { moduleById } from '../lib/modules.js'
import { num } from '../lib/format.js'
import Icon from './Icon.jsx'

// کتابخانه‌ی ماژول‌های کارگاه: ماژول‌های پرتکرار با نام و ابعاد ذخیره می‌شوند و با یک کلیک
// روی دیوار جاری اضافه می‌شوند. ذخیره از ماژول انتخاب‌شده (با طبقات و تنظیماتش) انجام می‌شود.
export default function ModuleLibrary({ library = [], onChange = () => {}, onPlace = () => {}, current = null }) {
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)

  function saveCurrent() {
    if (!current) return
    const clean = (name || current.name || '').trim()
    if (!clean) return
    const item = {
      id: createId(),
      name: clean,
      moduleId: current.moduleId,
      width: current.width,
      height: current.height,
      depth: current.depth,
      elevation: current.elevation,
      setback: current.setback || 0,
      insert: current.insert || undefined,
      hasFront: current.hasFront,
      hasBack: current.hasBack,
      floors: current.floors ? JSON.parse(JSON.stringify(current.floors)) : undefined,
      blindCorner: current.blindCorner,
      blindSide: current.blindSide,
      blindWidth: current.blindWidth,
    }
    onChange([...library, item])
    setName('')
  }

  return (
    <div className="card module-library">
      <button type="button" className="library-head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Icon name="boxes" size={16} />
        <b>کتابخانه‌ی ماژول‌های کارگاه</b>
        <i className="chip">{library.length}</i>
        <Icon name={open ? 'undo' : 'expand'} size={14} className="checklist-toggle" />
      </button>

      {open && (
        <>
          <div className="library-save">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={current ? `نام برای «${current.name}»` : 'اول یک ماژول را انتخاب کنید'}
              disabled={!current}
            />
            <button type="button" onClick={saveCurrent} disabled={!current}>
              <Icon name="download" size={14} />
              ذخیره‌ی ماژول انتخاب‌شده
            </button>
          </div>

          {library.length === 0 ? (
            <p className="hint">هنوز ماژولی ذخیره نشده است. ماژول‌های پرتکرار کارگاه را اینجا نگه دارید تا با یک کلیک تکرار شوند.</p>
          ) : (
            <ul className="library-list">
              {library.map((item) => {
                const def = moduleById(item.moduleId)
                return (
                  <li key={item.id}>
                    <div>
                      <b>{item.name}</b>
                      <span className="hint">
                        {def ? def.name : item.moduleId} · {num(item.width)}×{num(item.height)}×{num(item.depth)}
                        {item.insert ? ` · ${(moduleById(item.insert) || {}).name || item.insert}` : ''}
                      </span>
                    </div>
                    <div className="library-actions">
                      <button type="button" className="primary" onClick={() => onPlace(item)}>
                        افزودن
                      </button>
                      <button type="button" onClick={() => onChange(library.filter((x) => x.id !== item.id))} title="حذف از کتابخانه">
                        <Icon name="alert" size={14} />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
