import { num } from '../lib/format.js'

// «نمای خام» قطعه‌ی صفحه‌کابینتی: از بالا، فقط خودِ ورق با همه‌ی برش‌هایش.
// برش سینک/گاز با خط‌چین قرمز و دوربرش ستون با خط‌چین آبی رسم می‌شود تا کارگاه همان را ببرد.
export default function CountertopCutView({ part, onClose = null, title = null }) {
  if (!part) return null
  const length = Math.max(1, Number(part.length) || 0)
  const width = Math.max(1, Number(part.width) || 0)
  const cuts = Array.isArray(part.cuts) ? part.cuts : []
  const pad = Math.max(60, Math.round(Math.max(length, width) * 0.06))
  const stroke = Math.max(2, Math.round(Math.max(length, width) / 260))
  const fontSize = Math.max(28, Math.min(110, Math.min(length, width) / 9))
  const small = Math.round(fontSize * 0.78)

  return (
    <div className="card countertop-cut-view">
      <div className="actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0 }}>{title || `نمای برش: ${part.partName}`}</h3>
        {onClose && (
          <button type="button" onClick={onClose}>
            بستن
          </button>
        )}
      </div>
      <p className="hint">
        ابعاد قطعه: {num(length)} × {num(width)} mm · برش سینک/گاز: {cuts.filter((c) => c.kind === 'hole').length} · دوربرش ستون:{' '}
        {cuts.filter((c) => c.kind === 'notch').length}
      </p>
      <svg
        className="countertop-cut-svg"
        viewBox={`${-pad} ${-pad} ${length + pad * 2} ${width + pad * 2}`}
        role="img"
        aria-label={`نمای برش ${part.partName}`}
      >
        <rect x={0} y={0} width={length} height={width} fill="#f8fafc" stroke="#0f172a" strokeWidth={stroke} />
        {/* خط اندازه‌ی طول و عرض */}
        <text x={length / 2} y={-pad * 0.32} textAnchor="middle" fontSize={fontSize} fill="#0f172a" fontFamily="Vazirmatn Variable, Tahoma, sans-serif">
          {num(length)}
        </text>
        <text
          x={-pad * 0.32}
          y={width / 2}
          textAnchor="middle"
          fontSize={fontSize}
          fill="#0f172a"
          transform={`rotate(-90 ${-pad * 0.32} ${width / 2})`}
          fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
        >
          {num(width)}
        </text>
        {cuts.map((cut, index) => {
          const x = Math.min(cut.x0, cut.x1)
          const y = Math.min(cut.y0, cut.y1)
          const w = Math.abs(cut.x1 - cut.x0)
          const h = Math.abs(cut.y1 - cut.y0)
          const hole = cut.kind === 'hole'
          return (
            <g key={`${cut.kind}-${index}`}>
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill={hole ? 'rgba(220,38,38,0.10)' : 'rgba(37,99,235,0.10)'}
                stroke={hole ? '#dc2626' : '#2563eb'}
                strokeWidth={stroke}
                strokeDasharray="22 14"
              />
              <text
                x={x + w / 2}
                y={y + h / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.min(small, Math.max(24, Math.min(w, h) / 4))}
                fill={hole ? '#991b1b' : '#1e3a8a'}
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                {`${cut.name || ''} ${num(w)}×${num(h)}`}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="hint">
        خط‌چین قرمز: برش سینک/گاز · خط‌چین آبی: دوربرش ستون · بقیه‌ی ورق سالم می‌ماند.
      </p>
    </div>
  )
}
