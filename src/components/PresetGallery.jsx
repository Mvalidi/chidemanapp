import { useMemo, useState } from 'react'
import { resolveTemplates, snapshotOf } from '../lib/templates.js'
import { createId } from '../lib/storage.js'
import { num } from '../lib/format.js'
import TemplateThumb from './TemplateThumb.jsx'

// دسته‌بندی الگوها برای فیلتر بالای فهرست
const CATEGORIES = [
  { id: 'all', label: 'همه' },
  { id: 'kitchen', label: 'آشپزخانه' },
  { id: 'laundry', label: 'شست‌وشو' },
  { id: 'storage', label: 'کمد و تی‌وی' },
  { id: 'appliance', label: 'با لوازم خانگی' },
  { id: 'mine', label: 'الگوی من' },
]

// گالری الگوهای آماده: اعمال روی پروژه، ذخیره‌ی چیدمان فعلی روی یک الگو،
// ذخیره به‌عنوان الگوی جدید، بازگردانی الگوی پیش‌فرض و حذف الگوی ساخته‌شده.
// هر کارت کوچک است و کنار نام الگو یک بندانگشتی (نقشه‌ی کوچک) دارد.
export default function PresetGallery({
  presets = [],
  layout = null,
  onApply,
  onSavePreset,
  onDeletePreset,
  disabled = false,
}) {
  const templates = useMemo(() => resolveTemplates(presets), [presets])
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')

  const hasPlacements = Boolean(layout && (layout.placements || []).length > 0)

  const shown = useMemo(() => {
    const q = query.trim()
    return templates.filter((tpl) => {
      const byCategory =
        category === 'all' ||
        (category === 'appliance' ? tpl.summary.appliances > 0 : tpl.category === category)
      const byQuery = !q || tpl.name.includes(q) || (tpl.note || '').includes(q)
      return byCategory && byQuery
    })
  }, [templates, category, query])


  function apply(tpl) {
    if (!layout) return
    if (
      hasPlacements &&
      !window.confirm(
        `الگوی «${tpl.name}» جای چیدمان فعلی این پروژه را می‌گیرد و لیست قطعات از نو ساخته می‌شود. ادامه می‌دهید؟`,
      )
    ) {
      return
    }
    onApply(tpl.make())
    setMessage(`الگوی «${tpl.name}» روی این پروژه اعمال شد.`)
    setError('')
  }

  // ذخیره‌ی چیدمان فعلی پروژه روی خود الگو
  function saveOnTemplate(tpl) {
    if (!hasPlacements) return setError('این پروژه ماژولی ندارد؛ اول چیدمان بسازید.')
    const target = tpl.builtIn ? 'الگوی پیش‌فرض' : 'الگوی شما'
    if (!window.confirm(`چیدمان فعلی این پروژه روی ${target} «${tpl.name}» ذخیره شود؟`)) return
    onSavePreset({
      id: tpl.id,
      baseId: tpl.builtIn ? tpl.id : undefined,
      name: tpl.name,
      note: tpl.note,
      layout: snapshotOf(layout),
      updatedAt: Date.now(),
    })
    setMessage(`چیدمان فعلی روی «${tpl.name}» ذخیره شد.`)
    setError('')
  }

  function saveAsNew(event) {
    event.preventDefault()
    const title = name.trim()
    if (!title) return setError('برای الگوی جدید یک نام بنویسید.')
    if (!hasPlacements) return setError('این پروژه ماژولی ندارد؛ اول چیدمان بسازید.')
    onSavePreset({
      id: createId(),
      name: title,
      note: note.trim(),
      layout: snapshotOf(layout),
      updatedAt: Date.now(),
    })
    setName('')
    setNote('')
    setMessage(`الگوی «${title}» از چیدمان فعلی ساخته شد.`)
    setError('')
  }

  function resetTemplate(tpl) {
    if (!window.confirm(`الگوی «${tpl.name}» به نسخه‌ی پیش‌فرض برگردد؟ تغییرات ذخیره‌شده روی آن از بین می‌رود.`)) return
    onDeletePreset(tpl.id)
    setMessage(`الگوی «${tpl.name}» به حالت پیش‌فرض برگشت.`)
    setError('')
  }

  function removeTemplate(tpl) {
    if (!window.confirm(`الگوی «${tpl.name}» برای همیشه حذف شود؟`)) return
    onDeletePreset(tpl.id)
    setMessage(`الگوی «${tpl.name}» حذف شد.`)
    setError('')
  }

  return (
    <div className="card">
      <h3>الگوهای آماده</h3>
      <p className="hint">
        هر الگو یک چیدمان کامل است (دیوارها، پاخور، تاج، کابینت‌های زمینی و هوایی، لوازم، کنج کور و طبقات). الگو را روی
        این پروژه اعمال کنید، هر تغییری لازم است در همان بخش طراحی بدهید و بعد با «ذخیره‌ی چیدمان فعلی روی این الگو»
        تغییرات را روی خود الگو نگه دارید. الگوهای ذخیره‌شده روی همین دستگاه می‌مانند و در همه‌ی پروژه‌ها قابل استفاده‌اند.
        {disabled ? ' برای اعمال الگو اول یک پروژه را باز کنید.' : ''}
      </p>

      <div className="preset-toolbar">
        <input
          className="preset-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجوی الگو…"
          aria-label="جستجوی الگو"
        />
        <div className="actions tabs preset-chips" role="group" aria-label="دسته‌بندی الگوها">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={c.id === category ? 'primary' : ''}
              onClick={() => setCategory(c.id)}
              aria-pressed={c.id === category}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {message && <p className="success">{message}</p>}

      <div className="preset-grid">
        {shown.map((tpl) => (
          <article key={tpl.id} className="preset-card" title={tpl.note || tpl.name}>
            <TemplateThumb layout={tpl.preview} label={tpl.name} />
            <div className="preset-main">
              <div className="preset-head">
                <strong>{tpl.name}</strong>
                <span
                  className={tpl.builtIn ? 'badge' : 'badge preset-badge-mine'}
                  title={tpl.updatedAt ? `آخرین ذخیره: ${new Date(tpl.updatedAt).toLocaleDateString('fa-IR')}` : undefined}
                >
                  {tpl.builtIn ? (tpl.edited ? 'ویرایش‌شده' : 'پیش‌فرض') : 'الگوی من'}
                </span>
              </div>
              <p className="preset-note">{tpl.note || 'بدون توضیح'}</p>
              <p className="preset-meta">
                {num(tpl.summary.modules)} ماژول
                {tpl.summary.appliances > 0 ? ` · ${num(tpl.summary.appliances)} لوازم` : ''}
                {tpl.summary.walls.length ? ` · ${tpl.summary.walls.join('، ')}` : ''}
              </p>
              <div className="preset-actions">
                <button type="button" className="primary" onClick={() => apply(tpl)} disabled={disabled}>
                  اعمال
                </button>
                <button type="button" onClick={() => saveOnTemplate(tpl)} disabled={disabled}>
                  ذخیره روی الگو
                </button>
                {tpl.builtIn && tpl.edited && (
                  <button type="button" onClick={() => resetTemplate(tpl)}>
                    بازگردانی
                  </button>
                )}
                {!tpl.builtIn && (
                  <button type="button" className="danger" onClick={() => removeTemplate(tpl)}>
                    حذف
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
        {shown.length === 0 && <p className="hint">الگویی با این فیلتر پیدا نشد.</p>}
      </div>

      <details className="preset-new">
        <summary>ذخیره‌ی چیدمان فعلی به‌عنوان الگوی جدید</summary>
        <form className="form-grid" onSubmit={saveAsNew}>
          <label>
            نام الگوی جدید
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً آشپزخانه‌ی واحد ۴" />
          </label>
          <label>
            توضیح کوتاه (اختیاری)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="نکته‌های همین چیدمان" />
          </label>
          <div className="actions">
            <button type="submit" disabled={disabled}>
              ذخیره‌ی چیدمان فعلی به‌عنوان الگوی جدید
            </button>
          </div>
        </form>
      </details>
    </div>
  )
}
