import { useEffect, useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { savePagePdf } from '../lib/storage.js'
import { projectSummary } from '../lib/projectSummary.js'
import { styleOf } from '../lib/profiles.js'
import { renderLayoutViews } from '../lib/snapshot3d.js'
import { prepareWoodImages, woodOf } from '../lib/woodTextures.js'
import { num } from '../lib/format.js'

const SHOT_W = 900
const SHOT_H = 600

// کاتالوگ پروژه‌ها: چند پروژه (همه یا پروژه‌های یک مشتری) را با عکس واقع‌گرای سه‌بعدی،
// نام ورق‌ها، تعداد قطعه/ورق و (اختیاری) مبلغ پیش‌فاکتور در یک سند چاپی/PDF کنار هم می‌گذارد.
// عکس هر پروژه با همان تنظیمات سبک/بافت چوب خودش ساخته می‌شود (lib/snapshot3d.js).
export default function Catalog({ data, profile, onOpenProject = null }) {
  const [customerId, setCustomerId] = useState('all')
  const [withPrice, setWithPrice] = useState(true)
  const [shots, setShots] = useState({})
  const [error, setError] = useState('')

  const customers = data.customers || []
  const customerName = (id) => (customers.find((c) => c.id === id) || {}).name || '—'
  const projects = useMemo(
    () => (data.projects || []).filter((p) => customerId === 'all' || p.customerId === customerId),
    [data.projects, customerId],
  )
  const sheetColors = useMemo(
    () => Object.fromEntries((data.inventory || []).map((s) => [s.id, s.color || ''])),
    [data.inventory],
  )
  const summaries = useMemo(() => {
    const map = {}
    projects.forEach((p) => {
      try {
        map[p.id] = projectSummary(p, data)
      } catch {
        map[p.id] = null
      }
    })
    return map
  }, [projects, data])

  // عکس سه‌بعدی هر پروژه، پشت‌سرهم و با فاصله‌ی کوتاه تا صفحه کند نشود
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await prepareWoodImages(data.woodImages || [])
      } catch {
        // بی‌بافت هم عکس گرفته می‌شود
      }
      for (const p of projects) {
        if (cancelled) return
        const sum = summaries[p.id]
        if (!sum) continue
        await new Promise((resolve) => setTimeout(resolve, 0))
        if (cancelled) return
        try {
          const res = renderLayoutViews({
            layout: p.layout,
            bodyThickness: sum.thickness,
            countertop: data.countertop,
            plinthSheet: data.plinthSheet,
            crownSheet: data.crownSheet,
            crownProfile: sum.crownProfile,
            plinthProfile: sum.plinthProfile,
            doorDecor: sum.doorDecor,
            wood: { slots: woodOf(p.wood), images: data.woodImages || [] },
            colors: { body: sum.bodyColor, facade: sum.facadeColor, sheetColors },
            gaps: data.gaps,
            ties: data.ties,
            backGroove: sum.backGroove,
            handleProfile: data.handleProfile,
            frameProfile: data.frameProfile,
            views: ['iso'],
            width: SHOT_W,
            height: SHOT_H,
            pad: 1.12,
          })
          if (!cancelled && res && res.iso) setShots((prev) => ({ ...prev, [p.id]: res.iso }))
        } catch {
          if (!cancelled) setError('عکس برخی پروژه‌ها ساخته نشد.')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [projects, summaries, data, sheetColors])

  const total = projects.reduce((s, p) => s + ((summaries[p.id] && summaries[p.id].total) || 0), 0)

  return (
    <section className="catalog-page">
      <h2 className="no-print">کاتالوگ پروژه‌ها</h2>
      <p className="hint no-print">
        برای ارائه به مشتری: هر پروژه با عکس واقع‌گرای سه‌بعدی، سبک، ورق‌ها، تعداد قطعه/ورق و (اگر روشن باشد) مبلغ
        پیش‌فاکتور در یک سند چاپی کنار هم می‌آید. عکس‌ها با همان بافت چوب و سبک خودِ هر پروژه ساخته می‌شوند.
      </p>

      <div className="card actions no-print">
        <label className="catalog-filter">
          مشتری
          <select
            value={customerId}
            onChange={(e) => {
              setCustomerId(e.target.value)
              setError('')
            }}
          >
            <option value="all">همه‌ی مشتریان</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <button type="button" className={withPrice ? 'primary' : ''} onClick={() => setWithPrice((v) => !v)}>
          {withPrice ? 'قیمت نمایش داده می‌شود' : 'نمایش قیمت'}
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => savePagePdf({ name: `کاتالوگ-${customerId === 'all' ? 'پروژه‌ها' : customerName(customerId)}` })}
        >
          <Icon name="print" size={15} />
          چاپ / PDF
        </button>
        <span className="hint">{projects.length} پروژه</span>
        {error && <span className="hint">{error}</span>}
      </div>

      {projects.length === 0 ? (
        <p className="hint empty-state">
          <Icon name="info" size={20} />
          هنوز پروژه‌ای برای نمایش در کاتالوگ نیست.
        </p>
      ) : (
        <div className="catalog-sheet doc-page">
          <div className="doc-head">
            <b>{profile && profile.name ? profile.name : 'کارگاه کابینت'}</b>
            <span>
              کاتالوگ پروژه‌ها · {projects.length} پروژه
              {customerId !== 'all' ? ` · مشتری: ${customerName(customerId)}` : ''}
            </span>
          </div>
          <div className="catalog-grid">
            {projects.map((p) => {
              const sum = summaries[p.id]
              const style = styleOf(p)
              return (
                <article
                  className={`catalog-card${onOpenProject ? ' is-clickable' : ''}`}
                  key={p.id}
                  role={onOpenProject ? 'button' : undefined}
                  tabIndex={onOpenProject ? 0 : undefined}
                  title={onOpenProject ? 'بازکردن این پروژه در نمای سه‌بعدی' : undefined}
                  onClick={onOpenProject ? () => onOpenProject(p) : undefined}
                  onKeyDown={
                    onOpenProject
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            onOpenProject(p)
                          }
                        }
                      : undefined
                  }
                >
                  <div className="catalog-shot">
                    {shots[p.id] ? <img src={shots[p.id]} alt={p.name} /> : <span>در حال تهیه‌ی عکس…</span>}
                  </div>
                  <div className="catalog-body">
                    <div className="catalog-title">
                      <strong>{p.name}</strong>
                      <span className={`catalog-style${style === 'classic' ? ' is-classic' : ''}`}>
                        {style === 'classic' ? 'کلاسیک' : 'مدرن'}
                      </span>
                    </div>
                    <div className="catalog-meta">
                      <span>مشتری: {customerName(p.customerId)}</span>
                      {sum && sum.sheetNames.length > 0 && <span>ورق: {sum.sheetNames.join(' + ')}</span>}
                    </div>
                    {sum && (
                      <div className="catalog-stats">
                        {num(sum.parts.length)} قطعه · {num(sum.nest.totals.sheetCount)} ورق
                      </div>
                    )}
                    {withPrice && sum && sum.total !== null && (
                      <div className="catalog-price">{num(Math.round(sum.total))} تومان</div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          {withPrice && total > 0 && (
            <div className="catalog-total">
              جمع تخمینی همه‌ی پروژه‌ها: <b>{num(Math.round(total))} تومان</b>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
