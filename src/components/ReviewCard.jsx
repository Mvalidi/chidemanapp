import { num } from '../lib/format.js'

// کارت «کنترل سریع»: چند عدد خلاصه + پرچم‌های قابل کلیک. مشترک «پروژه و قطعات» و «لیست برش».
// کلیک روی پرچم، فیلتر را عوض می‌کند (دوباره کلیک = برداشتن فیلتر).
export default function ReviewCard({ totals = null, flags = [], active = '', onPick, children }) {
  const current = flags.find((f) => f.id === active)
  const stats = totals
    ? [
        { label: 'ردیف قطعه', value: num(totals.rows) },
        { label: 'تعداد قطعه', value: num(totals.pieces) },
        { label: 'مساحت قطعات', value: `${totals.area.toFixed(2)} m²` },
        { label: 'نوار لبه', value: `${totals.band.toFixed(2)} m` },
      ]
    : []
  return (
    <div className="card review-card no-print">
      <div className="review-head">
        <strong>کنترل سریع</strong>
        <span className="hint">اعداد خلاصه و موارد نیازمند بررسی؛ هر پرچم را بزنید تا فقط همان‌ها دیده شوند.</span>
      </div>
      {stats.length > 0 && (
        <div className="review-stats">
          {stats.map((s) => (
            <span key={s.label} className="review-stat">
              <small>{s.label}</small>
              <b>{s.value}</b>
            </span>
          ))}
        </div>
      )}
      <div className="review-flags">
        {flags.length === 0 ? (
          <span className="flag-clean">موردی برای بررسی نیست.</span>
        ) : (
          <>
            {active && (
              <button type="button" className="flag-chip" onClick={() => onPick && onPick('')}>
                همه
              </button>
            )}
            {flags.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`flag-chip ${f.severity || 'info'}${active === f.id ? ' active' : ''}`}
                title={f.hint || f.label}
                aria-pressed={active === f.id}
                onClick={() => onPick && onPick(active === f.id ? '' : f.id)}
              >
                <b>{num(f.count)}</b>
                <span>{f.label}</span>
              </button>
            ))}
          </>
        )}
      </div>
      {current && current.hint && <p className="hint review-hint">{current.hint}</p>}
      {children}
    </div>
  )
}