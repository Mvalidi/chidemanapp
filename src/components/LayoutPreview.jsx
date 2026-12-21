import { useEffect, useMemo, useRef, useState } from 'react'
import { leftEdge, isFromRight, plinthLift, offsetForLeft, actualBottom, validatePlacement, boxInsertShapes, boxPanels, hasFridgeFrame, isExtraPanel, isCoffeeBar } from '../lib/layout.js'
import { isCabinetModule, cabinetPieces, blindInfo, BLIND_SIDES, coffeeInsertShapes } from '../lib/cabinet.js'
import { curveInfo, cornerInfo, cornerPiece } from '../lib/curve.js'
import { MARKER_STYLE, markerHex } from '../lib/hardware.js'
import { num } from '../lib/format.js'
import { DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE } from '../lib/storage.js'
import { fridgeFrameGeometry, FRIDGE_FRAME_TITLE } from '../lib/fridgeFrame.js'
import { isApplianceModule } from '../lib/modules.js'
import { zoomAt, zoomBy, panBy, isFitted, zoomLevel, viewBoxOf, ZOOM_STEP } from '../lib/zoom.js'
import { snapEdgeToBounds, yellowSpansAt, verticalSnapLevels, YELLOW_RELEASE_PX } from '../lib/snap.js'
import HardwareLegend from './HardwareLegend.jsx'
import MapControls from './MapControls.jsx'
import { hasCustomGeometry, frontProjection } from '../lib/sketchupBridge.js'

const SHELF_COLOR = '#94a3b8'
const FRONT_COLOR = '#e2e8f0'
// حداقل عرض ماژول هنگام کشیدن دسته (mm) و شبکه‌ی چسبیدن
const MIN_DRAG_WIDTH = 100
const SNAP_GRID = 10
// آستانه‌ی چسبیدن بر حسب پیکسل صفحه (mm با مقیاس نقشه تبدیل می‌شود)
const SNAP_PX = 8
// باند مغناطیسی تراز ارتفاع و مقاومت خروج از آن (پیکسل صفحه)
const VERTICAL_SNAP_PX = 12
const HEIGHT_RELEASE_PX = 7
// جابه‌جایی کمتر از این مقدار (پیکسل) «کلیک» حساب می‌شود، نه درگ
const CLICK_PX = 3

// قطعات جعبه‌ی کشو (بغل، کف و پشت) داخل جعبه پنهان‌اند و در نمای روبه‌رو فقط جلوی کشو
// دیده می‌شود؛ پس در نقشه‌ی دوبعدی رسم نمی‌شوند.
const DRAWER_BOX_KINDS = ['drawerSideLeft', 'drawerSideRight', 'drawerBottom', 'drawerBack']

// طبقات، قفسه‌ها، درب‌ها و کشوهای داخلی کابینت به‌صورت خطی روی نمای دیوار
// x و y مختصات واقعی روی دیوار هستند (همان مبنای ماژول‌ها)
function interiorShapes(p, left, bodyThickness, plinth, gaps, handleProfile) {
  // plinth در اینجا مقدار خام پاخور است؛ بالا بردن فقط برای کابینت زمینی اعمال می‌شود
  if (!isCabinetModule(p.moduleId)) return []
  return cabinetPieces(p, bodyThickness, gaps, handleProfile).pieces.filter((pc) => !DRAWER_BOX_KINDS.includes(pc.kind)).map((pc) => ({
    kind: pc.kind,
    x: left + pc.u[0],
    y: p.elevation + plinthLift(p.moduleId, plinth) + pc.v[0],
    w: pc.u[1] - pc.u[0],
    h: pc.v[1] - pc.v[0],
  }))
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

// چسبیدن یک «بازه» (شروع + طول) به نزدیک‌ترین هدف: شروع یا پایان بازه روی هدف می‌نشیند.
// targets: لبه‌های همسایه‌ها و انتهای دیوار. اگر هدفی در آستانه نبود، شبکه‌ی ۱۰ میلی‌متری.
function snapEdge(start, size, targets, threshold, grid) {
  let best = null
  const consider = (candidate) => {
    const distance = Math.abs(candidate - start)
    if (distance <= threshold && (!best || distance < best.distance)) best = { value: candidate, distance }
  }
  targets.forEach((t) => {
    consider(t)
    consider(t - size)
  })
  // چسبیدن به لبه‌ی همسایه/انتهای دیوار مقدم است؛ شبکه فقط وقتی هدفی نزدیک نبود
  return best ? best.value : Math.round(start / grid) * grid
}

// چسبیدن یک نقطه (لبه‌ی متحرک دسته‌ی تغییر عرض)
function snapPoint(value, targets, threshold, grid) {
  let best = null
  targets.forEach((t) => {
    const distance = Math.abs(t - value)
    if (distance <= threshold && (!best || distance < best.distance)) best = { value: t, distance }
  })
  return best ? best.value : Math.round(value / grid) * grid
}

// نقطه‌ی موس/لمس در مختصات دیوار: x از لبه‌ی چپ دیوار و y از کف اتاق (mm)
function toWallPoint(svg, group, event) {
  if (!svg || !group) return null
  const matrix = group.getScreenCTM()
  if (!matrix) return null
  const point = svg.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY
  const local = point.matrixTransform(matrix.inverse())
  return { x: local.x, y: local.y }
}

// نقطه‌ی موس/لمس در مختصات viewBox فعلی نقشه (برای زوم روی همان نقطه‌ی زیر نشانگر)
function viewPoint(svg, event) {
  if (!svg) return null
  const matrix = svg.getScreenCTM()
  if (!matrix) return null
  const point = svg.createSVGPoint()
  point.x = event.clientX
  point.y = event.clientY
  return point.matrixTransform(matrix.inverse())
}

// میلی‌متر بر پیکسل صفحه (برای آستانه‌ی چسبیدن و تشخیص کلیک)
function mmPerPxOf(group) {
  const matrix = group && group.getScreenCTM()
  if (!matrix) return 1
  const scale = Math.hypot(matrix.a, matrix.b)
  return scale > 0 ? 1 / scale : 1
}

// حداقل ارتفاع یک ماژول هنگام کشیدن لبه‌ی ارتفاعی (mm)
const MIN_MODULE_HEIGHT = 100

// محاسبه‌ی حالت درگ بعدی از روی موقعیت فعلی اشاره‌گر
function nextDragState(current, point, ctx, event) {
  const { wall, wallLength, roomHeight, plinth, crown, placements } = ctx
  const mmPerPx = mmPerPxOf(ctx.group)
  const threshold = event.altKey ? 0 : Math.max(2, SNAP_PX * mmPerPx)
  const grid = event.altKey ? 1 : SNAP_GRID
  const dx = point.x - current.start.x
  const dy = point.y - current.start.y
  const moved = current.moved || Math.hypot(dx, dy) > CLICK_PX * mmPerPx
  const lift = plinthLift(current.moduleId, plinth)
  const origin = current.origin
  const { width: originWidth, height: originHeight } = origin
  // سقف مؤثر: کابینت هوایی باید جای تاج را هم نگه دارد
  const ceiling = roomHeight - (current.moduleId === 'wall-cabinet' ? crown || 0 : 0)

  // لبه‌های همسایه‌ها روی همین دیوار (دو سر دیوار هم هدف‌اند)
  const horizontal = [0, wallLength]
  const vertical = [lift, roomHeight - originHeight - (current.moduleId === 'wall-cabinet' ? crown || 0 : 0)]
  placements.forEach((p) => {
    if (p.id === current.id) return
    const left = leftEdge(p, wallLength)
    horizontal.push(left, left + p.width)
    const bottom = actualBottom(p, { plinth })
    vertical.push(bottom, bottom + p.height)
  })

  let left = origin.left
  let elevation = origin.elevation
  let width = originWidth
  let height = originHeight
  // ترازی که در لحظه روی آن قفل شده‌ایم (برای خط راهنمای خط‌چین)
  let snapY = null

  // محدوده‌های زردِ هم‌ارتفاع با این ماژول و حس «مقاومت» مرزهایشان:
  // چسبیدن دقیقاً مماس، و آزاد شدن بعد از ادامه‌ی درگ بیشتر از YELLOW_RELEASE_PX پیکسل.
  const yellow = yellowSpansAt(ctx.adjacentSpans, origin.bottom, origin.bottom + originHeight)
  const yellowRelease = event.altKey ? 0 : Math.max(6, YELLOW_RELEASE_PX * mmPerPx)
  const bangRight = yellow.map((span) => span.x)
  const bangLeft = yellow.map((span) => span.x + span.width)

  if (current.mode === 'move') {
    left = snapEdge(origin.left + dx, originWidth, horizontal, threshold, grid)
    left = Math.round(left)
    // لبه‌ی جلوی حرکت به مرز زرد می‌چسبد؛ ادامه‌ی درگ آن را آزاد می‌کند
    if (left > origin.left) {
      const right = snapEdgeToBounds(left + originWidth, origin.left + originWidth, bangRight, 'right', { threshold, release: yellowRelease })
      left = Math.round(right - originWidth)
    } else if (left < origin.left) {
      left = Math.round(snapEdgeToBounds(left, origin.left, bangLeft, 'left', { threshold, release: yellowRelease }))
    }
    const bottomRaw = snapEdge(origin.bottom + dy, originHeight, vertical, threshold, grid)
    const bottom = clamp(bottomRaw, lift, Math.max(lift, ceiling - originHeight))
    elevation = Math.round(bottom - lift)
  } else if (current.mode === 'left') {
    const right = origin.left + originWidth
    let next = snapPoint(point.x, horizontal, threshold, grid)
    next = snapEdgeToBounds(next, origin.left, bangLeft, 'left', { threshold, release: yellowRelease })
    next = Math.min(next, right - MIN_DRAG_WIDTH)
    left = Math.round(next)
    width = Math.round(right - left)
  } else if (current.mode === 'top' || current.mode === 'bottom') {
    // ترازهای هم‌ترازی: لبه‌ی بالا/پایین همه‌ی ماژول‌های همین دیوار
    // (همسایه‌ی کناری فقط مماس است و افقی هم‌پوشانی ندارد، پس شرط هم‌پوشانی این‌جا غلط بود)
    const neighbours = []
    placements.forEach((p) => {
      if (p.id === current.id) return
      const bottom = actualBottom(p, { plinth })
      neighbours.push({ bottom, top: bottom + p.height })
    })
    const levels = verticalSnapLevels(neighbours, { floor: lift, ceiling })
    // باند مغناطیسی ارتفاع: تا ~۵۰mm اطراف تراز می‌چسبد و مقاومت خروج ~۳۰mm است
    const verticalThreshold = event.altKey ? 0 : Math.max(3, VERTICAL_SNAP_PX * mmPerPx)
    const verticalRelease = event.altKey ? 0 : Math.max(4, HEIGHT_RELEASE_PX * mmPerPx)
    const vGrid = event.altKey ? 1 : SNAP_GRID
    if (current.mode === 'top') {
      // لبه‌ی بالا: کف ثابت می‌ماند و ارتفاع تغییر می‌کند
      const top0 = origin.bottom + originHeight
      const rawTop = top0 + dy
      // لبه رو به بالا = 'right'، رو به پایین = 'left' (تا در هر دو جهت به تراز همسایه بچسبد)
      const side = rawTop >= top0 ? 'right' : 'left'
      const snapped = snapEdgeToBounds(rawTop, top0, levels.tops, side, {
        threshold: verticalThreshold,
        release: verticalRelease,
      })
      const nextTop = clamp(Math.round(snapped / vGrid) * vGrid, origin.bottom + MIN_MODULE_HEIGHT, Math.max(origin.bottom + MIN_MODULE_HEIGHT, ceiling))
      height = Math.max(MIN_MODULE_HEIGHT, Math.round(nextTop - origin.bottom))
      elevation = origin.elevation
      if (levels.tops.some((b) => Math.abs(b - nextTop) <= 1)) snapY = Math.round(nextTop)
    } else {
      // لبه‌ی پایین: تراز پایین و ارتفاع هم‌زمان تغییر می‌کنند (کابینت هوایی که روی زمین نیست)
      const top0 = origin.bottom + originHeight
      const rawBottom = origin.bottom + dy
      const side = rawBottom <= origin.bottom ? 'left' : 'right'
      const snapped = snapEdgeToBounds(rawBottom, origin.bottom, levels.bottoms, side, {
        threshold: verticalThreshold,
        release: verticalRelease,
      })
      const nextBottom = clamp(Math.round(snapped / vGrid) * vGrid, lift, Math.max(lift, top0 - MIN_MODULE_HEIGHT))
      elevation = Math.round(nextBottom - lift)
      height = Math.max(MIN_MODULE_HEIGHT, Math.round(top0 - nextBottom))
      if (levels.bottoms.some((b) => Math.abs(b - nextBottom) <= 1)) snapY = Math.round(nextBottom)
    }
  } else {
    let next = Math.max(snapPoint(point.x, horizontal, threshold, grid), origin.left + MIN_DRAG_WIDTH)
    next = snapEdgeToBounds(next, origin.left + originWidth, bangRight, 'right', { threshold, release: yellowRelease })
    width = Math.max(MIN_DRAG_WIDTH, Math.round(next - origin.left))
    left = origin.left
  }

  const offset = offsetForLeft(left, wall, wallLength, width)
  const candidate = { ...current.placement, offset, elevation, width, height }
  const reason = validatePlacement(
    candidate,
    { walls: { [wall]: wallLength }, roomHeight, plinth, crown, placements },
    current.id,
    { blockedSpans: ctx.blockedSpans, adjacentSpans: ctx.adjacentSpans },
  )

  return {
    ...current,
    moved,
    ghost: { left, elevation, width, height, offset },
    patch: { offset, elevation, width, height },
    snapY,
    valid: !reason,
    reason: reason || '',
  }
}


// نمای دوبعدی یک دیوار. مبدأ مختصات در گوشه‌ی پایین-چپ دیوار (کف) است.
// تعامل: کشیدن ماژول = جابه‌جایی روی دیوار، دسته‌های کناری = تغییر عرض،
// دسته‌ی بالا = تغییر ارتفاع (کف ثابت) و دسته‌ی پایین (برای یونیت غیرزمینی) = تراز پایین + ارتفاع،
// کلیدهای جهت‌دار = ۱mm (با Shift ۱۰mm)، Alt+چپ/راست = تغییر عرض، Alt+بالا/پایین = تغییر ارتفاع، Esc = انصراف.
export default function LayoutPreview({
  wall = 'front',
  wallLength,
  roomHeight,
  plinth = 0,
  crown = 0,
  crownBands = [],
  adjacentSpans = [],
  placements = [],
  markers = [],
  blockedSpans = [],
  fillers = [],
  columns = [],
  selectedId,
  onSelect = () => {},
  onPlacementChange = null,
  bodyThickness,
  gaps = DEFAULT_GAPS,
  ties = DEFAULT_TIES,
  handleProfile = DEFAULT_HANDLE_PROFILE,
  frameProfile = DEFAULT_FRAME_PROFILE,
  showDimensions = true,
}) {
  const padding = 60
  // جای نوار اندازه‌گذاری بالای دیوار (فقط وقتی روشن است)
  const dimSpace = showDimensions ? 220 : 0
  const viewWidth = wallLength + padding * 2
  const viewHeight = roomHeight + padding * 2 + dimSpace
  const svgRef = useRef(null)
  const wallGroupRef = useRef(null)
  const dragRef = useRef(null)
  const [drag, setDrag] = useState(null)
  // کادر دید پایه (کل نقشه) و کادر زوم/پیمایش کاربر؛ null یعنی نقشه‌ی کامل
  const baseView = useMemo(() => ({ x: 0, y: 0, w: viewWidth, h: viewHeight }), [viewWidth, viewHeight])
  // نمای دوبعدی جلو از هندسه‌ی دستی اسکچ‌آپ (فقط یونیت‌هایی که هندسه‌ی برگشتی دارند)
  const customProjections = useMemo(() => {
    const map = new Map()
    placements.forEach((p) => {
      if (hasCustomGeometry(p)) map.set(p.id, frontProjection(p.customGeometry.pieces))
    })
    return map
  }, [placements])
  const [view, setView] = useState(null)
  const [panMode, setPanMode] = useState(false)
  const shownView = view || baseView
  const baseRef = useRef(baseView)
  const panRef = useRef(null)

  // آخرین مقادیر لازم برای شنونده‌های window؛ در هر رندر تازه می‌شود تا
  // listener در هر حرکت ماوس دوباره ثبت نشود
  const ctxRef = useRef({})
  useEffect(() => {
    ctxRef.current = { wall, wallLength, roomHeight, plinth, crown, placements, blockedSpans, adjacentSpans, onSelect, onPlacementChange }
    baseRef.current = baseView
  })

  // چرخ ماوس روی نقشه = بزرگ‌نمایی/کوچک‌نمایی همان نقطه‌ی زیر نشانگر (listener غیر passive
  // تا preventDefault کار کند و صفحه اسکرول نشود)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return undefined
    const handleWheel = (event) => {
      const point = viewPoint(svg, event)
      if (!point) return
      event.preventDefault()
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP
      setView((current) => zoomAt(current || baseRef.current, baseRef.current, factor, point))
    }
    svg.addEventListener('wheel', handleWheel, { passive: false })
    return () => svg.removeEventListener('wheel', handleWheel)
  }, [])


  useEffect(() => {
    function handleMove(event) {
      const current = dragRef.current
      if (!current) return
      const point = toWallPoint(svgRef.current, wallGroupRef.current, event)
      if (!point) return
      const ctx = { ...ctxRef.current, group: wallGroupRef.current }
      const next = nextDragState(current, point, ctx, event)
      dragRef.current = next
      setDrag(next)
    }

    function finish(event) {
      const current = dragRef.current
      if (!current) return
      // مختصات خودِ pointerup مرجع است؛ اگر آخرین pointermove جا افتاده باشد
      // (درگ سریع)، همین‌جا موقعیت نهایی دوباره حساب می‌شود
      let state = current
      if (event && (event.clientX || event.clientY)) {
        const point = toWallPoint(svgRef.current, wallGroupRef.current, event)
        if (point) state = nextDragState(current, point, { ...ctxRef.current, group: wallGroupRef.current }, event)
      }
      dragRef.current = null
      setDrag(null)
      const ctx = ctxRef.current
      // بدون جابه‌جایی یعنی کلیک: همان ویرایش ماژول باز شود
      if (!state.moved) {
        if (ctx.onSelect) ctx.onSelect(state.id)
        return
      }
      if (state.valid && ctx.onPlacementChange) ctx.onPlacementChange(state.id, state.patch)
    }

    function cancel() {
      if (!dragRef.current) return
      dragRef.current = null
      setDrag(null)
    }

    function handleKey(event) {
      if (event.key === 'Escape') cancel()
    }

    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', handleKey)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', handleKey)
    }
  }, [])

  function startDrag(event, placement, mode, left, base) {
    if (!onPlacementChange) return
    // در حالت پیمایش، درگ روی نقشه جابه‌جا می‌کند نه ماژول
    if (panMode) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const point = toWallPoint(svgRef.current, wallGroupRef.current, event)
    if (!point) return
    event.stopPropagation()
    if (event.cancelable) event.preventDefault()
    if (svgRef.current && svgRef.current.focus) svgRef.current.focus()
    const next = {
      id: placement.id,
      mode,
      moduleId: placement.moduleId,
      placement,
      start: point,
      origin: {
        left,
        bottom: base,
        elevation: placement.elevation ?? 0,
        width: placement.width,
        height: placement.height,
      },
      ghost: {
        left,
        elevation: placement.elevation ?? 0,
        width: placement.width,
        height: placement.height,
        offset: placement.offset,
      },
      valid: true,
      reason: '',
      moved: false,
      patch: null,
    }
    dragRef.current = next
    setDrag(next)
  }

  // جابه‌جایی/تغییر عرض/تغییر ارتفاع ماژول انتخاب‌شده با کلیدهای جهت‌دار
  function handleKeyDown(event) {
    if (!selectedId || dragRef.current || !onPlacementChange) return
    const target = placements.find((p) => p.id === selectedId)
    if (!target) return
    const step = event.shiftKey ? 10 : 1
    const left = leftEdge(target, wallLength)
    let nextLeft = left
    let width = target.width
    let height = target.height
    let elevation = target.elevation ?? 0
    if (event.altKey) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        width = clamp(target.width + (event.key === 'ArrowRight' ? step : -step), MIN_DRAG_WIDTH, wallLength)
        nextLeft = left
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        // Alt+↑/↓: تغییر ارتفاع از لبه‌ی بالا (کف ثابت می‌ماند)
        const bottom = elevation + plinthLift(target.moduleId, plinth)
        const limit = roomHeight - (target.moduleId === 'wall-cabinet' ? crown || 0 : 0) - bottom
        height = clamp(target.height + (event.key === 'ArrowUp' ? step : -step), MIN_MODULE_HEIGHT, Math.max(MIN_MODULE_HEIGHT, limit))
      } else {
        return
      }
    } else if (event.key === 'ArrowLeft') {
      nextLeft = left - step
    } else if (event.key === 'ArrowRight') {
      nextLeft = left + step
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      elevation = Math.max(0, elevation + (event.key === 'ArrowUp' ? step : -step))
    } else {
      return
    }
    event.preventDefault()
    const patch = { offset: offsetForLeft(nextLeft, wall, wallLength, width), elevation, width, height }
    const reason = validatePlacement(
      { ...target, ...patch },
      { walls: { [wall]: wallLength }, roomHeight, plinth, crown, placements },
      target.id,
      { blockedSpans, adjacentSpans },
    )
    if (reason) return
    onPlacementChange(target.id, patch)
  }

  // ---------- زوم و پیمایش ----------
  const zoomIn = () => setView((current) => zoomBy(current || baseRef.current, baseRef.current, 1))
  const zoomOut = () => setView((current) => zoomBy(current || baseRef.current, baseRef.current, -1))
  const resetView = () => setView(null)

  function panStart(event) {
    if (!panMode) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const point = viewPoint(svgRef.current, event)
    if (!point) return
    if (event.cancelable) event.preventDefault()
    if (event.currentTarget.setPointerCapture) event.currentTarget.setPointerCapture(event.pointerId)
    panRef.current = { point, box: shownView }
  }

  function panMove(event) {
    const pan = panRef.current
    if (!pan) return
    const point = viewPoint(svgRef.current, event)
    if (!point) return
    setView(panBy(pan.box, baseRef.current, pan.point.x - point.x, pan.point.y - point.y))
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
    <div className={`card preview${panMode ? ' is-panning' : ''}`}>
      <MapControls
        label="نمای دیوار"
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onTogglePan={() => setPanMode((on) => !on)}
        onReset={resetView}
        panning={panMode}
        level={zoomLevel(shownView, baseView)}
        fitted={isFitted(view, baseView)}
      />
      <svg
        ref={svgRef}
        viewBox={viewBoxOf(shownView)}
        role="img"
        aria-label="نمای دوبعدی دیوار"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onPointerDown={panStart}
        onPointerMove={panMove}
        onPointerUp={panEnd}
        onPointerLeave={panEnd}
        style={{ touchAction: 'none' }}
      >
        <defs>
          <pattern id="blind-hatch" patternUnits="userSpaceOnUse" width="24" height="24" patternTransform="rotate(45)">
            <rect x={0} y={0} width={24} height={24} fill="#7c2d12" />
            <line x1={0} y1={0} x2={0} y2={24} stroke="#b45309" strokeWidth={8} />
          </pattern>
          <pattern id="blocked-hatch" patternUnits="userSpaceOnUse" width="26" height="26" patternTransform="rotate(45)">
            <rect x="0" y="0" width="26" height="26" fill="#450a0a" />
            <line x1={0} y1={0} x2={0} y2={26} stroke="#b91c1c" strokeWidth={9} />
          </pattern>
          <pattern id="adjacent-hatch" patternUnits="userSpaceOnUse" width="26" height="26" patternTransform="rotate(45)">
            <rect x="0" y="0" width="26" height="26" fill="#713f12" />
            <line x1={0} y1={0} x2={0} y2={26} stroke="#eab308" strokeWidth={9} />
          </pattern>
        </defs>
        <rect x={-viewWidth} y={-viewHeight} width={viewWidth * 3} height={viewHeight * 3} fill="#0f172a" />
        <g ref={wallGroupRef} transform={`translate(${padding}, ${padding + roomHeight + dimSpace}) scale(1, -1)`}>
          <rect x={0} y={0} width={wallLength} height={roomHeight} fill="#1e293b" stroke="#94a3b8" strokeWidth={12} />
        {/* پرکن شکاف کنج: هم‌جنس درب، هم‌سطح خط جلوی کابینت */}
        {fillers.map((f, i) => (
          <rect
            key={`filler-${f.neighbourId || i}-${Math.round(f.left)}`}
            x={Math.min(f.left, f.left + f.length)}
            y={f.elevation}
            width={Math.abs(f.length)}
            height={f.height}
            fill="#cbd5e1"
            stroke="#64748b"
            strokeWidth={4}
          >
            <title>پرکن</title>
          </rect>
        ))}
          {plinth > 0 && (
            <rect x={0} y={0} width={wallLength} height={plinth} fill="#334155" stroke="#94a3b8" strokeWidth={4} strokeDasharray="20 12">
              <title>فضای پاخور</title>
            </rect>
          )}
          {crownBands.map((b, i) => (
            <rect key={i} x={b.left} y={b.bottom} width={b.length} height={b.height} fill="#a8a29e" stroke="#e7e5e4" strokeWidth={6}>
              <title>تاج کابینت هوایی</title>
            </rect>
          ))}
          {columns.map((column) => {
            const columnLeft = isFromRight(wall) ? wallLength - column.offset - column.width : column.offset
            const centerX = columnLeft + column.width / 2
            const centerY = column.elevation + column.height / 2
            return (
              <g key={`column-${column.id}`} style={{ pointerEvents: 'none' }}>
                <rect
                  x={columnLeft}
                  y={column.elevation}
                  width={column.width}
                  height={column.height}
                  fill="#dbeafe"
                  fillOpacity="0.12"
                  stroke="#2563eb"
                  strokeWidth={10}
                  strokeDasharray="34 22"
                >
                  <title>ستون</title>
                </rect>
                <text
                  x={centerX}
                  y={0}
                  transform={`translate(${centerX}, ${centerY}) scale(1, -1)`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={Math.max(30, Math.min(54, column.width / 7, column.height / 10))}
                  fontWeight="700"
                  fill="#60a5fa"
                  stroke="#0f172a"
                  strokeWidth={8}
                  paintOrder="stroke"
                  fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                >
                  ستون
                </text>
              </g>
            )
          })}
          <line x1={-padding} y1={0} x2={wallLength + padding} y2={0} stroke="#64748b" strokeWidth={8} />
          {/* قرمز: جسم خود دیوار/مانع ثابت؛ این محدوده کاملاً ممنوع است */}
          {blockedSpans.map((span) => (
            <g key={`blocked-${span.id}`} style={{ pointerEvents: 'none' }}>
              <rect
                x={span.from}
                y={0}
                width={Math.max(1, span.to - span.from)}
                height={roomHeight}
                fill="url(#blocked-hatch)"
                stroke="#ef4444"
                strokeWidth={8}
                strokeDasharray="28 16"
              >
                <title>{`اشغال شده توسط ${span.label}`}</title>
              </rect>
              <text
                x={0}
                y={0}
                transform={`translate(${(span.from + span.to) / 2}, ${roomHeight / 2}) scale(1, -1)`}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(30, Math.min(52, (span.to - span.from) / 12, roomHeight / 16))}
                fill="#fecaca"
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                {`اشغال: ${span.label}`}
              </text>
            </g>
          ))}
          {/* زرد: محدوده‌ی ارتفاعی تداخل احتمالی با یونیت دیوار مجاور */}
          {adjacentSpans.map((span) => (
            <g key={`adjacent-${span.id}`} style={{ pointerEvents: 'none' }}>
              <rect
                x={span.x}
                y={span.base}
                width={Math.max(1, span.width)}
                height={Math.max(1, span.height)}
                fill="url(#adjacent-hatch)"
                stroke="#facc15"
                strokeWidth={8}
                strokeDasharray="24 14"
              >
                <title>{span.blind ? `کنج کور ${span.label} این بازه را اشغال می‌کند` : `تداخل عمقی با ${span.label}`}</title>
              </rect>
              <text
                x={span.x + span.width / 2}
                y={span.base + span.height / 2}
                transform={`translate(${span.x + span.width / 2}, ${span.base + span.height / 2}) scale(1, -1)`}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(28, Math.min(46, span.width / 12, span.height / 8))}
                fill="#fef08a"
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                تداخل دیوار مجاور
              </text>
            </g>
          ))}
          {placements.map((p) => {
            const selected = p.id === selectedId
            const dragging = Boolean(drag && drag.id === p.id)
            const custom = dragging ? null : customProjections.get(p.id) || null
            // در طول درگ، همین ماژول با موقعیت و ابعاد پیشنهادی رسم می‌شود
            const q = dragging ? { ...p, ...drag.ghost } : p
            const x = dragging ? drag.ghost.left : leftEdge(p, wallLength)
            const base = (q.elevation ?? 0) + plinthLift(p.moduleId, plinth)
            const cx = x + q.width / 2
            const cy = base + q.height / 2
            // دسته‌ی تغییر عرض: پهنای ثابت روی صفحه (نسبت به طول دیوار)
            const handle = Math.max(40, Math.round(wallLength * 0.015))
            const blind = blindInfo(q)
            const sideLabel = BLIND_SIDES.find((s) => s.id === blind.side).label
            const curve = curveInfo(q)
            const corner = cornerInfo(q)
            // لوازم داخل باکس (یخچال/فر/ظرفشویی/لباسشویی): با خط‌چین آبی داخل همان باکس رسم می‌شود
            const shapeBox = { ...q, offset: offsetForLeft(x, wall, wallLength, q.width) }
            // باکس ظرفشویی/لباسشویی بین دو کابینت بغل و سقف ندارد، پس فضای داخلی تمام‌عرض است
            const panels = boxPanels({ walls: { [wall]: wallLength }, placements }, shapeBox)
            // لوازم داخل باکس: ماژول دوطبقه‌ی باکس فر دو تکه دارد (فر پایین، ماکروویو بالا)؛
            // کافی بار لوازمش را با ابعاد واقعی داخل نیچ نشان می‌دهد
            const insides = isCoffeeBar(q.moduleId)
              ? coffeeInsertShapes(shapeBox, wallLength, bodyThickness, panels)
              : boxInsertShapes(shapeBox, wallLength, bodyThickness, panels, ties)
            // قاب نمای «باکس یخچال با قاب»: همان فریم سه‌طرفه‌ی سه‌بعدی در نمای روبه‌رو
            const frame = hasFridgeFrame(q.moduleId) ? fridgeFrameGeometry(q.width, q.height, frameProfile) : null
            // نمایش قوس خمیدگی و کنج گرد در نمای دوبعدی
            const bulge = Math.max(10, Math.min(curve.bulge, q.width / 2, q.height / 2))
            const curvePath =
              curve.side === 'right'
                ? `M ${x + q.width} ${base} Q ${x + q.width - bulge} ${base + q.height / 2} ${x + q.width} ${base + q.height}`
                : curve.side === 'left'
                  ? `M ${x} ${base} Q ${x + bulge} ${base + q.height / 2} ${x} ${base + q.height}`
                  : curve.side === 'top'
                    ? `M ${x} ${base + q.height} Q ${x + q.width / 2} ${base + q.height - bulge} ${x + q.width} ${base + q.height}`
                    : `M ${x} ${base} Q ${x + q.width / 2} ${base + bulge} ${x + q.width} ${base}`
            return (
              <g
                key={p.id}
                onPointerDown={(event) => startDrag(event, p, 'move', x, base)}
                style={{ cursor: onPlacementChange ? 'grab' : 'pointer', opacity: dragging ? 0.9 : 1 }}
              >
                {/* ناحیه‌ی کلیک/درگ: هندسه‌ی دستی زیر pointerEvents="none" است، پس بدون این مستطیل
                    ماژول‌های دارای هندسه‌ی اسکچ‌آپ در نقشه‌ی دوبعدی قابل انتخاب و جابه‌جایی نیستند */}
                <rect
                  x={x}
                  y={base}
                  width={Math.max(1, q.width)}
                  height={Math.max(1, q.height)}
                  fill="transparent"
                  stroke="none"
                  pointerEvents="all"
                />
                {custom ? (
                  <g pointerEvents="none">
                    {custom.triangles.map((t, i) => (
                      <polygon
                        key={`ct-${i}`}
                        points={`${x + t.pts[0][0]},${base + t.pts[0][1]} ${x + t.pts[1][0]},${base + t.pts[1][1]} ${x + t.pts[2][0]},${base + t.pts[2][1]}`}
                        fill={t.color}
                      />
                    ))}
                    {custom.edges.map((e, i) => (
                      <line
                        key={`ce-${i}`}
                        x1={x + e[0]}
                        y1={base + e[1]}
                        x2={x + e[2]}
                        y2={base + e[3]}
                        stroke={selected ? '#60a5fa' : '#94a3b8'}
                        strokeWidth={selected ? 10 : 4}
                      />
                    ))}
                  </g>
                ) : (
                  <>
                <rect
                  x={x}
                  y={base}
                  width={q.width}
                  height={q.height}
                  fill={selected ? '#1e40af' : isApplianceModule(p.moduleId) ? '#1e3a5f' : '#334155'}
                  stroke={selected ? '#60a5fa' : isApplianceModule(p.moduleId) ? '#38bdf8' : '#94a3b8'}
                  strokeWidth={selected ? 12 : 6}
                  strokeDasharray={!selected && isApplianceModule(p.moduleId) ? '28 16' : undefined}
                />
                {blind.on && (
                  <rect
                    x={x + blind.blind[0]}
                    y={base}
                    width={blind.width}
                    height={q.height}
                    fill="url(#blind-hatch)"
                    stroke="#ef4444"
                    strokeWidth={6}
                    strokeDasharray="24 14"
                  />
                )}
                {curve.on && <path d={curvePath} fill="none" stroke="#c084fc" strokeWidth={10} strokeDasharray="26 14" />}
                {frame && (
                  <g pointerEvents="none" fill="none" stroke="#fbbf24" strokeWidth={8}>
                    {/* سه ضلع قاب: چپ، بالا، راست؛ نوار ۵۰mm که لبه‌ی داخلی‌اش روی لبه‌ی داخلی مهارهاست */}
                    <rect x={x - frame.protrusion} y={base} width={frame.width} height={frame.outerHeight}>
                      <title>{`${FRIDGE_FRAME_TITLE} — ضلع چپ · Miter ${frame.miter}°`}</title>
                    </rect>
                    <rect
                      x={x + q.width - frame.overlap}
                      y={base}
                      width={frame.width}
                      height={frame.outerHeight}
                    >
                      <title>{`${FRIDGE_FRAME_TITLE} — ضلع راست · Miter ${frame.miter}°`}</title>
                    </rect>
                    <rect
                      x={x - frame.protrusion}
                      y={base + q.height - frame.overlap}
                      width={frame.outerWidth}
                      height={frame.width}
                    >
                      <title>{`${FRIDGE_FRAME_TITLE} — ضلع بالا · Miter ${frame.miter}° دو سر`}</title>
                    </rect>
                    {/* خط فارسی‌بر ۴۵° در دو گوشه‌ی بالا */}
                    <path
                      d={`M ${x - frame.protrusion} ${base + q.height + frame.protrusion} L ${x - frame.protrusion + frame.width} ${base + q.height + frame.protrusion - frame.width}`}
                      stroke="#f59e0b"
                      strokeWidth={6}
                    />
                    <path
                      d={`M ${x + q.width + frame.protrusion} ${base + q.height + frame.protrusion} L ${x + q.width + frame.protrusion - frame.width} ${base + q.height + frame.protrusion - frame.width}`}
                      stroke="#f59e0b"
                      strokeWidth={6}
                    />
                  </g>
                )}
                {corner.on &&
                  [-1, 1].map((sign) => {
                    const cp = cornerPiece(q, bodyThickness)
                    if (!cp || !cp.sides.includes(sign < 0 ? 'left' : 'right')) return null
                    const band = cp.radius + bodyThickness
                    return (
                      <rect
                        key={`corner-${sign}`}
                        x={sign < 0 ? x - band : x + q.width}
                        y={base}
                        width={band}
                        height={q.height}
                        fill="none"
                        stroke="#c084fc"
                        strokeWidth={8}
                        strokeDasharray="26 14"
                      >
                        <title>کنج گرد: نوار خم گوشه‌ی جلو</title>
                      </rect>
                    )
                  })}
                {insides.map((inside) => (
                  <g key={`inside-${inside.moduleId}`} pointerEvents="none">
                    <rect
                      x={inside.left}
                      y={inside.bottom}
                      width={inside.width}
                      height={inside.height}
                      rx={10}
                      fill="#0b2b45"
                      stroke="#38bdf8"
                      strokeWidth={6}
                      strokeDasharray="26 14"
                    >
                      <title>{`${inside.name} داخل ${q.name}`}</title>
                    </rect>
                    <text
                      x={0}
                      y={0}
                      transform={`translate(${inside.left + inside.width / 2}, ${inside.bottom + inside.height / 2}) scale(1, -1)`}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={Math.max(40, Math.min(inside.width, inside.height) / 8)}
                      fill="#bae6fd"
                      fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                    >
                      {inside.name}
                    </text>
                  </g>
                ))}
                {interiorShapes(q, x, bodyThickness, plinth, gaps, handleProfile).map((s, i) => {
                  if (s.kind === 'divider' || s.kind === 'shelf') {
                    return <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={SHELF_COLOR} />
                  }
                  return <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill="none" stroke={FRONT_COLOR} strokeWidth={6} />
                })}

                {blind.on && (
                  <text
                    x={0}
                    y={0}
                    transform={`translate(${x + blind.blind[0] + blind.width / 2}, ${base + q.height / 2}) scale(1, -1) rotate(-90)`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={Math.max(32, Math.min(blind.width, q.height) / 6)}
                    fill="#fecaca"
                    fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                  >
                    کنج کور
                  </text>
                )}
                <text
                  x={0}
                  y={0}
                  transform={`translate(${cx}, ${insides.length ? base + q.height + Math.max(70, q.height * 0.05) : cy}) scale(1, -1)`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={insides.length ? Math.max(40, Math.min(q.width, q.height) / 10) : Math.max(40, Math.min(q.width, q.height) / 8)}
                  fill="#f1f5f9"
                  fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                >
                  {blind.on ? `${q.name} ⛔ کور ${num(blind.width)} (${sideLabel})` : q.name}
                </text>
                {(curve.on || corner.on) && (
                  <text
                    x={0}
                    y={0}
                    transform={`translate(${cx}, ${cy - Math.max(40, Math.min(q.width, q.height) / 5)}) scale(1, -1)`}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={Math.max(26, Math.min(q.width, q.height) / 12)}
                    fill="#c084fc"
                    fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                  >
                    {[
                      curve.on ? `⌒ خمیده ${curve.sideLabel} ${Math.round(curve.radius)}/${Math.round(curve.angle)}°` : null,
                      corner.on ? `◠ کنج گرد ${corner.sideLabel} ${Math.round(corner.radius)}/${Math.round(corner.angle)}°` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </text>
                )}
                  </>
                )}
                {selected && !dragging && onPlacementChange && (
                  <g>
                    {/* «بدنه اضافه» عرضش ثابت ۱۶mm است؛ دسته‌ی تغییر عرض ندارد */}
                    {!isExtraPanel(q.moduleId) && (
                      <>
                        <rect
                          x={x}
                          y={base + q.height * 0.3}
                          width={handle}
                          height={Math.max(20, q.height * 0.4)}
                          fill="#60a5fa"
                          fillOpacity={0.5}
                          stroke="#dbeafe"
                          strokeWidth={4}
                          style={{ cursor: 'ew-resize' }}
                          onPointerDown={(event) => startDrag(event, p, 'left', x, base)}
                        >
                          <title>کشیدن برای تغییر عرض از لبه‌ی چپ</title>
                        </rect>
                        <rect
                          x={x + q.width - handle}
                          y={base + q.height * 0.3}
                          width={handle}
                          height={Math.max(20, q.height * 0.4)}
                          fill="#60a5fa"
                          fillOpacity={0.5}
                          stroke="#dbeafe"
                          strokeWidth={4}
                          style={{ cursor: 'ew-resize' }}
                          onPointerDown={(event) => startDrag(event, p, 'right', x, base)}
                        >
                          <title>کشیدن برای تغییر عرض از لبه‌ی راست</title>
                        </rect>
                      </>
                    )}
                    {/* دسته‌ی تغییر ارتفاع از لبه‌ی بالا (کف ثابت) */}
                    <rect
                      x={x + q.width / 2 - Math.max(20, q.width * 0.2)}
                      y={base + q.height - handle}
                      width={Math.max(40, q.width * 0.4)}
                      height={handle}
                      fill="#22d3ee"
                      fillOpacity={0.5}
                      stroke="#cffafe"
                      strokeWidth={4}
                      style={{ cursor: 'ns-resize' }}
                      onPointerDown={(event) => startDrag(event, p, 'top', x, base)}
                    >
                      <title>کشیدن برای تغییر ارتفاع از لبه‌ی بالا</title>
                    </rect>
                    {/* دسته‌ی پایین فقط برای یونیتی که روی زمین نیست (کابینت هوایی) */}
                    {(q.elevation ?? 0) > 0 && (
                      <rect
                        x={x + q.width / 2 - Math.max(20, q.width * 0.2)}
                        y={base - handle}
                        width={Math.max(40, q.width * 0.4)}
                        height={handle}
                        fill="#22d3ee"
                        fillOpacity={0.5}
                        stroke="#cffafe"
                        strokeWidth={4}
                        style={{ cursor: 'ns-resize' }}
                        onPointerDown={(event) => startDrag(event, p, 'bottom', x, base)}
                      >
                        <title>کشیدن برای تغییر ارتفاع از لبه‌ی پایین</title>
                      </rect>
                    )}
                  </g>
                )}
              </g>
            )
          })}

          {drag && (
            <g style={{ pointerEvents: 'none' }}>
              {/* خط راهنما روی ترازی که ارتفاع در این لحظه به آن قفل شده است */}
              {drag.snapY != null && (
                <line
                  x1={0}
                  y1={drag.snapY}
                  x2={wallLength}
                  y2={drag.snapY}
                  stroke="#f59e0b"
                  strokeWidth={10}
                  strokeDasharray="48 28"
                />
              )}
              <rect
                x={drag.ghost.left}
                y={drag.ghost.elevation + plinthLift(drag.moduleId, plinth)}
                width={drag.ghost.width}
                height={drag.ghost.height}
                fill={drag.valid ? '#22c55e' : '#ef4444'}
                fillOpacity={0.14}
                stroke={drag.valid ? '#22c55e' : '#ef4444'}
                strokeWidth={16}
                strokeDasharray="34 20"
              />
              <text
                x={0}
                y={0}
                transform={`translate(${drag.ghost.left + drag.ghost.width / 2}, ${Math.min(
                  roomHeight - 40,
                  drag.ghost.elevation + plinthLift(drag.moduleId, plinth) + drag.ghost.height + 70,
                )}) scale(1, -1)`}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(34, Math.round(viewWidth / 48))}
                fill={drag.valid ? '#86efac' : '#fca5a5'}
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                {[
                  drag.mode === 'move' ? 'جابه‌جایی' : drag.mode === 'left' || drag.mode === 'right' ? 'تغییر عرض' : 'تغییر ارتفاع',
                  `عرض ${num(drag.ghost.width)}`,
                  `ارتفاع ${num(drag.ghost.height)}`,
                  `از کف ${num(drag.ghost.elevation + plinthLift(drag.moduleId, plinth))}`,
                ].join(' · ')}
              </text>
              {!drag.valid && drag.reason && (
                <text
                  x={0}
                  y={0}
                  transform={`translate(${drag.ghost.left + drag.ghost.width / 2}, ${Math.min(
                    roomHeight - 40,
                    drag.ghost.elevation + plinthLift(drag.moduleId, plinth) + drag.ghost.height + 175,
                  )}) scale(1, -1)`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={Math.max(26, Math.round(viewWidth / 66))}
                  fill="#fecaca"
                  fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
                >
                  {`⛔ ${drag.reason}`}
                </text>
              )}
            </g>
          )}
          {adjacentSpans.map((s) => (
            <g key={`adj-${s.id}-${s.corner}`} style={{ pointerEvents: 'none' }}>
              <rect
                x={s.x}
                y={s.base}
                width={s.width}
                height={s.height}
                fill="#f59e0b"
                fillOpacity={0.12}
                stroke="#f59e0b"
                strokeWidth={8}
                strokeDasharray="30 18"
              >
                <title>{`تداخل گوشه با ${s.label}`}</title>
              </rect>
              <text
                x={0}
                y={0}
                transform={`translate(${s.x + s.width / 2}, ${s.base + s.height - 30}) scale(1, -1)`}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={Math.max(32, Math.min(s.width, s.height) / 10)}
                fill="#fbbf24"
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                {s.label}
              </text>
            </g>
          ))}
          {markers.map((m, i) => (
            <circle key={`hw-${i}`} cx={m.x} cy={m.y} r={20} fill={markerHex(MARKER_STYLE[m.type].color)} stroke="#0f172a" strokeWidth={5}>
              <title>{MARKER_STYLE[m.type].label}</title>
            </circle>
          ))}
        </g>
        {showDimensions && (
          <g fontFamily="Vazirmatn Variable, Tahoma, sans-serif">
            {/* زنجیره‌ی اندازه: عرض هر ماژول روی دیوار + طول کل دیوار */}
            <line x1={padding} y1={padding + dimSpace - 78} x2={padding + wallLength} y2={padding + dimSpace - 78} stroke="#38bdf8" strokeWidth={4} />
            <line x1={padding} y1={padding + dimSpace - 92} x2={padding} y2={padding + dimSpace - 62} stroke="#38bdf8" strokeWidth={4} />
            <line
              x1={padding + wallLength}
              y1={padding + dimSpace - 92}
              x2={padding + wallLength}
              y2={padding + dimSpace - 62}
              stroke="#38bdf8"
              strokeWidth={4}
            />
            <text x={padding + wallLength / 2} y={padding + dimSpace - 128} textAnchor="middle" fontSize={36} fill="#bae6fd">
              {`طول دیوار ${Math.round(wallLength)} mm`}
            </text>
            {placements
              .map((p) => ({ p, left: leftEdge(p, wallLength) }))
              .sort((a, b) => a.left - b.left)
              .flatMap(({ p, left }, index, list) => {
                const items = [
                  <g key={`dim-${p.id}`}>
                    <line x1={padding + left} y1={padding + dimSpace - 66} x2={padding + left} y2={padding + dimSpace - 46} stroke="#38bdf8" strokeWidth={3} />
                    <line
                      x1={padding + left + p.width}
                      y1={padding + dimSpace - 66}
                      x2={padding + left + p.width}
                      y2={padding + dimSpace - 46}
                      stroke="#38bdf8"
                      strokeWidth={3}
                    />
                    {p.width > wallLength * 0.075 && (
                      <text x={padding + left + p.width / 2} y={padding + dimSpace - 84} textAnchor="middle" fontSize={32} fill="#e0f2fe">
                        {`${Math.round(p.width)}`}
                      </text>
                    )}
                  </g>,
                ]
                const next = list[index + 1]
                if (next && next.left - (left + p.width) > 20) {
                  const gapFrom = left + p.width
                  const gapTo = next.left
                  items.push(
                    <g key={`gap-${p.id}`}>
                      <line
                        x1={padding + gapFrom}
                        y1={padding + dimSpace - 78}
                        x2={padding + gapTo}
                        y2={padding + dimSpace - 78}
                        stroke="#64748b"
                        strokeWidth={2}
                        strokeDasharray="12 10"
                      />
                      {gapTo - gapFrom > wallLength * 0.05 && (
                        <text x={padding + (gapFrom + gapTo) / 2} y={padding + dimSpace - 88} textAnchor="middle" fontSize={28} fill="#94a3b8">
                          {`${Math.round(gapTo - gapFrom)}`}
                        </text>
                      )}
                    </g>,
                  )
                }
                return items
              })}
          </g>
        )}
      </svg>
      {onPlacementChange && (
        <p className="hint">
          ماژول را بکشید تا روی دیوار جابه‌جا شود؛ خودش به لبه‌ی ماژول‌های همسایه و انتهای دیوار می‌چسبد. دسته‌های آبی
          کنار ماژول انتخاب‌شده عرض را تغییر می‌دهند و لبه‌ی ماژول به مرز محدوده‌ی زرد مماس می‌چسبد؛ با ادامه‌ی درگ
          از آن مرز رد می‌شود. Alt یعنی بدون چسبیدن، Esc انصراف، و با انتخاب ماژول کلیدهای جهت‌دار
          آن را ۱mm (Shift: ۱۰mm) جابه‌جا و Alt+چپ/راست عرضش را عوض می‌کند. جای نامعتبر قرمز می‌شود و رها نمی‌شود.
        </p>
      )}
      {adjacentSpans.length > 0 && (
        <p className="hint">هاشور زرد: محدوده‌ای که عمق یونیت دیوار مجاور — یا یونیت کنج کور آن دیوار — در آن با کابینت‌های این دیوار تداخل دارد.</p>
      )}
      {blockedSpans.length > 0 && (
        <p className="hint">
          هاشور قرمز: بخشی از این دیوار که دیوار دیگری ({blockedSpans.map((span) => span.label).join('، ')}) تا داخل اتاق پیش
          آمده است؛ در این بازه ماژول اضافه نمی‌شود. فرورفتگی پشت سطح دیوار آزاد می‌ماند.
        </p>
      )}
      <p className="hint">
        بزرگ‌نمایی و پیمایش: چرخ ماوس روی نقشه یا دکمه‌های گوشه‌ی بالا-راست (بزرگ‌نمایی، کوچک‌نمایی، پیمایش، بازنشانی)؛ در
        حالت پیمایش نقشه را با درگ جابه‌جا کنید.
      </p>
      <HardwareLegend markers={markers} />
    </div>
  )
}

