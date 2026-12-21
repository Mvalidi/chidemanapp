import { useMemo } from 'react'
import { leftEdge } from '../lib/layout.js'
import { isApplianceModule } from '../lib/modules.js'
import { isCabinetModule } from '../lib/cabinet.js'

// بندانگشتی (عکس) هر الگو: نقشه‌ی کوچک از بالا
// کابینت زمینی آبی، کابینت هوایی خاکستری خط‌چین، لوازم خانگی (و لوازم داخل باکس) فیروزه‌ای.
const KIND_STYLE = {
  base: { fill: 'rgba(77, 141, 255, 0.55)', stroke: 'rgba(147, 197, 253, 0.9)' },
  upper: { fill: 'rgba(148, 163, 184, 0.18)', stroke: 'rgba(148, 163, 184, 0.6)' },
  appliance: { fill: 'rgba(52, 211, 224, 0.55)', stroke: 'rgba(165, 243, 252, 0.95)' },
}
const ORDER = { upper: 0, base: 1, appliance: 2 }

// تبدیل یک عکس چیدمان به مستطیل‌های نقشه‌ی از بالا
function buildPlan(layout) {
  const walls = (layout && layout.walls) || {}
  const placements = (layout && layout.placements) || []
  const W = Math.max(walls.front || 0, walls.back || 0, 600)
  const sideDepth = Math.max(walls.right || 0, walls.left || 0, 0)
  // الگوی تک‌دیوار عمق اتاق ندارد؛ یک نوار متناسب با عرض دیوار رسم می‌شود
  const D = sideDepth > 0 ? sideDepth : Math.max(900, Math.round(W * 0.45))
  const rects = placements.map((p, i) => {
    const wallLength = walls[p.wall] || W
    const left = leftEdge(p, wallLength)
    const width = p.width || 600
    const depth = Math.max(200, Math.min(p.depth || 560, 700))
    let x = left
    let y = 0
    let w = width
    let h = depth
    if (p.wall === 'back') {
      x = W - left - width
      y = D - depth
    } else if (p.wall === 'right') {
      x = W - depth
      y = left
      w = depth
      h = width
    } else if (p.wall === 'left') {
      x = 0
      y = D - left - width
      w = depth
      h = width
    }
    const kind =
      isApplianceModule(p.moduleId) || (p.insert && !isCabinetModule(p.moduleId))
        ? 'appliance'
        : p.moduleId === 'wall-cabinet'
          ? 'upper'
          : 'base'
    return { key: p.id || `${p.wall}-${i}`, x, y, w, h, kind }
  })
  // کابینت‌های هوایی اول رسم می‌شوند؛ در نقشه‌ی از بالا روی زمینی‌ها می‌افتند
  rects.sort((a, b) => ORDER[a.kind] - ORDER[b.kind])
  return { W, D, rects }
}

export default function TemplateThumb({ layout, label = '' }) {
  const plan = useMemo(() => buildPlan(layout), [layout])
  return (
    <svg
      className="preset-thumb"
      viewBox={`0 0 ${plan.W} ${plan.D}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={label ? `نقشه‌ی الگوی ${label}` : 'نقشه‌ی الگو'}
    >
      <rect x={0} y={0} width={plan.W} height={plan.D} fill="#0b1424" />
      {plan.rects.map((r) => (
        <rect
          key={r.key}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          fill={KIND_STYLE[r.kind].fill}
          stroke={KIND_STYLE[r.kind].stroke}
          strokeWidth={1}
          strokeDasharray={r.kind === 'upper' ? '3 2' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <rect
        x={0}
        y={0}
        width={plan.W}
        height={plan.D}
        fill="none"
        stroke="rgba(148, 163, 184, 0.45)"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
