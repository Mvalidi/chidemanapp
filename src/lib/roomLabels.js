import { num } from './format.js'

// جای‌گذاری برچسب طول/زاویه‌ی دیوارها روی نقشه‌ی اتاق (RoomEditor).
// برچسب‌ها بیرون اتاق، موازی دیوار، و بدون هم‌پوشانی با هم یا با دیوارهای دیگرند.
export const LABEL_FONT = 150
const LABEL_GAP = 280 // فاصله‌ی پیش‌فرض برچسب از خط دیوار
// اگر برچسب با برچسب یا دیوار دیگری برخورد کند، پله‌پله از اتاق دورتر می‌شود؛
// اگر تا این حد هم جا نشد، برچسب روی نقشه نمی‌آید (اعداد در جدول پایین نقشه هست).
const PUSH_STEP = 260
const MAX_PUSHES = 6
const CHAR_WIDTH = 0.56 // پهنای تقریبی هر نویسه نسبت به فونت

// متن برچسب روی نقشه: در دیوار کوتاه فقط طول می‌ماند تا با بقیه قاطی نشود
function labelText(wall) {
  const length = num(Math.round(wall.length))
  const angle = `${num(Math.round(wall.angle))}°`
  if (wall.length >= 1800) return `${wall.label} · ${length} · ${angle}`
  if (wall.length >= 900) return `${length} · ${angle}`
  return length
}

export const readableAngle = (angle) => (angle > 90 || angle < -90 ? angle + 180 : angle)

// جای برچسب‌های دیوار: هر برچسب در جهت بیرون دیوار جابه‌جا می‌شود تا هیچ دو برچسبی
// (و هیچ برچسبی با دیوار دیگر) روی هم نیفتد. دیوارهای بلندتر اول جای می‌گیرند.
export function layoutWallLabels(geo) {
  const items = [...geo.walls]
    .sort((a, b) => b.length - a.length)
    .map((wall) => ({
      wall,
      mid: { x: (wall.from.x + wall.to.x) / 2, y: (wall.from.y + wall.to.y) / 2 },
      angle: readableAngle(wall.angle),
      text: labelText(wall),
      short: false,
      dist: LABEL_GAP,
      hidden: false,
      box: null,
    }))
  const place = (item) => {
    const x = item.mid.x - item.wall.inward.x * item.dist
    const y = item.mid.y - item.wall.inward.y * item.dist
    item.box = boxFor(x, y, item.text, item.angle)
  }
  items.forEach(place)
  const clashes = (item, index) =>
    items.some((other, i) => !other.hidden && i !== index && boxOverlap(other.box, item.box)) ||
    crossesWall(geo.walls, item.box, item.wall)
  for (let pass = 0; pass < MAX_PUSHES; pass += 1) {
    let moved = false
    items.forEach((item, index) => {
      if (item.hidden || !clashes(item, index)) return
      moved = true
      // اول متن را کوتاه کن (فقط طول)، بعد پله‌پله از اتاق دور شو
      if (!item.short && item.text !== num(Math.round(item.wall.length))) {
        item.short = true
        item.text = num(Math.round(item.wall.length))
        place(item)
        if (!clashes(item, index)) return
      }
      item.dist += PUSH_STEP
      place(item)
    })
    if (!moved) break
  }
  const labels = new Map()
  items.forEach((item) => {
    if (item.dist > LABEL_GAP + PUSH_STEP * (MAX_PUSHES - 1) || item.hidden) {
      // جای خالی پیدا نشد: برچسب روی نقشه نمی‌آید (طول و زاویه در جدول پایین هست)
      return
    }
    labels.set(item.wall.id, {
      ...item.box,
      cx: item.box.cx,
      cy: item.box.cy,
      angle: item.angle,
      text: item.text,
      reach: item.dist + item.box.h / 2,
    })
  })
  return labels
}

function boxFor(cx, cy, text, angle) {
  const w = Math.max(LABEL_FONT * 1.6, text.length * LABEL_FONT * CHAR_WIDTH)
  const h = LABEL_FONT * 1.5
  const rad = (angle * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  const hw = w / 2
  const hh = h / 2
  const xs = []
  const ys = []
  ;[[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([dx, dy]) => {
    xs.push(cx + dx * cos - dy * sin)
    ys.push(cy + dx * sin + dy * cos)
  })
  return { w, h, cx, cy, angle, text, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

const boxOverlap = (a, b) => a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY

// برخورد پاره‌خط دیوار با کادر برچسب (به‌جز خود دیوار که برچسب به آن چسبیده است)
function crossesWall(walls, box, own) {
  const pad = 40
  return walls.some((wall) => {
    if (wall.id === own.id) return false
    const half = (wall.thickness || 0) / 2 + pad
    const x1 = wall.from.x
    const y1 = wall.from.y
    const x2 = wall.to.x
    const y2 = wall.to.y
    const minX = box.minX - half
    const maxX = box.maxX + half
    const minY = box.minY - half
    const maxY = box.maxY + half
    // الگوریتم Liang–Barsky: آیا پاره‌خط داخل مستطیل می‌افتد؟
    let t0 = 0
    let t1 = 1
    const dx = x2 - x1
    const dy = y2 - y1
    const clip = (p, q) => {
      if (p === 0) return q >= 0
      const r = q / p
      if (p < 0) {
        if (r > t1) return false
        if (r > t0) t0 = r
      } else {
        if (r < t0) return false
        if (r < t1) t1 = r
      }
      return true
    }
    return (
      clip(-dx, x1 - minX) &&
      clip(dx, maxX - x1) &&
      clip(-dy, y1 - minY) &&
      clip(dy, maxY - y1)
    )
  })
}