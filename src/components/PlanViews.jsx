import { useId, useMemo } from 'react'
import { hasCustomGeometry, frontProjection } from '../lib/sketchupBridge.js'
import { leftEdge, plinthLift, crownBands, boxPanels, boxInsertShapes, isBuiltModule, wallLabel, roomGeometry, placementCorners, isCoffeeBar } from '../lib/layout.js'
import { coffeeInsertShapes } from '../lib/cabinet.js'
import { wallBandPoints } from '../lib/room.js'
import { isApplianceModule } from '../lib/modules.js'
import { fitLabel } from '../lib/format.js'
import { DEFAULT_TIES } from '../lib/storage.js'

// نقشه‌های سند مشتری: نمای هر دیوار با زنجیره‌ی اندازه و نقشه‌ی از بالا.
// SVG ساده و بدون three.js، تا در چاپ و PDF همیشه درست دربیاید.
const FONT = 'Vazirmatn Variable, Tahoma, sans-serif'
const mm = (v) => Math.round(v)

// رنگ‌های نقشه‌ی چاپی (روشن و مستقل از تم برنامه)
const COLORS = {
  wall: '#e2e8f0',
  wallStroke: '#94a3b8',
  base: '#dbeafe',
  baseStroke: '#3b82f6',
  wallCab: '#f1f5f9',
  built: '#e2e8f0',
  builtStroke: '#64748b',
  appliance: '#ccfbf1',
  applianceStroke: '#0d9488',
  dim: '#334155',
  text: '#0f172a',
}

function styleOf(p) {
  if (isApplianceModule(p.moduleId)) return { fill: COLORS.appliance, stroke: COLORS.applianceStroke, dash: '' }
  if (p.moduleId === 'base-cabinet') return { fill: COLORS.base, stroke: COLORS.baseStroke, dash: '' }
  if (p.moduleId === 'wall-cabinet') return { fill: COLORS.wallCab, stroke: COLORS.baseStroke, dash: '' }
  if (isBuiltModule(p.moduleId)) return { fill: COLORS.built, stroke: COLORS.builtStroke, dash: '' }
  return { fill: '#f8fafc', stroke: COLORS.builtStroke, dash: '18 10' }
}

// نمای یک دیوار از داخل اتاق، با زنجیره‌ی اندازه‌ی ماژول‌ها و طول کل دیوار.
export function WallElevation({ layout, wall, title = null, showDims = true, bodyThickness = 18 }) {
  const wallLength = layout.walls[wall] || 0
  const roomHeight = layout.roomHeight || 0
  const plinth = layout.plinth || 0
  const placements = layout.placements.filter((p) => p.wall === wall)
  const fontSize = Math.max(48, Math.min(120, wallLength / 42))
  const smallFont = fontSize * 0.82
  // نوار اندازه‌گذاری بالای دیوار: جا برای خط، اعداد هر قطعه و طول کل
  const dimBand = showDims ? Math.max(300, fontSize * 3.2) : 0
  const labelBand = Math.max(220, wallLength * 0.09)
  const margin = Math.max(80, wallLength * 0.02)
  const width = wallLength + margin * 2
  const height = roomHeight + dimBand + labelBand + margin
  const top = dimBand + margin
  const Y = (v) => top + (roomHeight - v)
  const chainY = top - 26
  const segTextY = chainY - 14
  const totalTextY = chainY - 30 - fontSize
  // شناسه‌ی یکتا برای کادرهای برش متن هر ماژول (چند نما در یک صفحه)
  const elClip = `el${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  // نمای جلو از هندسه‌ی دستی اسکچ‌آپ برای یونیت‌هایی که هندسه‌ی برگشتی دارند
  const customProjections = useMemo(() => {
    const map = new Map()
    ;((layout && layout.placements) || []).forEach((p) => {
      if (p.wall === wall && hasCustomGeometry(p)) map.set(p.id, frontProjection(p.customGeometry.pieces))
    })
    return map
  }, [layout, wall])

  // زنجیره‌ی اندازه: مرز ماژول‌ها به ترتیب افقی + فاصله‌ی خالی بینشان
  const segments = []
  placements
    .map((p) => ({ p, left: leftEdge(p, wallLength) }))
    .sort((a, b) => a.left - b.left)
    .forEach(({ p, left }, index, list) => {
      const next = list[index + 1]
      segments.push({ from: left, to: left + p.width, label: `${mm(p.width)}` })
      if (next && next.left - (left + p.width) > 20) {
        segments.push({ from: left + p.width, to: next.left, label: `${mm(next.left - (left + p.width))}`, gap: true })
      }
    })

  return (
    <svg
      className="doc-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`نمای ${wallLabel(layout, wall)}`}
    >
      <rect x={0} y={0} width={width} height={height} fill="#ffffff" />
      <defs>
        {placements.map((p) => (
          <clipPath id={`${elClip}-${p.id}`} key={`clip-${p.id}`}>
            <rect
              x={margin + leftEdge(p, wallLength)}
              y={Y((p.elevation || 0) + plinthLift(p.moduleId, plinth) + p.height)}
              width={p.width}
              height={p.height}
            />
          </clipPath>
        ))}
      </defs>
      <rect x={margin} y={top} width={wallLength} height={roomHeight} fill={COLORS.wall} stroke={COLORS.wallStroke} strokeWidth={6} />
      <line x1={margin} y1={Y(0)} x2={margin + wallLength} y2={Y(0)} stroke="#475569" strokeWidth={10} />

      {plinth > 0 && placements.some((p) => p.moduleId === 'base-cabinet') && (
        <rect
          x={margin}
          y={Y(plinth)}
          width={wallLength}
          height={plinth}
          fill="#cbd5e1"
          stroke="#94a3b8"
          strokeWidth={3}
          strokeDasharray="20 12"
        />
      )}

      {crownBands(layout)
        .filter((b) => b.wall === wall)
        .map((b, i) => (
          <rect
            key={i}
            x={margin + b.left}
            y={Y(b.bottom + b.height)}
            width={b.length}
            height={b.height}
            fill="#d6d3d1"
            stroke="#a8a29e"
            strokeWidth={3}
          />
        ))}

      {placements.map((p) => {
        const x = margin + leftEdge(p, wallLength)
        const base = (p.elevation || 0) + plinthLift(p.moduleId, plinth)
        const c = styleOf(p)
        const panels = boxPanels(layout, p)
        const insides = isCoffeeBar(p.moduleId)
          ? coffeeInsertShapes({ ...p, offset: leftEdge(p, wallLength), walls: layout.walls }, wallLength, bodyThickness, panels)
          : boxInsertShapes({ ...p, offset: leftEdge(p, wallLength), walls: layout.walls }, wallLength, bodyThickness, panels, DEFAULT_TIES)
        // نام در عرض کادر (یک یا دو خط) و ابعاد زیرش؛ کادر برش، سرریز متن را می‌بندد
        const nameFit = fitLabel(p.name, p.width, smallFont)
        const lineH = nameFit.size * 1.18
        const dims = `${mm(p.width)}×${mm(p.height)}`
        const dimSize = Math.min(smallFont * 0.8, (p.width - 14) / (dims.length * 0.56))
        const cx = x + p.width / 2
        const midY = Y(base + p.height / 2)
        const nameTop = midY - (nameFit.lines.length > 1 ? lineH * 0.45 : 0) - dimSize * 0.62
        const custom = customProjections.get(p.id) || null
        return (
          <g key={p.id}>
            {custom ? (
              <g pointerEvents="none">
                {custom.triangles.map((t, i) => (
                  <polygon
                    key={`ct-${i}`}
                    points={`${x + t.pts[0][0]},${Y(base + t.pts[0][1])} ${x + t.pts[1][0]},${Y(base + t.pts[1][1])} ${x + t.pts[2][0]},${Y(base + t.pts[2][1])}`}
                    fill={t.color}
                  />
                ))}
                {custom.edges.map((e, i) => (
                  <line
                    key={`ce-${i}`}
                    x1={x + e[0]}
                    y1={Y(base + e[1])}
                    x2={x + e[2]}
                    y2={Y(base + e[3])}
                    stroke="#475569"
                    strokeWidth={2.5}
                  />
                ))}
              </g>
            ) : (
              <>
                <rect
                  x={x}
                  y={Y(base + p.height)}
                  width={p.width}
                  height={p.height}
                  fill={c.fill}
                  stroke={c.stroke}
                  strokeWidth={5}
                  strokeDasharray={c.dash || undefined}
                />
                {insides.map((inside) => (
                  <rect
                    key={`inside-${inside.moduleId}`}
                    x={margin + inside.left}
                    y={Y(inside.bottom + inside.height)}
                    width={inside.width}
                    height={inside.height}
                    fill="none"
                    stroke={COLORS.applianceStroke}
                    strokeWidth={3}
                    strokeDasharray="16 10"
                  />
                ))}
              </>
            )}
            <g clipPath={`url(#${elClip}-${p.id})`}>
              <text x={cx} y={nameTop} textAnchor="middle" dominantBaseline="middle" fontSize={nameFit.size} fill={COLORS.text} fontFamily={FONT}>
                {nameFit.lines.map((line, i) => (
                  <tspan key={i} x={cx} dy={i === 0 ? 0 : lineH}>
                    {line}
                  </tspan>
                ))}
              </text>
              {dimSize > smallFont * 0.28 && (
                <text
                  x={cx}
                  y={nameTop + (nameFit.lines.length - 1) * lineH + lineH * 0.95}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={dimSize}
                  fill="#475569"
                  fontFamily={FONT}
                >
                  {dims}
                </text>
              )}
            </g>
          </g>
        )
      })}

      {/* زنجیره‌ی اندازه بالای دیوار */}
      {showDims && (
        <g stroke={COLORS.dim} fill={COLORS.dim} fontFamily={FONT}>
          <line x1={margin} y1={chainY} x2={margin + wallLength} y2={chainY} strokeWidth={3} />
          <line x1={margin} y1={chainY - 14} x2={margin} y2={chainY + 14} strokeWidth={3} />
          <line x1={margin + wallLength} y1={chainY - 14} x2={margin + wallLength} y2={chainY + 14} strokeWidth={3} />
          <text x={margin + wallLength / 2} y={totalTextY} textAnchor="middle" fontSize={fontSize} fill={COLORS.text} stroke="none">
            {`طول دیوار ${mm(wallLength)} mm`}
          </text>
          {segments.map((s, i) => (
            <g key={i}>
              <line x1={margin + s.from} y1={chainY - 14} x2={margin + s.from} y2={chainY + 14} strokeWidth={2.5} />
              <line x1={margin + s.to} y1={chainY - 14} x2={margin + s.to} y2={chainY + 14} strokeWidth={2.5} />
              <line
                x1={margin + s.from}
                y1={chainY}
                x2={margin + s.to}
                y2={chainY}
                strokeWidth={s.gap ? 1.5 : 3}
                strokeDasharray={s.gap ? '10 8' : undefined}
              />
              {s.to - s.from > fontSize * 2.2 && (
                <text
                  x={margin + (s.from + s.to) / 2}
                  y={segTextY}
                  textAnchor="middle"
                  fontSize={smallFont}
                  fill={s.gap ? '#64748b' : COLORS.text}
                  stroke="none"
                >
                  {s.label}
                </text>
              )}
            </g>
          ))}
        </g>
      )}

      {title && (
        <text
          x={margin + wallLength / 2}
          y={top + roomHeight + labelBand * 0.72}
          textAnchor="middle"
          fontSize={fontSize * 1.15}
          fill={COLORS.text}
          fontFamily={FONT}
          fontWeight="600"
        >
          {title}
        </text>
      )}
    </svg>
  )
}

// نقشه‌ی از بالا: چندضلعی اتاق (هر زاویه‌ای) + جای پای هر ماژول روی دیوارها.
// لوازم خانگی خط‌چین. نام هر ماژول داخل کادر چرخیده‌ی خودش جا می‌شود و اندازه‌ی هر دیوار
// با زنجیره‌ی بیرونی نوشته می‌شود، پس با دیوار مورب هم روی هم نمی‌افتد.
// نام ماژول با چرخش هم‌راستای دیوار. متن در راستای طول دیوار نوشته می‌شود، پس اندازه‌ی قلم
// طوری انتخاب می‌شود که هم در عرض کادر جا شود و هم در عمق آن؛ اگر خیلی کوچک شود، نوشته نمی‌شود
// (به‌جای سرریز کردن از کادر یا بریدن وسط حرف).
function fitLabelAlong(text, width, depth, base, angle) {
  const readable = angle > 90 || angle < -90 ? angle + 180 : angle
  const chars = Math.max(3, String(text || '').length)
  const size = Math.min(base, (width - 26) / (chars * 0.62), (depth - 18) / 1.25)
  return { lines: [String(text || '')], angle: readable, size: Math.max(1, size), show: size >= base * 0.36 }
}

const PLAN_PAD = 700
const fmt = (v) => Math.round(v)

function wallBand(wall, walls) {
  return wallBandPoints(wall, walls)
}

const polyPoints = (list) => list.map((p) => `${p.x},${p.y}`).join(' ')

function centroidOf(list) {
  const sum = list.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 })
  return { x: sum.x / list.length, y: sum.y / list.length }
}

export function FloorPlan({ layout }) {
  const geo = roomGeometry(layout.room)
  const b = geo.bounds
  const width = Math.max(800, b.W + PLAN_PAD * 2)
  const height = Math.max(800, b.D + PLAN_PAD * 2)
  const viewX = b.minX - (width - b.W) / 2
  const viewY = b.minY - (height - b.D) / 2
  const baseFont = Math.max(60, Math.min(110, Math.min(b.W || 3000, b.D || 3000) / 26))
  const clipBase = `plan${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const roomCenter = centroidOf(geo.points)

  // جای پای هر ماژول + متن چرخیده‌ی داخل آن
  const modules = (layout.placements || []).map((p) => {
    const frame = geo.byId[p.wall]
    if (!frame) return null
    const left = leftEdge(p, frame.length)
    const setback = Math.max(0, Number(p.setback) || 0)
    const depth = Math.max(40, Number(p.depth) || 0)
    const corners = placementCorners(frame, left, p.width, setback, setback + depth)
    const center = centroidOf(corners)
    const along = Math.max(...corners.map((c) => Math.hypot(c.x - corners[0].x, c.y - corners[0].y)))
    const text = String(p.name || '')
    const fit = fitLabelAlong(text, p.width, depth, baseFont * 0.85, frame.angle)
    return { p, frame, corners, center, along, fit, style: styleOf(p) }
  }).filter(Boolean)

  const dimRows = geo.walls.map((wall) => {
    const mid = { x: (wall.from.x + wall.to.x) / 2, y: (wall.from.y + wall.to.y) / 2 }
    const off = Math.max(wall.thickness, 0) + 260
    const anchor = { x: mid.x - wall.inward.x * off, y: mid.y - wall.inward.y * off }
    const readable = wall.angle > 90 || wall.angle < -90 ? wall.angle + 180 : wall.angle
    const length = fmt(wall.length)
    return { wall, anchor, readable, text: `${length} mm` }
  })

  return (
    <svg
      className="doc-svg"
      viewBox={`${viewX} ${viewY} ${width} ${height}`}
      role="img"
      aria-label="نقشه‌ی از بالای اتاق"
    >
      <defs>
        {modules.map(({ p, corners }) => (
          <clipPath id={`${clipBase}-${p.id}`} key={`clip-${p.id}`}>
            <polygon points={polyPoints(corners)} />
          </clipPath>
        ))}
      </defs>
      <rect x={viewX} y={viewY} width={width} height={height} fill="#ffffff" />

      {geo.closed && geo.points.length >= 3 && (
        <polygon points={polyPoints(geo.points)} fill="#f8fafc" stroke="none" />
      )}

      {geo.walls.map((wall) => {
        const band = wallBand(wall, geo.walls)
        return (
          <g key={`wall-${wall.id}`}>
            {band && <polygon points={polyPoints(band)} fill="#e2e8f0" stroke="#94a3b8" strokeWidth={6} />}
            <line
              x1={wall.from.x}
              y1={wall.from.y}
              x2={wall.to.x}
              y2={wall.to.y}
              stroke="#475569"
              strokeWidth={12}
              strokeLinecap="round"
            />
          </g>
        )
      })}

      {modules.map(({ p, corners, center, fit, style }) => (
        <g key={p.id}>
          <polygon
            points={polyPoints(corners)}
            fill={style.fill}
            stroke={style.stroke}
            strokeWidth={8}
            strokeDasharray={style.dash || undefined}
            strokeLinejoin="round"
          />
          {fit.show && (
            <g clipPath={`url(#${clipBase}-${p.id})`}>
              <text
                x={center.x}
                y={center.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={fit.size}
                fill={COLORS.text}
                fontFamily={FONT}
                transform={`rotate(${fit.angle} ${center.x} ${center.y})`}
              >
                {fit.lines.map((line, i) => (
                  <tspan key={i} x={center.x} dy={i === 0 ? 0 : fit.size * 1.2}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          )}
        </g>
      ))}

      {/* زنجیره‌ی اندازه‌ی بیرون هر دیوار */}
      <g fontFamily={FONT} fill={COLORS.text}>
        {dimRows.map(({ wall, anchor, readable, text }) => {
          const inwardTick = { x: wall.inward.x * 120, y: wall.inward.y * 120 }
          return (
            <g key={`dim-${wall.id}`}>
              <line
                x1={wall.from.x - wall.inward.x * (wall.thickness + 160) + inwardTick.x}
                y1={wall.from.y - wall.inward.y * (wall.thickness + 160) + inwardTick.y}
                x2={wall.to.x - wall.inward.x * (wall.thickness + 160) + inwardTick.x}
                y2={wall.to.y - wall.inward.y * (wall.thickness + 160) + inwardTick.y}
                stroke="#94a3b8"
                strokeWidth={3}
              />
              <text
                x={anchor.x}
                y={anchor.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={baseFont * 0.72}
                transform={`rotate(${readable} ${anchor.x} ${anchor.y})`}
              >
                {text}
              </text>
            </g>
          )
        })}
      </g>

      <g fontFamily={FONT} fontSize={baseFont * 0.68} fill="#475569">
        <line x1={b.minX} y1={b.maxY + PLAN_PAD * 0.55} x2={b.minX + 1000} y2={b.maxY + PLAN_PAD * 0.55} stroke="#475569" strokeWidth={6} />
        <text x={b.minX + 500} y={b.maxY + PLAN_PAD * 0.32} textAnchor="middle">
          ۱ متر
        </text>
        <text x={roomCenter.x} y={b.minY - PLAN_PAD * 0.34} textAnchor="middle" fill={COLORS.text} fontSize={baseFont * 0.8}>
          {`اتاق ${fmt(b.W)}×${fmt(b.D)} mm · مساحت ${fmt(geo.area / 1e6)} متر مربع`}
        </text>
      </g>
    </svg>
  )
}
