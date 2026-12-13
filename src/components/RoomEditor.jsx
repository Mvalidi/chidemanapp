import { useEffect, useMemo, useRef, useState } from 'react'
import {
  roomGeometry,
  movePoint,
  moveWallParallel,
  removePoint,
  insertPointOnWall,
  addFreeWall,
  setWallLength,
  setWallAngle,
  updateWall,
  addIndependentWall,
  setIndependentWall,
  flipRoomSide,
  DEFAULT_WALL_THICKNESS,
  projectPointToWall,
  connectedWalls,
  resizeAttachedWall,
  addColumn,
  updateColumn,
  removeColumn,
  pointFromWall,
} from '../lib/room.js'
import { num } from '../lib/format.js'
import { LABEL_FONT, readableAngle, layoutWallLabels } from '../lib/roomLabels.js'
import { zoomAt, zoomBy, panBy, isFitted, zoomLevel, viewBoxOf, ZOOM_STEP } from '../lib/zoom.js'
import Icon from './Icon.jsx'
import MapControls from './MapControls.jsx'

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

// نقطه‌ی موس/لمس در مختصات viewBox فعلی نقشه (برای زوم روی نقطه‌ی زیر نشانگر)
function viewPoint(svg, event) {
  if (!svg) return null
  const matrix = svg.getScreenCTM()
  if (!matrix) return null
  const point = svg.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY
  return point.matrixTransform(matrix.inverse())
}

export default function RoomEditor({ room, onChange }) {
  const geo = useMemo(() => roomGeometry(room), [room])
  const svgRef = useRef(null)
  const wallDragRef = useRef(null)
  const [drawing, setDrawing] = useState(false)
  const [drawStart, setDrawStart] = useState(null)
  const [dragIndex, setDragIndex] = useState(null)
  const [drawPointer, setDrawPointer] = useState(null)
  const [selectedWall, setSelectedWall] = useState(() => geo.walls[0]?.id || null)
  const [pendingResize, setPendingResize] = useState(null)
  const [message, setMessage] = useState('')
  const [selectedColumn, setSelectedColumn] = useState(null)

  const labels = useMemo(() => layoutWallLabels(geo), [geo])

  // باکس دیوار همیشه دیوار فعال را نشان می‌دهد؛ اگر انتخاب قبلی حذف شده باشد، اولین دیوار فعال می‌شود.
  const activeWallId = geo.walls.some((wall) => wall.id === selectedWall) ? selectedWall : geo.walls[0]?.id || null
  // دیوار انتخاب‌شده: هم فریم هندسی و هم رکورد ذخیره‌شده (برای دیوار مستقل)
  const selectedFrame = activeWallId ? geo.walls.find((wall) => wall.id === activeWallId) || null : null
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
  const fitView = snapView(idealView)
  // زوم/پیمایش دستی کاربر؛ null یعنی همان کادر خودکار (جا دادن کامل اتاق)
  const [userView, setUserView] = useState(null)
  const [panMode, setPanMode] = useState(false)
  const baseRef = useRef(fitView)
  const panRef = useRef(null)
  const panMovedRef = useRef(false)
  const view = frozenView || userView || fitView

  // چرخ ماوس روی نقشه = بزرگ‌نمایی/کوچک‌نمایی حول همان نقطه (listener غیر passive تا اسکرول صفحه نشود)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return undefined
    const handleWheel = (event) => {
      const point = viewPoint(svg, event)
      if (!point) return
      event.preventDefault()
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP
      setUserView((current) => zoomAt(current || baseRef.current, baseRef.current, factor, point))
    }
    svg.addEventListener('wheel', handleWheel, { passive: false })
    return () => svg.removeEventListener('wheel', handleWheel)
  }, [])

  useEffect(() => {
    baseRef.current = fitView
  })


  const toPlan = (event) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const point = svg.createSVGPoint()
    point.x = event.clientX
    point.y = event.clientY
    const local = point.matrixTransform(svg.getScreenCTM().inverse())
    return { x: local.x, y: local.y }
  }

  const pointOnVertex = (target) => {
    let best = null
    geo.points.forEach((point, pointIndex) => {
      const distance = Math.hypot(target.x - point.x, target.y - point.y)
      if (distance <= 130 && (!best || distance < best.distance)) best = { x: point.x, y: point.y, pointIndex, distance }
    })
    return best
  }

  const pointOnWall = (target) => {
    let best = null
    geo.walls.forEach((wall) => {
      const projected = projectPointToWall(wall, target)
      if (!projected) return
      const distance = Math.hypot(target.x - projected.x, target.y - projected.y)
      if (distance <= Math.max(90, wall.thickness * 1.5) && (!best || distance < best.distance)) best = { ...projected, distance }
    })
    return best
  }

  const previewPoint = (raw) => {
    const vertex = pointOnVertex(raw)
    if (vertex) return vertex
    const wallPoint = pointOnWall(raw)
    if (wallPoint) return wallPoint
    return drawStart ? snappedFrom(drawStart, raw) : { x: Math.round(raw.x / 10) * 10, y: Math.round(raw.y / 10) * 10 }
  }

  const snapHint = (point) => (point && point.pointIndex !== undefined ? 'نقطه‌ی مشترک' : '')

  function handleCanvasMove(event) {
    if (!drawing) return
    const raw = toPlan(event)
    setDrawPointer(previewPoint(raw))
  }

  function handleDrawingPoint(target) {
    if (!drawStart) {
      setDrawStart(target)
      setDrawPointer(target)
      setMessage('نقطه‌ی اول ثبت شد؛ برای پایان این دیوار روی نقطه‌ی دوم کلیک کن.')
      return
    }
    if (Math.hypot(target.x - drawStart.x, target.y - drawStart.y) < 20) {
      setMessage('نقطه‌ی پایان نمی‌تواند همان نقطه‌ی شروع باشد.')
      return
    }
    onChange(addFreeWall(room, drawStart, target))
    setDrawStart(null)
    setDrawPointer(target)
    setMessage('دیوار ثبت شد؛ کلیک بعدی نقطه‌ی اول دیوار جدید است.')
  }

  function handleCanvasClick(event) {
    // درگ پیمایش، کلیک حساب نمی‌شود (وگرنه ناخواسته نقطه می‌گذارد)
    if (panMovedRef.current) {
      panMovedRef.current = false
      return
    }
    if (event.target.dataset.vertex) return
    const raw = toPlan(event)
    if (!drawing) return
    handleDrawingPoint(previewPoint(raw))
  }

  function snappedFrom(start, target) {
    const dx = target.x - start.x
    const dy = target.y - start.y
    const distance = Math.hypot(dx, dy)
    const axisThreshold = Math.max(90, distance * 0.12)
    let x = target.x
    let y = target.y
    if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dy) <= axisThreshold) y = start.y
    else if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) <= axisThreshold) x = start.x
    return { x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10 }
  }

  function startDrag(event, index) {
    // در حالت پیمایش، درگ روی گوشه‌ها نقشه را جابه‌جا می‌کند نه رأس را
    if (panMode) return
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
    wallDragRef.current = null
    setDrawPointer(null)
    setFrozenView(null) // بعد از رها کردن، نقشه دوباره با ابعاد تازه جا می‌گیرد
  }

  function changeWallLength(wallId, next) {
    const links = connectedWalls(room, wallId)
    if (links.length >= 2) {
      setPendingResize({ wallId, length: next, links: links.slice(0, 2) })
      return
    }
    onChange(setWallLength(room, wallId, next))
  }

  function applyPendingResize(movingWallId) {
    if (!pendingResize) return
    onChange(resizeAttachedWall(room, pendingResize.wallId, pendingResize.length, movingWallId))
    setPendingResize(null)
  }

  function startWallDrag(event, wall) {
    if (panMode || drawing || wall.independent) return
    event.stopPropagation()
    const start = toPlan(event)
    wallDragRef.current = { wallId: wall.id, lastPointer: start, currentRoom: room }
    setSelectedWall(wall.id)
    setFrozenView(view)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveWallDrag(event) {
    const drag = wallDragRef.current
    if (!drag) return
    const current = toPlan(event)
    const next = moveWallParallel(drag.currentRoom, drag.wallId, {
      dx: current.x - drag.lastPointer.x,
      dy: current.y - drag.lastPointer.y,
    })
    drag.lastPointer = current
    drag.currentRoom = next
    onChange(next)
  }

  const startDrawing = () => {
    setDrawing(true)
    setDrawStart(null)
    setDrawPointer(null)
    setMessage('کلیک اول مبدأ و کلیک دوم پایان هر دیوار است؛ سپس جفت کلیک بعدی دیوار بعدی را می‌سازد.')
  }

  // ---------- زوم و پیمایش نقشه ----------
  const zoomIn = () => setUserView((current) => zoomBy(current || baseRef.current, baseRef.current, 1))
  const zoomOut = () => setUserView((current) => zoomBy(current || baseRef.current, baseRef.current, -1))
  const resetView = () => setUserView(null)

  function panStart(event) {
    if (!panMode) {
      // فلگ کهنه‌ی درگ (اگر کلیک قبلی بیرون نقشه رها شده باشد) پاک می‌شود
      panMovedRef.current = false
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const point = viewPoint(svgRef.current, event)
    if (!point) return
    if (event.cancelable) event.preventDefault()
    if (event.currentTarget.setPointerCapture) event.currentTarget.setPointerCapture(event.pointerId)
    panRef.current = { point, box: view }
    panMovedRef.current = false
  }

  function panMove(event) {
    const pan = panRef.current
    if (!pan) return
    const point = viewPoint(svgRef.current, event)
    if (!point) return
    const dx = pan.point.x - point.x
    const dy = pan.point.y - point.y
    if (Math.abs(dx) + Math.abs(dy) > 0) panMovedRef.current = true
    setUserView(panBy(pan.box, baseRef.current, dx, dy))
  }

  function panEnd(event) {
    if (!panRef.current) return
    panRef.current = null
    const target = event && event.currentTarget
    if (target && target.hasPointerCapture && target.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId)
    }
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
        <button type="button" className="primary" onClick={() => {
          const wall = selectedFrame || geo.walls[0]
          if (wall) {
            const next = addColumn(room, wall.id, { offset: Math.max(0, (wall.length - 300) / 2), width: 300, depth: 200, elevation: 0, height: 2700 })
            const column = next.columns[next.columns.length - 1]
            setSelectedColumn(column.id)
            onChange(next)
          }
        }}>
          ستون جدید
        </button>
        <button type="button" className={drawing ? 'primary' : ''} onClick={startDrawing}>
          <Icon name="plan" size={15} />
          ترسیم آزاد دیوار
        </button>
        <button type="button" onClick={() => { setDrawing(false); setDrawStart(null); setDrawPointer(null) }} disabled={!drawing}>
          پایان ترسیم
        </button>
        <button type="button" onClick={() => onChange(flipRoomSide(room))} title="برای اتاق باز که سمت داخلش اشتباه افتاده">
          برگرداندن سمت داخل
        </button>
      </div>
      {message && <p className="hint">{message}</p>}
      {pendingResize && (
        <div className="room-resize-choice" role="dialog" aria-label="انتخاب دیوار متصل برای تغییر طول">
          <strong>برای تغییر طول «{geo.byId[pendingResize.wallId]?.label || 'دیوار'}» کدام دیوار جابه‌جا شود؟</strong>
          <div className="actions">
            {pendingResize.links.map((link) => (
              <button key={link.wallId} type="button" className="primary" onClick={() => applyPendingResize(link.wallId)}>
                جابه‌جایی «{link.label}»
              </button>
            ))}
            <button type="button" onClick={() => setPendingResize(null)}>انصراف</button>
          </div>
        </div>
      )}
      <div className={`room-canvas${selectedFrame || selectedColumn ? ' has-panel' : ''}`}>
        <div className="room-settings-column">
        {selectedFrame && (
          <div className="room-wall-panel" onClick={(event) => event.stopPropagation()}>
            <div className="room-wall-panel-head">
              <strong>{selectedFrame.label}</strong>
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
                    onChange={(next) => changeWallLength(selectedFrame.id, next)}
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
        {selectedColumn && (room.columns || []).some((column) => column.id === selectedColumn) && (() => {
          const column = room.columns.find((item) => item.id === selectedColumn)
          const frame = geo.byId[column.wall]
          return (
            <div className="room-column-panel" onClick={(event) => event.stopPropagation()}>
              <strong>تنظیمات ستون</strong>
              <label>دیوار<select value={column.wall} onChange={(event) => onChange(updateColumn(room, column.id, { wall: event.target.value }))}>{geo.walls.map((wall) => <option key={wall.id} value={wall.id}>{wall.label}</option>)}</select></label>
              <label>موقعیت از ابتدای دیوار (mm)<NumberField min="0" value={column.offset} onChange={(value) => onChange(updateColumn(room, column.id, { offset: value }))} /></label>
              <label>عرض (mm)<NumberField min="1" value={column.width} onChange={(value) => onChange(updateColumn(room, column.id, { width: value }))} /></label>
              <label>عمق (mm)<NumberField min="1" value={column.depth} onChange={(value) => onChange(updateColumn(room, column.id, { depth: value }))} /></label>
              <label>ارتفاع شروع از کف (mm)<NumberField min="0" value={column.elevation} onChange={(value) => onChange(updateColumn(room, column.id, { elevation: value }))} /></label>
              <label>ارتفاع ستون (mm)<NumberField min="1" value={column.height} onChange={(value) => onChange(updateColumn(room, column.id, { height: value }))} /></label>
              <button type="button" onClick={() => { onChange(removeColumn(room, column.id)); setSelectedColumn(null) }}>حذف ستون</button>
              <p className="hint">ستون در نمای دوبعدی مانع چیدمان نیست؛ فقط قطعاتی را که از نظر عرض، عمق و ارتفاع با آن تداخل دارند برش می‌دهد.</p>
              {!frame && <p className="hint">دیوار ستون پیدا نشد.</p>}
            </div>
          )
        })()}
        </div>

        <div className={`room-map${panMode ? ' is-panning' : ''}`}>
          <MapControls
            label="نقشه‌ی اتاق"
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onTogglePan={() => setPanMode((on) => !on)}
            onReset={resetView}
            panning={panMode}
            level={zoomLevel(view, fitView)}
            fitted={isFitted(userView, fitView)}
          />
          <svg
            ref={svgRef}
            className={`room-svg${drawing ? ' is-drawing' : ''}`}
            viewBox={viewBoxOf(view)}
            role="img"
            aria-label="نقشه‌ی اتاق"
            onClick={handleCanvasClick}
            onPointerDown={panStart}
            onPointerMove={(event) => {
              handleCanvasMove(event)
              moveDrag(event)
              moveWallDrag(event)
              panMove(event)
            }}
            onPointerUp={(event) => {
              panEnd(event)
              endDrag()
            }}
            onPointerLeave={(event) => {
              panEnd(event)
              endDrag()
            }}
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

        {(room.columns || []).map((column) => {
          const frame = geo.byId[column.wall]
          if (!frame) return null
          const points = [pointFromWall(frame, column.offset, 0), pointFromWall(frame, column.offset + column.width, 0), pointFromWall(frame, column.offset + column.width, column.depth), pointFromWall(frame, column.offset, column.depth)]
          const center = points.reduce((sum, point) => ({ x: sum.x + point.x / points.length, y: sum.y + point.y / points.length }), { x: 0, y: 0 })
          return (
            <g key={column.id}>
              <polygon
                points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                fill="#dbeafe"
                fillOpacity="0.18"
                stroke={selectedColumn === column.id ? '#1d4ed8' : '#2563eb'}
                strokeWidth="18"
                strokeDasharray="48 28"
                style={{ cursor: 'pointer' }}
                onClick={(event) => { event.stopPropagation(); setSelectedColumn(column.id) }}
              />
              <text
                x={center.x}
                y={center.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="72"
                fontWeight="700"
                fill="#1d4ed8"
                stroke="#eff6ff"
                strokeWidth="10"
                paintOrder="stroke"
                pointerEvents="none"
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                ستون
              </text>
            </g>
          )
        })}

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
                stroke={activeWallId === wall.id ? '#ea580c' : wall.independent ? '#7c3aed' : '#1e3a8a'}
                strokeWidth={wall.thickness > 0 ? wall.thickness : 24}
                strokeLinecap="butt"
                opacity={activeWallId === wall.id ? '1' : '0.85'}
                style={{ cursor: drawing ? 'crosshair' : wall.independent ? 'pointer' : 'grab' }}
                onPointerDown={(event) => startWallDrag(event, wall)}
                onClick={(event) => {
                  if (!drawing) {
                    event.stopPropagation()
                    setSelectedWall(wall.id)
                  }
                }}
              />
              {activeWallId === wall.id && (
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

        {drawing && drawPointer && (
          <g pointerEvents="none" className="draw-preview">
            {drawStart && (
              <>
                <line
                  x1={drawStart.x}
                  y1={drawStart.y}
                  x2={drawPointer.x}
                  y2={drawPointer.y}
                  stroke="#f97316"
                  strokeWidth="22"
                  strokeDasharray="48 28"
                />
                <circle cx={drawStart.x} cy={drawStart.y} r="48" fill="#fff7ed" stroke="#ea580c" strokeWidth="18" />
                <text
                  x={(drawStart.x + drawPointer.x) / 2}
                  y={(drawStart.y + drawPointer.y) / 2 - 55}
                  textAnchor="middle"
                  fontSize={70}
                  fill="#c2410c"
                  fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                >
                  {`طول ${Math.round(Math.hypot(drawPointer.x - drawStart.x, drawPointer.y - drawStart.y))} · زاویه ${Math.round((Math.atan2(drawPointer.y - drawStart.y, drawPointer.x - drawStart.x) * 180) / Math.PI)}°`}
                </text>
              </>
            )}
            <circle cx={drawPointer.x} cy={drawPointer.y} r="52" fill={snapHint(drawPointer) ? '#14b8a6' : '#f97316'} fillOpacity="0.28" stroke={snapHint(drawPointer) ? '#0f766e' : '#ea580c'} strokeWidth="18" />
            {snapHint(drawPointer) && (
              <text x={drawPointer.x} y={drawPointer.y - 90} textAnchor="middle" fontSize="62" fill="#0f766e" fontFamily="Vazirmatn Variable, Tahoma, sans-serif">{snapHint(drawPointer)}</text>
            )}
            <line x1={drawPointer.x - 80} y1={drawPointer.y} x2={drawPointer.x + 80} y2={drawPointer.y} stroke="#ea580c" strokeWidth="10" />
            <line x1={drawPointer.x} y1={drawPointer.y - 80} x2={drawPointer.x} y2={drawPointer.y + 80} stroke="#ea580c" strokeWidth="10" />
          </g>
        )}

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
            onPointerDown={(event) => {
              if (drawing) {
                event.stopPropagation()
                handleDrawingPoint(previewPoint(toPlan(event)))
                return
              }
              startDrag(event, index)
            }}
          />
        ))}
        </svg>
        </div>
      </div>

      <div className="room-wall-list">
        {geo.walls.map((wall) => {
          const stored = room.walls.find((w) => w.id === wall.id)
          return (
            <div className={`room-wall-row${activeWallId === wall.id ? ' is-selected' : ''}`} key={wall.id}>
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
                  onChange={(next) => changeWallLength(wall.id, next)}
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
      <p className="hint">
        بزرگ‌نمایی و پیمایش: چرخ ماوس روی نقشه یا دکمه‌های گوشه‌ی بالا-راست؛ در حالت پیمایش (آیکون دست) نقشه را با درگ
        جابه‌جا کنید و با دکمه‌ی بازنشانی به نمای کامل برگردید.
      </p>
    </div>
  )
}
