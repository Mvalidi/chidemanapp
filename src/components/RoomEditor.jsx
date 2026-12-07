import { useMemo, useRef, useState } from 'react'
import {
  roomGeometry,
  appendPoint,
  closeRoom,
  openRoom,
  movePoint,
  removePoint,
  insertPointOnWall,
  setWallLength,
  setWallAngle,
  updateWall,
  addIndependentWall,
  setIndependentWall,
  flipRoomSide,
  DEFAULT_WALL_THICKNESS,
} from '../lib/room.js'
import { num } from '../lib/format.js'
import { LABEL_FONT, readableAngle, layoutWallLabels } from '../lib/roomLabels.js'
import Icon from './Icon.jsx'

// ترسیم اتاق در فضای دوبعدی: نقطه‌ها را با کلیک می‌گذاری، گوشه‌ها را می‌کشی و
// طول/زاویه/ضخامت هر دیوار را عددی هم می‌توانی تنظیم کنی. اتاق می‌تواند بسته (چندضلعی)
// یا باز (زنجیره‌ی دیوارها) باشد و هر دیوار زاویه‌ی دلخواه نسبت به بقیه دارد.
const PADDING = 500 // mm حاشیه‌ی دور نقشه
const MIN_VIEW = 1200

// ورودی عددی که متنِ در حال تایپ را نگه می‌دارد. مقدار مدل بعد از هر کلید به‌روز می‌شود،
// ولی متن ورودی بازنویسی نمی‌شود؛ وگرنه محدودسازی مدل (حداقل طول، گرد کردن) تایپ را می‌خورد.
function NumberField({ value, onChange, min = 0, step = 10, ...rest }) {
  const [text, setText] = useState(null)
  const shown = text === null ? String(Math.round(Number(value) || 0)) : text
  return (
    <input
      type="number"
      min={min}
      step={step}
      value={shown}
      onChange={(event) => {
        setText(event.target.value)
        const next = Number(event.target.value)
        if (Number.isFinite(next)) onChange(next)
      }}
      onBlur={() => setText(null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      {...rest}
    />
  )
}

// تغییر کوچک هندسه نباید زوم/مرکز نقشه را پشت‌سرهم جابه‌جا کند؛ کادر نقشه روی شبکه‌ی ۲۵۰mm
// گرد می‌شود تا فقط با تغییرهای واقعی (نه هر میلی‌متر) بازمحاسبه شود.
const VIEW_SNAP = 250
function snapView(view) {
  const w = Math.max(MIN_VIEW, Math.ceil(view.w / VIEW_SNAP) * VIEW_SNAP)
  const h = Math.max(MIN_VIEW, Math.ceil(view.h / VIEW_SNAP) * VIEW_SNAP)
  const cx = Math.round((view.x + view.w / 2) / VIEW_SNAP) * VIEW_SNAP
  const cy = Math.round((view.y + view.h / 2) / VIEW_SNAP) * VIEW_SNAP
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}

export default function RoomEditor({ room, onChange }) {
  const geo = useMemo(() => roomGeometry(room), [room])
  const svgRef = useRef(null)
  const [drawing, setDrawing] = useState(false)
  const [dragIndex, setDragIndex] = useState(null)
  const [selectedWall, setSelectedWall] = useState(null)
  const [message, setMessage] = useState('')

  const labels = useMemo(() => layoutWallLabels(geo), [geo])

  // دیوار انتخاب‌شده: هم فریم هندسی و هم رکورد ذخیره‌شده (برای دیوار مستقل)
  const selectedFrame = selectedWall ? geo.walls.find((wall) => wall.id === selectedWall) || null : null
  const selectedStored = selectedFrame ? room.walls.find((wall) => wall.id === selectedFrame.id) : null
  const hostFrame = selectedStored && selectedStored.hostWall ? geo.byId[selectedStored.hostWall] : null

  const idealView = useMemo(() => {
    const b = geo.bounds
    // حاشیه باید جای برچسب‌های بیرون‌زده را هم داشته باشد
    let reach = 0
    labels.forEach((label) => {
      reach = Math.max(reach, label.reach)
    })
    const pad = Math.max(PADDING, reach + 140)
    const w = Math.max(MIN_VIEW, b.W + pad * 2)
    const h = Math.max(MIN_VIEW, b.D + pad * 2)
    return { x: b.minX - (w - b.W) / 2, y: b.minY - (h - b.D) / 2, w, h }
  }, [geo, labels])
  // در طول کشیدن رأس نقشه کاملاً ثابت می‌ماند تا مختصات صفحه با حرکت موس بازی نکند
  const [frozenView, setFrozenView] = useState(null)
  const view = frozenView || snapView(idealView)

  const toPlan = (event) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const local = point.matrixTransform(svg.getScreenCTM().inverse())
    return { x: local.x, y: local.y }
  }

  // نقطه‌ی تازه با چسبیدن به زاویه‌های ۱۵ درجه و طول گرد (۱۰ میلی‌متر) ساخته می‌شود
  const snapped = (target) => {
    const points = room.points
    const last = points[points.length - 1]
    if (!last || room.closed) return { x: Math.round(target.x), y: Math.round(target.y) }
    const dx = target.x - last.x
    const dy = target.y - last.y
    const step = Math.PI / 12
    let angle = Math.atan2(dy, dx)
    const near = Math.round(angle / step) * step
    if (Math.abs(angle - near) < (6 * Math.PI) / 180) angle = near
    const length = Math.max(300, Math.round(Math.hypot(dx, dy) / 10) * 10)
    return { x: last.x + Math.cos(angle) * length, y: last.y + Math.sin(angle) * length }
  }

  function handleCanvasClick(event) {
    if (event.target.dataset.vertex) return
    if (!drawing) {
      // کلیک روی زمینه‌ی نقشه، انتخاب دیوار را برمی‌دارد
      setSelectedWall(null)
      return
    }
    onChange(appendPoint(room, snapped(toPlan(event))))
  }

  function startDrag(event, index) {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setFrozenView(view) // نقشه در طول کشیدن جابه‌جا نشود
    setDragIndex(index)
  }

  function moveDrag(event) {
    if (dragIndex === null) return
    const point = toPlan(event)
    const others = room.points.filter((_, i) => i !== dragIndex)
    const nearest = others.reduce(
      (best, p) => (!best || Math.hypot(p.x - point.x, p.y - point.y) < Math.hypot(best.x - point.x, best.y - point.y) ? p : best),
      null,
    )
    const close = nearest && Math.hypot(nearest.x - point.x, nearest.y - point.y) <= 60
    const target = close ? nearest : point
    onChange(
      movePoint(room, dragIndex, {
        x: Math.round(target.x / 10) * 10,
        y: Math.round(target.y / 10) * 10,
      }),
    )
  }

  function endDrag() {
    setDragIndex(null)
    setFrozenView(null) // بعد از رها کردن، نقشه دوباره با ابعاد تازه جا می‌گیرد
  }

  const startDrawing = () => {
    setDrawing(true)
    setMessage('روی نقشه کلیک کن تا دیوار بعدی اضافه شود؛ با «پایان ترسیم» تمام می‌شود.')
    if (room.closed) onChange(openRoom(room))
  }

  return (
    <div className="card room-editor">
      <div className="actions">
        <b>اتاق و دیوارها</b>
        <span className="hint">
          {geo.closed ? 'اتاق بسته' : 'زنجیره‌ی باز'} · {num(geo.walls.length)} دیوار · مساحت {num(Math.round(geo.area / 1e6))}{' '}
          متر مربع · {num(Math.round(geo.bounds.W))}×{num(Math.round(geo.bounds.D))} mm
        </span>
      </div>

      <div className="actions tabs">
        <button type="button" className={drawing ? 'primary' : ''} onClick={startDrawing}>
          <Icon name="plan" size={15} />
          افزودن گوشه روی نقشه
        </button>
        <button type="button" onClick={() => setDrawing(false)} disabled={!drawing}>
          پایان ترسیم
        </button>
        {geo.closed ? (
          <button type="button" onClick={() => onChange(openRoom(room))}>
            باز کردن اتاق
          </button>
        ) : (
          <button type="button" onClick={() => onChange(closeRoom(room))} disabled={room.points.length < 3}>
            بستن اتاق
          </button>
        )}
        <button type="button" onClick={() => onChange(flipRoomSide(room))} title="برای اتاق باز که سمت داخلش اشتباه افتاده">
          برگرداندن سمت داخل
        </button>
      </div>
      {message && <p className="hint">{message}</p>}

      <div className={`room-canvas${selectedFrame ? ' has-panel' : ''}`}>
        {selectedFrame && (
          <div className="room-wall-panel" onClick={(event) => event.stopPropagation()}>
            <div className="room-wall-panel-head">
              <strong>{selectedFrame.label}</strong>
              <button type="button" className="room-wall-panel-close" onClick={() => setSelectedWall(null)} aria-label="بستن">
                ✕
              </button>
            </div>
            {selectedStored && selectedStored.hostWall ? (
              <>
                <label>
                  طول دیوار (mm)
                  <NumberField
                    min="300"
                    step="10"
                    value={selectedStored.segmentLength}
                    onChange={(next) => onChange(setIndependentWall(room, selectedFrame.id, { length: next }))}
                  />
                </label>
                <label>
                  فاصله از کنج (mm)
                  <NumberField
                    min="0"
                    step="10"
                    value={selectedStored.startGap}
                    onChange={(next) => onChange(setIndependentWall(room, selectedFrame.id, { startGap: next }))}
                  />
                </label>
                <p className="hint">
                  فاصله از گوشه‌ی شروع ضلع میزبان ({hostFrame ? hostFrame.label : selectedStored.hostWall}) تا شروع این دیوار.
                </p>
              </>
            ) : (
              <>
                <label>
                  طول دیوار (mm)
                  <NumberField
                    min="300"
                    step="10"
                    value={selectedFrame.length}
                    onChange={(next) => onChange(setWallLength(room, selectedFrame.id, next))}
                  />
                </label>
                <button type="button" onClick={() => onChange(addIndependentWall(room, selectedFrame.id, { length: selectedFrame.length }))}>
                  ساخت دیوار مستقل روی این ضلع
                </button>
                <p className="hint">دیوار مستقل طول و فاصله‌ی خودش را دارد و گوشه‌های اتاق را جابه‌جا نمی‌کند.</p>
              </>
            )}
          </div>
        )}

        <svg
          ref={svgRef}
        className={`room-svg${drawing ? ' is-drawing' : ''}`}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        role="img"
        aria-label="نقشه‌ی اتاق"
        onClick={handleCanvasClick}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
      >
        <defs>
          <pattern id="room-grid-small" width="500" height="500" patternUnits="userSpaceOnUse">
            <path d="M 500 0 L 0 0 0 500" fill="none" stroke="#e2e8f0" strokeWidth="6" />
          </pattern>
          <pattern id="room-grid" width="1000" height="1000" patternUnits="userSpaceOnUse">
            <rect width="1000" height="1000" fill="url(#room-grid-small)" />
            <path d="M 1000 0 L 0 0 0 1000" fill="none" stroke="#cbd5e1" strokeWidth="10" />
          </pattern>
        </defs>
        <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="url(#room-grid)" />

        {geo.closed && geo.points.length >= 3 && (
          <polygon points={geo.points.map((p) => `${p.x},${p.y}`).join(' ')} fill="#eef6ff" stroke="none" />
        )}

        {geo.walls.map((wall) => {
          const mid = { x: (wall.from.x + wall.to.x) / 2, y: (wall.from.y + wall.to.y) / 2 }
          const label = labels.get(wall.id)
          const labelX = label ? label.cx : mid.x
          const labelY = label ? label.cy : mid.y
          const angle = label ? label.angle : readableAngle(wall.angle)
          const text = label ? label.text : wall.label
          const boxW = label ? label.w : LABEL_FONT * 3
          const boxH = label ? label.h : LABEL_FONT * 1.5
          const connectorEnd = label ? Math.max(80, label.reach - boxH / 2 - 60) : 340
          return (
            <g key={wall.id}>
              <line
                x1={wall.from.x}
                y1={wall.from.y}
                x2={wall.to.x}
                y2={wall.to.y}
                stroke={selectedWall === wall.id ? '#ea580c' : wall.independent ? '#7c3aed' : '#1e3a8a'}
                strokeWidth={wall.thickness > 0 ? wall.thickness : 24}
                strokeLinecap="butt"
                opacity={selectedWall === wall.id ? '1' : '0.85'}
                style={{ cursor: drawing ? 'crosshair' : 'pointer' }}
                onClick={(event) => {
                  event.stopPropagation()
                  if (!drawing) setSelectedWall(wall.id)
                }}
              />
              {selectedWall === wall.id && (
                <line
                  x1={wall.from.x}
                  y1={wall.from.y}
                  x2={wall.to.x}
                  y2={wall.to.y}
                  stroke="#ea580c"
                  strokeWidth={Math.max(34, wall.thickness + 34)}
                  strokeLinecap="butt"
                  opacity="0.28"
                  pointerEvents="none"
                />
              )}
              <g transform={`rotate(${angle} ${labelX} ${labelY})`}>
                <rect
                  x={labelX - boxW / 2}
                  y={labelY - boxH / 2}
                  width={boxW}
                  height={boxH}
                  rx={boxH * 0.32}
                  fill="#ffffff"
                  fillOpacity="0.94"
                  stroke="#cbd5e1"
                  strokeWidth="6"
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={LABEL_FONT}
                  fill="#0f172a"
                  fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                >
                  {text}
                </text>
              </g>
              <line
                x1={mid.x + wall.inward.x * 80}
                y1={mid.y + wall.inward.y * 80}
                x2={mid.x - wall.inward.x * connectorEnd}
                y2={mid.y - wall.inward.y * connectorEnd}
                stroke="#0d9488"
                strokeWidth="18"
                strokeDasharray="40 30"
                opacity="0.7"
              />
            </g>
          )
        })}

        {geo.points.map((point, index) => (
          <circle
            key={point.id}
            data-vertex="1"
            cx={point.x}
            cy={point.y}
            r={dragIndex === index ? 110 : 80}
            fill="#ffffff"
            stroke="#1e40af"
            strokeWidth="20"
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => startDrag(e, index)}
          />
        ))}
        </svg>
      </div>

      <div className="room-wall-list">
        {geo.walls.map((wall) => {
          const stored = room.walls.find((w) => w.id === wall.id)
          return (
            <div className={`room-wall-row${selectedWall === wall.id ? ' is-selected' : ''}`} key={wall.id}>
              <input
                type="text"
                value={wall.name || ''}
                placeholder={wall.label}
                aria-label="نام دیوار"
                onChange={(e) => onChange(updateWall(room, wall.id, { name: e.target.value }))}
              />
              <label>
                {wall.independent ? 'طول مستقل' : 'طول'}
                <NumberField
                  min="300"
                  step="10"
                  value={wall.independent ? wall.segmentLength : wall.length}
                  onChange={(next) => onChange(setWallLength(room, wall.id, next))}
                />
              </label>
              {wall.independent && (
                <label>
                  فاصله از کنج
                  <NumberField
                    min="0"
                    step="10"
                    value={wall.startGap}
                    onChange={(next) => onChange(setIndependentWall(room, wall.id, { startGap: next }))}
                  />
                </label>
              )}
              <label>
                زاویه
                <NumberField step="1" min="-360" value={wall.angle} onChange={(next) => onChange(setWallAngle(room, wall.id, next))} />
              </label>
              <label>
                ضخامت
                <NumberField step="10" value={wall.thickness} onChange={(next) => onChange(updateWall(room, wall.id, { thickness: next }))} />
              </label>
              <button type="button" onClick={() => onChange(updateWall(room, wall.id, { reverse: true }))} title="مبدأ شمارش از سر دیگر دیوار">
                ⇄
              </button>
              <button type="button" onClick={() => onChange(insertPointOnWall(room, wall.id, 0.5))} title="شکستن دیوار از وسط">
                <Icon name="measure" size={14} />
              </button>
              <button
                type="button"
                onClick={() => onChange(removePoint(room, stored ? stored.to : 0))}
                title="حذف این ضلع و گوشه‌ی انتهایش"
              >
                ✕
              </button>
            </div>
          )
        })}
      </div>
      <p className="hint">
        طول هر دیوار نقطه‌ی انتهایش را جابه‌جا می‌کند و زاویه، دیوار را حول وسطش می‌چرخاند؛ دیوارهای همسایه خودشان را با
        نقطه‌های مشترک تطبیق می‌دهند. ضخامت پیش‌فرض {num(DEFAULT_WALL_THICKNESS)} میلی‌متر است و فقط در نقشه و سه‌بعدی
        دیده می‌شود (روی ابعاد قطعات اثر ندارد).
      </p>
    </div>
  )
}
