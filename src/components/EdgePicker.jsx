import { canonicalEdges, toggleEdge, EDGE_SIDES } from '../lib/nesting.js'

// انتخاب وجه‌های نوار لبه روی یک مستطیل کوچک: هر وجه دقیقا همان جایی است که دیده می‌شود.
// «بالا/پایین» لبه‌های طول (جلو و پشت قطعه) و «چپ/راست» لبه‌های عرض (کنار چپ و راست) هستند،
// پس دیگر لازم نیست کاربر از ترتیب دکمه‌ها حدس بزند.
export default function EdgePicker({ value, material, onChange, compact = false, caption = '' }) {
  const edges = canonicalEdges(value, material)
  return (
    <div className={compact ? 'edge-field compact' : 'edge-field'}>
      <div className="edge-piece" role="group" aria-label="وجه‌های نوار لبه">
        {caption && <span className="edge-piece-face">{caption}</span>}
        {EDGE_SIDES.map((side) => {
          const on = edges.includes(side.id)
          return (
            <button
              key={side.id}
              type="button"
              className={on ? `edge-strip edge-${side.side} on` : `edge-strip edge-${side.side}`}
              title={side.label}
              aria-label={side.label}
              aria-pressed={on}
              onClick={() => onChange(toggleEdge(edges, side.id))}
            />
          )
        })}
      </div>
    </div>
  )
}
