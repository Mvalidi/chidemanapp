import { useMemo, useState } from 'react'
import { nestParts, edgeLabel } from '../lib/nesting.js'
import { MATERIAL_LABELS } from '../lib/parts.js'
import { savePagePdf } from '../lib/storage.js'
import Icon from './Icon.jsx'

// برچسب قطعات: هر قطعه‌ی واقعی (نه هر ابعاد) یک برچسب با کد یکتا می‌گیرد.
// کد همان کدی است که روی نقشه‌ی ورق و در لیست برش چاپ می‌شود، پس کارگاه می‌تواند
// برچسب را با نقشه تطبیق دهد. چیدمان صفحه: سه ستون در A4.
export default function Labels({
  parts,
  sheetMap,
  projectName,
  customerName,
  profile,
  edgeBandIds,
  edgeBands,
}) {
  const [filter, setFilter] = useState('all')
  const [compact, setCompact] = useState(false)

  const nest = useMemo(() => nestParts(parts, sheetMap), [parts, sheetMap])

  const labels = useMemo(
    () =>
      nest.materials.flatMap((m) =>
        m.sheets.flatMap((sheet) =>
          sheet.placements.map((p) => ({
            code: p.code,
            name: p.label,
            moduleName: p.moduleName,
            dims: p.dims,
            edges: p.edges,
            edgeCount: p.edgeCount,
            grooves: p.grooves || [],
            material: m.material,
            sheetName: m.sheetName || '',
            sheetIndex: sheet.index,
          })),
        ),
      ),
    [nest],
  )

  const bandOf = (material) => {
    const group = material === 'facade' ? 'facade' : material === 'back' ? 'back' : 'body'
    const id = (edgeBandIds || {})[group]
    return (edgeBands || []).find((b) => b.id === id) || null
  }

  const materials = useMemo(() => {
    const map = new Map()
    labels.forEach((l) => map.set(l.material, (map.get(l.material) || 0) + 1))
    return [...map.entries()]
  }, [labels])

  const shown = filter === 'all' ? labels : labels.filter((l) => l.material === filter)

  return (
    <section className="labels-page">
      <h2>برچسب قطعات</h2>
      <p className="hint">
        برای هر قطعه یک برچسب با کد، ابعاد، وجه نوار و نام ماژول ساخته می‌شود؛ همان کد روی نقشه‌ی ورق و در لیست برش است. برچسب‌ها
        را روی کاغذ چسبی A4 چاپ کنید و هنگام بسته‌بندی روی قطعه بچسبانید.
      </p>

      <div className="card actions no-print">
        <button type="button" className="primary" onClick={() => savePagePdf({ name: `برچسب-${projectName || 'پروژه'}` })}>
          <Icon name="print" size={15} />
          چاپ / PDF
        </button>
        <button type="button" className={compact ? 'primary' : ''} onClick={() => setCompact((v) => !v)}>
          <Icon name="measure" size={15} />
          {compact ? 'برچسب بزرگ' : 'برچسب فشرده'}
        </button>
        <span className="hint">{shown.length} برچسب</span>
      </div>

      <div className="actions tabs no-print">
        <button type="button" className={filter === 'all' ? 'primary' : ''} onClick={() => setFilter('all')}>
          همه ({labels.length})
        </button>
        {materials.map(([material, count]) => (
          <button
            key={material}
            type="button"
            className={filter === material ? 'primary' : ''}
            onClick={() => setFilter(material)}
          >
            {MATERIAL_LABELS[material] || material} ({count})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="hint">قطعه‌ای برای برچسب وجود ندارد؛ اول از «پروژه و قطعات» لیست قطعات را بسازید.</p>
      ) : (
        <div className={`label-sheet doc-page${compact ? ' is-compact' : ''}`}>
          <div className="doc-head label-sheet-head">
            <b>{profile && profile.name ? profile.name : 'کارگاه کابینت'}</b>
            <span>
              پروژه: {projectName} · مشتری: {customerName || '—'}
            </span>
          </div>
          <div className="label-grid">
            {shown.map((l) => {
              const band = bandOf(l.material)
              const edgeText = l.edgeCount ? `${edgeLabel(l.edges, l.material)}${band ? ` · ${band.name}` : ''}` : 'بدون نوار'
              return (
                <div className="label-card" key={`${l.code}-${l.sheetIndex}`}>
                  <div className="label-top">
                    <b className="label-code">{l.code}</b>
                    <span className="label-material">{MATERIAL_LABELS[l.material] || l.material}</span>
                  </div>
                  <div className="label-name">{l.name}</div>
                  <div className="label-dims">{l.dims} mm</div>
                  <div className="label-meta">
                    <span>{l.moduleName || '—'}</span>
                    {!compact && <span>{l.sheetName || `ورق ${l.sheetIndex}`}</span>}
                  </div>
                  <div className="label-edges">{edgeText}</div>
                  {l.grooves.length > 0 && (
                    <div className="label-edges">
                      شیار پشت: {l.grooves.map((g) => `${Math.round(g.width)}×${Math.round(g.depth)} در ${Math.round(g.at)}mm از لبه`).join('، ')}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
