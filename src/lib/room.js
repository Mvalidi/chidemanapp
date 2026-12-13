// اتاق آزاد: دیوارها زنجیره‌ی نقطه‌های نقشه‌اند (میلیمتر، محور y به پایین).
// هر دیوار یک دستگاه محلی دارد: مبدأ = نقطه‌ی `from`، محور u روی راستای دیوار،
// محور w به سمت داخل اتاق. فاصله‌ی ماژول (`offset` از leftEdge) روی u و عمق روی w است،
// پس همه‌ی منطق ماژول‌ها (offset/عرض/عمق/setback) با هر زاویه‌ای همان معنی قبلی را دارد.
//
// قواعد:
// - `points` به ترتیب دورگردش (یا ترتیب کشیدن) است؛ دیوار i بین نقطه‌ی i و i+1 (و در اتاق
//   بسته، آخرین دیوار بین آخرین نقطه و نقطه‌ی اول) قرار می‌گیرد.
// - `walls[].from/to` ایندکس نقطه‌اند. اگر `from` برابر i+1 و `to` برابر i باشد، جهت دیوار
//   برعکس دورگردش است (`reversed`) و نرمال داخلی همان نرمال یال دورگردش می‌ماند.
// - دیوارهای قدیمی (front/back/right/left) با همین ساختار بازسازی می‌شوند تا نقشه، نما و
//   سه‌بعدی پروژه‌های قبلی بدون جابه‌جایی ماژول‌ها ادامه پیدا کنند.
export const DEFAULT_WALL_THICKNESS = 100
export const MIN_WALL_LENGTH = 300

const num = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback)

let idSeq = 0
function uid(prefix) {
  idSeq += 1
  return `${prefix}${Date.now().toString(36)}${idSeq.toString(36)}`
}

// نقاط مستطیل قدیمی، به ترتیب دورگردش: (0,D) → (W,D) → (W,0) → (0,0)
// جهت هر دیوار طوری انتخاب شده که مبدأ offset همان مبدأ نسخه‌ی قبلی باشد:
// جلو از چپ، پشت از راست، راست از گوشه‌ی پشت، چپ از گوشه‌ی جلو.
export function defaultRoom(width = 3000, depth = 3000) {
  const W = Math.max(MIN_WALL_LENGTH, Math.round(num(width, 3000)))
  const D = Math.max(MIN_WALL_LENGTH, Math.round(num(depth, 3000)))
  const points = [
    { id: 'pt-1', x: 0, y: D },
    { id: 'pt-2', x: W, y: D },
    { id: 'pt-3', x: W, y: 0 },
    { id: 'pt-4', x: 0, y: 0 },
  ]
  const walls = [
    { id: 'front', name: 'جلو', from: 0, to: 1 },
    { id: 'back', name: 'پشت', from: 2, to: 3 },
    { id: 'right', name: 'راست', from: 2, to: 1 },
    { id: 'left', name: 'چپ', from: 0, to: 3 },
  ]
  return { points, walls, closed: true, flip: false, columns: [] }
}

// مهاجرت داده‌ی قدیمی: چهار طول دیوار → اتاق مستطیلی (طول نما از جلو، عمق از چپ/راست)
export function roomFromWalls(walls = {}) {
  const front = num(walls.front, 3000)
  const depth = num(walls.left ?? walls.right, num(walls.right, 3000))
  return defaultRoom(front, depth)
}

// اتاق معتبر برمی‌گرداند؛ اگر نبود، از دیوارهای قدیمی می‌سازد.
// `from/to` دست‌نخورده می‌مانند چون مبدأ شمارش offset هر دیوار همان `from` است.
export function normalizeRoom(layout) {
  const room = layout && layout.room
  const count = room && Array.isArray(room.points) ? room.points.length : 0
  if (room && count >= 2 && Array.isArray(room.walls) && room.walls.length >= 1) {
    const points = room.points.map((p) => ({ id: String(p.id), x: num(p.x, 0), y: num(p.y, 0) }))
    const columns = Array.isArray(room.columns)
      ? room.columns.map((column) => ({
        id: String(column.id || uid('column')),
        wall: String(column.wall || ''),
        offset: Math.max(0, num(column.offset, 0)),
        width: Math.max(1, num(column.width, 300)),
        depth: Math.max(1, num(column.depth, 200)),
        elevation: Math.max(0, num(column.elevation, 0)),
        height: Math.max(1, num(column.height, 2700)),
        name: column.name || 'ستون',
      })).filter((column) => column.wall)
      : []
    const walls = []
    room.walls.forEach((w) => {
      const independent = w.hostWall !== undefined && w.hostWall !== null && w.hostWall !== ''
      const from = Math.round(num(w.from, 0))
      const to = Math.round(num(w.to, 0))
      if (!independent && (from < 0 || to < 0 || from >= count || to >= count || from === to)) return
      if (independent && !String(w.hostWall)) return
      walls.push({
        id: String(w.id),
        name: w.name || '',
        from,
        to,
        thickness: Math.max(0, Math.round(num(w.thickness, DEFAULT_WALL_THICKNESS))),
        ...(w.hostWall ? {
          hostWall: String(w.hostWall),
          startGap: Math.max(0, Math.round(num(w.startGap, 0))),
          segmentLength: Math.max(MIN_WALL_LENGTH, Math.round(num(w.segmentLength ?? w.length, MIN_WALL_LENGTH))),
        } : {}),
      })
    })
    if (walls.length >= 1) {
      const closed = room.closed !== false
      const repaired = walls.some((wall) => wall.hostWall) ? null : repairOrder(points, walls, closed)
      return {
        points: repaired ? repaired.points : points,
        walls: repaired ? repaired.walls : walls,
        closed,
        flip: Boolean(room.flip),
        columns,
      }
    }
  }
  return roomFromWalls(layout ? layout.walls : {})
}

// مساحت علامت‌دار چندضلعی (با y به پایین، منفی یعنی دورگردش ساعت‌گرد روی صفحه)
function signedArea(points) {
  let sum = 0
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    sum += a.x * b.y - b.x * a.y
  }
  return sum / 2
}

export function polygonArea(room) {
  return Math.abs(signedArea(room.points))
}

// آزمون داخل بودن نقطه در چندضلعی (پرتاب پرتو، فرد-زوج). نقطه‌ی روی لبه، بیرون حساب می‌شود.
export function pointInPolygon(points, p) {
  if (!Array.isArray(points) || points.length < 3 || !p) return false
  let hit = false
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    if (a.y > p.y !== b.y > p.y) {
      const x = a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x)
      if (x > p.x) hit = !hit
    }
  }
  return hit
}

// ترتیب نقطه‌های اتاق را از زنجیره‌ی دیوارها بازسازی می‌کند.
// اتاق‌هایی که نقطه‌ی تازه‌شان (شکستن دیوار در نسخه‌های قبلی) به انتهای فهرست اضافه شده بود،
// چندضلعی‌شان خودش را قطع می‌کرد و نرمال بعضی دیوارها برعکس می‌شد (یونیت با پشت به بیرون).
// اگر دیوارها یک زنجیره‌ی پیوسته روی همه‌ی نقطه‌ها بسازند، نقطه‌ها به ترتیب واقعی می‌نشینند
// و ایندکس دیوارها هم به‌روز می‌شود؛ مبدأ offset هر دیوار همان نقطه‌ی قبلی‌اش می‌ماند.
function repairOrder(points, walls, closed) {
  const count = points.length
  if (count < 3 || walls.length < 2) return null
  if (walls.length !== (closed ? count : count - 1)) return null
  const links = new Map()
  points.forEach((_, i) => links.set(i, []))
  for (const w of walls) {
    if (!links.has(w.from) || !links.has(w.to) || w.from === w.to) return null
    links.get(w.from).push({ to: w.to, id: w.id })
    links.get(w.to).push({ to: w.from, id: w.id })
  }
  const deg = points.map((_, i) => links.get(i).length)
  if (closed) {
    if (deg.some((d) => d !== 2)) return null
  } else {
    const ends = deg.filter((d) => d === 1).length
    if (ends !== 2 || deg.some((d) => d !== 1 && d !== 2)) return null
  }
  const begin = closed ? walls[0].from : deg.findIndex((d) => d === 1)
  if (begin < 0) return null
  const used = new Set()
  const order = [begin]
  let current = begin
  for (let step = 0; step < walls.length; step += 1) {
    const list = links.get(current)
    const candidates = step === 0 && closed ? list.filter((l) => l.id === walls[0].id) : []
    const link = (candidates.length ? candidates : list).find((l) => !used.has(l.id))
    if (!link) return null
    used.add(link.id)
    if (link.to === begin) break
    order.push(link.to)
    current = link.to
  }
  if (order.length !== count) return null
  const index = new Map(order.map((old, i) => [old, i]))
  return {
    points: order.map((old) => points[old]),
    walls: walls.map((w) => ({ ...w, from: index.get(w.from), to: index.get(w.to) })),
  }
}

// یال دورگردش هر دیوار: ایندکس شروع و اینکه جهت دیوار برعکس آن است یا نه
function cycleEdgeOf(points, wall) {
  const count = points.length
  for (let i = 0; i < count; i += 1) {
    const j = (i + 1) % count
    if (wall.from === i && wall.to === j) return { start: i, reversed: false }
    if (wall.from === j && wall.to === i) return { start: i, reversed: true }
  }
  return null
}

// هندسه‌ی کامل اتاق: نقاط، دورگردش، مساحت، جعبه‌ی محیطی و دستگاه محلی هر دیوار.
// frame هر دیوار: { id, name, index, from/to (نقطه), length, dir (واحد), inward (واحد به سمت داخل),
//   angle (درجه نسبت به +x)، thickness, maxDepth, reversed }
// inward با جهت دورگردش تعیین می‌شود، نه با جهت خود دیوار؛ پس برای دیواری که برعکس کشیده شده
// هم درست به داخل اتاق اشاره می‌کند. room.flip جهت را برای اتاق‌های باز برمی‌گرداند.
export function roomGeometry(room) {
  const safe = normalizeRoom({ room })
  const points = safe.points
  const closed = safe.closed
  const areaSigned = signedArea(points)
  const orientSign = areaSigned < 0 ? 1 : -1
  const flip = safe.flip ? -1 : 1
  const bounds = points.reduce(
    (acc, p) => ({
      minX: Math.min(acc.minX, p.x),
      minY: Math.min(acc.minY, p.y),
      maxX: Math.max(acc.maxX, p.x),
      maxY: Math.max(acc.maxY, p.y),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  )
  const walls = []
  const byId = {}
  const frames = new Map()
  // اتاق باز ممکن است دیوارهای آزاد و نقاط کمکی نامرتب داشته باشد؛ برای تعیین
  // سمت داخل آن‌ها، مرکز مرزهای اصلیِ نام‌گذاری‌شده را به‌عنوان نقطه‌ی مرجع می‌گیریم.
  const namedPoints = safe.walls
    .filter((wall) => wall.name && points[wall.from] && points[wall.to])
    .flatMap((wall) => [points[wall.from], points[wall.to]])
  const referencePoints = namedPoints.length >= 2 ? namedPoints : points
  const interiorReference = referencePoints.reduce(
    (acc, point) => ({ x: acc.x + point.x / referencePoints.length, y: acc.y + point.y / referencePoints.length }),
    { x: 0, y: 0 },
  )
  safe.walls.forEach((wall, index) => {
    let a = points[wall.from]
    let b = points[wall.to]
    let host = null
    if (wall.hostWall) {
      host = frames.get(wall.hostWall) || null
      if (!host) {
        const hostStored = safe.walls.find((candidate) => candidate.id === wall.hostWall && !candidate.hostWall)
        if (hostStored) {
          const ha = points[hostStored.from]
          const hb = points[hostStored.to]
          const hdx = hb.x - ha.x
          const hdy = hb.y - ha.y
          const hlen = Math.hypot(hdx, hdy) || 1
          host = { from: { ...ha }, dir: { x: hdx / hlen, y: hdy / hlen }, inward: { x: hdy / hlen, y: -hdx / hlen }, length: hlen }
        }
      }
      if (!host) return
      const start = Math.min(Math.max(0, wall.startGap || 0), Math.max(0, host.length - MIN_WALL_LENGTH))
      const length = Math.min(Math.max(MIN_WALL_LENGTH, wall.segmentLength || MIN_WALL_LENGTH), Math.max(MIN_WALL_LENGTH, host.length - start))
      a = { x: host.from.x + host.dir.x * start, y: host.from.y + host.dir.y * start }
      b = { x: a.x + host.dir.x * length, y: a.y + host.dir.y * length }
    }
    if (!a || !b) return
    const dx = b.x - a.x
    const dy = b.y - a.y
    const length = Math.hypot(dx, dy)
    if (!(length > 1)) return
    const dir = { x: dx / length, y: dy / length }
    // نرمال داخلی: اول با آزمون هندسی تعیین می‌شود (کدام طرف خط دیوار داخل چندضلعی است)،
    // چون فقط به شکل واقعی اتاق وابسته است و به ترتیب نقطه‌ها یا جهت کشیدن دیوار حساس نیست.
    // اگر آزمون دو پهلو یکسان شد (اتاق باز یا چندضلعی بسته‌ی نامعتبر)، روش دورگردش به کار می‌رود.
    const edge = cycleEdgeOf(points, wall)
    let inward = { x: dir.y, y: -dir.x }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const eps = Math.min(30, Math.max(5, length / 4))
    const probePlus = { x: mid.x + inward.x * eps, y: mid.y + inward.y * eps }
    const probeMinus = { x: mid.x - inward.x * eps, y: mid.y - inward.y * eps }
    const plusInside = closed && points.length >= 3 ? pointInPolygon(points, probePlus) : false
    const minusInside = closed && points.length >= 3 ? pointInPolygon(points, probeMinus) : false
    if (plusInside && !minusInside) {
      inward = { x: inward.x * flip, y: inward.y * flip }
    } else if (minusInside && !plusInside) {
      inward = { x: -inward.x * flip, y: -inward.y * flip }
    } else if (!closed) {
      const toReference = { x: interiorReference.x - mid.x, y: interiorReference.y - mid.y }
      if (toReference.x * inward.x + toReference.y * inward.y < 0) inward = { x: -inward.x, y: -inward.y }
      inward = { x: inward.x * flip, y: inward.y * flip }
    } else if (edge) {
      const c = points[edge.start]
      const d = points[(edge.start + 1) % points.length]
      const ex = d.x - c.x
      const ey = d.y - c.y
      const el = Math.hypot(ex, ey) || 1
      inward = { x: (ey / el) * orientSign * flip, y: (-ex / el) * orientSign * flip }
    } else if (flip < 0) {
      inward = { x: -inward.x, y: -inward.y }
    }
    // بیشترین فاصله‌ی داخل اتاق از خط دیوار (برای محدودکردن setback)
    let maxDepth = 0
    points.forEach((p) => {
      maxDepth = Math.max(maxDepth, (p.x - a.x) * inward.x + (p.y - a.y) * inward.y)
    })
    const frame = {
      id: wall.id,
      name: wall.name || '',
      label: wallDirectionLabel(wall.id) || wall.name || `دیوار ${index + 1}`,
      index,
      from: { ...a },
      to: { ...b },
      length,
      dir,
      inward,
      // زاویه روی صفحه (y به پایین): درجه، ۰ = به سمت راست
      angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      thickness: Math.max(0, Number(wall.thickness) || 0),
      maxDepth: Math.max(0, maxDepth),
      reversed: Boolean(edge && edge.reversed),
    }
    frame.independent = Boolean(wall.hostWall)
    frame.hostWall = wall.hostWall || null
    frame.startGap = wall.hostWall ? Math.max(0, Number(wall.startGap) || 0) : 0
    frame.segmentLength = wall.hostWall ? length : null
    walls.push(frame)
    byId[frame.id] = frame
    frames.set(frame.id, frame)
  })
  const W = Math.max(0, bounds.maxX - bounds.minX)
  const D = Math.max(0, bounds.maxY - bounds.minY)
  return {
    room: safe,
    points,
    closed,
    area: Math.abs(areaSigned),
    bounds: { ...bounds, W, D, cx: (bounds.minX + bounds.maxX) / 2, cy: (bounds.minY + bounds.maxY) / 2 },
    walls,
    byId,
  }
}

// طول دیوارها به شکل نقشه‌ی {wallId: length} — همان ساختار قدیمی layout.walls
// تا همه‌ی کدهایی که طول دیوار را از layout.walls می‌خوانند کار کنند.
export function wallLengthMap(room) {
  const geo = roomGeometry(room)
  const map = {}
  geo.walls.forEach((w) => {
    map[w.id] = Math.round(w.length)
  })
  return map
}

// چیدمان با دیوارهای هم‌گام‌شده با اتاق (همه‌ی ویرایش‌های اتاق باید از این عبور کنند)
export function withSyncedWalls(layout) {
  if (!layout) return layout
  const room = normalizeRoom(layout)
  return { ...layout, room, walls: wallLengthMap(room) }
}

// نام استاندارد جهات در تمام نماها باید یکی باشد تا «روبه‌رو» در نقشه و سه‌بعدی همان دیوار باشد.
export const STANDARD_WALL_LABELS = { front: 'روبه‌رو', back: 'پشت', right: 'راست', left: 'چپ' }
export function wallDirectionLabel(id) {
  return STANDARD_WALL_LABELS[id] || ''
}

// فهرست دیوارها برای منوها و حلقه‌ها: [{ id, label }] به ترتیب ذخیره‌شده
export function wallsOf(layout) {
  return roomGeometry(normalizeRoom(layout)).walls.map((w) => ({ id: w.id, label: w.label, name: w.name }))
}

// دستگاه محلی یک دیوار؛ اگر نبود، اولین دیوار اتاق
export function wallFrame(layout, wallId) {
  const geo = roomGeometry(normalizeRoom(layout))
  return geo.byId[wallId] || geo.walls[0] || null
}

// جعبه‌ی محیطی اتاق
export function roomBounds(layout) {
  return roomGeometry(normalizeRoom(layout)).bounds
}

// نقطه‌ی نقشه از مختصات محلی دیوار: offset روی راستای دیوار، depth به سمت داخل
export function pointFromWall(frame, offset, depth = 0) {
  return {
    x: frame.from.x + frame.dir.x * offset + frame.inward.x * depth,
    y: frame.from.y + frame.dir.y * offset + frame.inward.y * depth,
  }
}

// چهار گوشه‌ی مستطیل یک ماژول روی نقشه (برای رسم و بررسی برخورد)
export function placementCorners(frame, left, width, depthFrom = 0, depthTo = 0) {
  return [
    pointFromWall(frame, left, depthFrom),
    pointFromWall(frame, left + width, depthFrom),
    pointFromWall(frame, left + width, depthTo),
    pointFromWall(frame, left, depthTo),
  ]
}

// نزدیک‌ترین نقطه‌ی یک مختصات به سطح داخلی دیوار (خط مرجع دیوار).
// این projection برای preview و ثبت دیوار آزاد مشترک است تا مختصات نمایش‌داده‌شده
// دقیقاً همان مختصاتی باشد که با کلیک ذخیره می‌شود.
export function projectPointToWall(frame, target, minRatio = 0.04, maxRatio = 0.96) {
  if (!frame || !target) return null
  const dx = frame.to.x - frame.from.x
  const dy = frame.to.y - frame.from.y
  const length2 = dx * dx + dy * dy || 1
  const rawRatio = ((target.x - frame.from.x) * dx + (target.y - frame.from.y) * dy) / length2
  const ratio = Math.max(minRatio, Math.min(maxRatio, rawRatio))
  return {
    x: frame.from.x + ratio * dx,
    y: frame.from.y + ratio * dy,
    wallId: frame.id,
    offset: ratio * Math.sqrt(length2),
  }
}

const normalizedColumn = (column, frame) => ({
  id: String(column.id || uid('column')),
  wall: String(column.wall || frame?.id || ''),
  offset: Math.max(0, Math.min(Number(frame?.length || Infinity), num(column.offset, 0))),
  width: Math.max(1, num(column.width, 300)),
  depth: Math.max(1, num(column.depth, 200)),
  elevation: Math.max(0, num(column.elevation, 0)),
  height: Math.max(1, num(column.height, 2700)),
  name: column.name || 'ستون',
})

export function addColumn(input, wallId, options = {}) {
  const room = toRoom(input)
  const frame = roomGeometry(room).byId[wallId]
  if (!frame) return room
  const column = normalizedColumn({ ...options, wall: wallId }, frame)
  column.offset = Math.max(0, Math.min(Math.max(0, frame.length - column.width), column.offset))
  room.columns.push(column)
  return room
}

export function updateColumn(input, columnId, patch = {}) {
  const room = toRoom(input)
  const index = room.columns.findIndex((column) => column.id === columnId)
  if (index < 0) return room
  const current = room.columns[index]
  const frame = roomGeometry(room).byId[patch.wall || current.wall]
  if (!frame) return room
  const next = normalizedColumn({ ...current, ...patch, wall: frame.id }, frame)
  next.offset = Math.max(0, Math.min(Math.max(0, frame.length - next.width), next.offset))
  room.columns[index] = next
  return room
}

export function removeColumn(input, columnId) {
  const room = toRoom(input)
  room.columns = room.columns.filter((column) => column.id !== columnId)
  return room
}


// ---------- ویرایش اتاق (همه خروجی تازه برمی‌گردانند، بدون دست‌زدن به ورودی) ----------
const cloneRoom = (room) => ({
  points: room.points.map((p) => ({ ...p })),
  walls: room.walls.map((w) => ({ ...w })),
  closed: room.closed !== false,
  flip: Boolean(room.flip),
  columns: (room.columns || []).map((column) => ({ ...column })),
})
const round = (v) => Math.round(v)
const toRoom = (input) => cloneRoom(normalizeRoom({ room: input }))

// دیواری که به نقطه‌ی index می‌رسد (برای پیدا کردن دیوار بعدی در زنجیره)
export function wallInto(room, pointIndex) {
  return room.walls.find((w) => w.to === pointIndex && w.from !== pointIndex) || null
}
export function wallOutOf(room, pointIndex) {
  return room.walls.find((w) => w.from === pointIndex && w.to !== pointIndex) || null
}

// افزودن نقطه‌ی تازه به انتهای زنجیره (کشیدن دیوار با کلیک روی نقشه)
export function appendPoint(input, { x, y }) {
  const room = toRoom(input)
  if (room.closed) return room
  const index = room.points.length
  const point = { id: uid('pt'), x: round(x), y: round(y) }
  room.points.push(point)
  if (index > 0) {
    room.walls.push({ id: uid('w'), name: '', from: index - 1, to: index, thickness: DEFAULT_WALL_THICKNESS })
  }
  return room
}

// افزودن یک دیوار آزاد با دو نقطه؛ اگر نقطه‌ی کلیک‌شده از قبل وجود داشته باشد،
// همان نقطه دوباره استفاده می‌شود تا اتصال هندسی واقعی بماند، نه دو نقطه‌ی هم‌مختصات.
export function addFreeWall(input, start, end) {
  const room = toRoom(input)
  const pointIndex = (point) => {
    const index = Number.isInteger(point && point.pointIndex) ? point.pointIndex : -1
    return index >= 0 && index < room.points.length ? index : null
  }
  const addPoint = (point) => {
    const existing = pointIndex(point)
    if (existing !== null) return existing
    const index = room.points.length
    room.points.push({ id: uid('pt'), x: round(point.x), y: round(point.y) })
    return index
  }
  const from = addPoint(start)
  const to = addPoint(end)
  if (from === to) return room
  room.walls.push({ id: uid('w'), name: '', from, to, thickness: DEFAULT_WALL_THICKNESS })
  room.closed = false
  return room
}

// بستن اتاق: دیوار آخرین نقطه تا نقطه‌ی اول اضافه می‌شود
export function closeRoom(input) {
  const room = toRoom(input)
  if (room.closed || room.points.length < 3) return room
  const last = room.points.length - 1
  room.walls.push({ id: uid('w'), name: '', from: last, to: 0, thickness: DEFAULT_WALL_THICKNESS })
  room.closed = true
  return room
}

// باز کردن اتاق: دیوار بسته‌کننده حذف می‌شود تا انتهای زنجیره ادامه پیدا کند
export function openRoom(input) {
  const room = toRoom(input)
  if (!room.closed) return room
  const last = room.points.length - 1
  room.walls = room.walls.filter((w) => !(w.from === last && w.to === 0) && !(w.from === 0 && w.to === last))
  room.closed = false
  return room
}

// جابه‌جایی موازی یک دیوار: هر دو رأس با یک بردار جابه‌جا می‌شوند؛
// چون رأس‌ها مشترک‌اند، دیوارهای متصل طول و زاویه‌ی تازه را خودکار می‌گیرند.
// گوشه‌ی ضخامت دیوار با تقاطع لبه‌های بیرونی ساخته می‌شود؛ خط مرجع هر دیوار
// همان لبه‌ی داخلی است و ضخامت کامل به سمت بیرون اتاق می‌رود.
function intersectLines(a, b, c, d) {
  const abx = b.x - a.x
  const aby = b.y - a.y
  const cdx = d.x - c.x
  const cdy = d.y - c.y
  const cross = abx * cdy - aby * cdx
  if (Math.abs(cross) < 1e-7) return null
  const t = ((c.x - a.x) * cdy - (c.y - a.y) * cdx) / cross
  return { x: a.x + abx * t, y: a.y + aby * t }
}

export function wallBandPoints(wall, walls = []) {
  const thickness = Math.max(0, Number(wall.thickness) || 0)
  if (!thickness) return null
  const outward = { x: -wall.inward.x, y: -wall.inward.y }
  const shifted = (point, frame) => ({
    x: point.x - frame.inward.x * (Number(frame.thickness) || thickness),
    y: point.y - frame.inward.y * (Number(frame.thickness) || thickness),
  })
  const corner = (point, endpoint) => {
    const adjacent = walls.find((candidate) => candidate.id !== wall.id && (candidate.from.id === point.id || candidate.to.id === point.id))
    if (!adjacent) return { x: point.x + outward.x * thickness, y: point.y + outward.y * thickness }
    const currentA = endpoint === 'from' ? wall.from : wall.to
    const currentB = endpoint === 'from' ? wall.to : wall.from
    const currentLineA = shifted(currentA, wall)
    const currentLineB = shifted(currentB, wall)
    const adjacentA = adjacent.from
    const adjacentB = adjacent.to
    const adjacentLineA = shifted(adjacentA, adjacent)
    const adjacentLineB = shifted(adjacentB, adjacent)
    return intersectLines(currentLineA, currentLineB, adjacentLineA, adjacentLineB) || { x: point.x + outward.x * thickness, y: point.y + outward.y * thickness }
  }
  return [corner(wall.from, 'from'), corner(wall.to, 'to'), { ...wall.to }, { ...wall.from }]
}

function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

function onSegment(a, b, p, eps = 1e-7) {
  return Math.abs(cross(a, b, p)) <= eps
    && p.x >= Math.min(a.x, b.x) - eps && p.x <= Math.max(a.x, b.x) + eps
    && p.y >= Math.min(a.y, b.y) - eps && p.y <= Math.max(a.y, b.y) + eps
}

function isEndpointConnection(a, b, c, d, tolerance = 120) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  const ex = c.x - a.x
  const ey = c.y - a.y
  const fx = d.x - a.x
  const fy = d.y - a.y
  const parallel = Math.abs(dx * (d.y - c.y) - dy * (d.x - c.x)) <= length * 1e-7
  if (parallel) {
    const cAlong = (ex * dx + ey * dy) / length
    const dAlong = (fx * dx + fy * dy) / length
    const overlap = Math.min(length, Math.max(cAlong, dAlong)) - Math.max(0, Math.min(cAlong, dAlong))
    if (overlap > tolerance) return false
  }
  return Math.min(
    Math.hypot(a.x - c.x, a.y - c.y),
    Math.hypot(a.x - d.x, a.y - d.y),
    Math.hypot(b.x - c.x, b.y - c.y),
    Math.hypot(b.x - d.x, b.y - d.y),
  ) <= tolerance
}

function segmentsTouch(a, b, c, d) {
  const ab1 = cross(a, b, c)
  const ab2 = cross(a, b, d)
  const cd1 = cross(c, d, a)
  const cd2 = cross(c, d, b)
  const properCross = ((ab1 > 1e-7 && ab2 < -1e-7) || (ab1 < -1e-7 && ab2 > 1e-7))
    && ((cd1 > 1e-7 && cd2 < -1e-7) || (cd1 < -1e-7 && cd2 > 1e-7))
  if (properCross) return !isEndpointConnection(a, b, c, d)
  return (onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b))
    && !isEndpointConnection(a, b, c, d)
}

function shareEndpoint(a, b) {
  return a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to
}

function pointSegmentDistance(point, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  if (!(length2 > 0)) return Math.hypot(point.x - a.x, point.y - a.y)
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2))
  return Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t))
}

// در نقشه‌های قدیمی ممکن است اتصال برگشت به دیوار اصلی با شناسه‌ی نقطه ثبت نشده باشد؛
// این‌جا اتصال نزدیک endpoint به خط یک دیوار اصلی را هم تشخیص می‌دهیم.
function attachedMainWall(room, wall, endpointKey, tolerance = 120) {
  const point = room.points[wall[endpointKey]]
  if (!point) return null
  for (const candidate of room.walls) {
    if (candidate.id === wall.id) continue
    const a = room.points[candidate.from]
    const b = room.points[candidate.to]
    if (!a || !b || pointSegmentDistance(point, a, b) > tolerance) continue
    return { wall: candidate, point }
  }
  return null
}

export function isAttachedReturnWall(input, wallId) {
  return connectedWalls(input, wallId).length > 0
}

const PRIMARY_WALL_IDS = new Set(['front', 'back', 'right', 'left'])

export function connectedWalls(input, wallId) {
  const room = toRoom(input)
  const wall = room.walls.find((candidate) => candidate.id === wallId)
  if (!wall || PRIMARY_WALL_IDS.has(wall.id)) return []
  const result = []
  ;['from', 'to'].forEach((endpointKey) => {
    const attached = attachedMainWall(room, wall, endpointKey)
    if (!attached) return
    const index = room.walls.findIndex((candidate) => candidate.id === attached.wall.id)
    result.push({
      wallId: attached.wall.id,
      endpointKey,
      label: attached.wall.name || `دیوار ${index + 1}`,
    })
  })
  return result.filter((item, index, list) => list.findIndex((other) => other.wallId === item.wallId) === index)
}

export function resizeAttachedWall(input, wallId, length, movingWallId) {
  const source = toRoom(input)
  const wall = source.walls.find((candidate) => candidate.id === wallId)
  const links = connectedWalls(source, wallId)
  const moving = links.find((item) => item.wallId === movingWallId)
  const fixed = links.find((item) => item.wallId !== movingWallId)
  if (!wall || !moving || !fixed) return setWallLength(source, wallId, length)
  const movingPoint = source.points[wall[moving.endpointKey]]
  const fixedPoint = source.points[wall[fixed.endpointKey]]
  const distance = Math.hypot(movingPoint.x - fixedPoint.x, movingPoint.y - fixedPoint.y) || 1
  const target = Math.max(10, round(length))
  const ux = (movingPoint.x - fixedPoint.x) / distance
  const uy = (movingPoint.y - fixedPoint.y) / distance
  const desired = { x: round(fixedPoint.x + ux * target), y: round(fixedPoint.y + uy * target) }
  const selectedWall = source.walls.find((item) => item.id === movingWallId)
  if (!selectedWall) return source
  const selectedA = source.points[selectedWall.from]
  const selectedB = source.points[selectedWall.to]
  const selectedDx = selectedB.x - selectedA.x
  const selectedDy = selectedB.y - selectedA.y
  const selectedLength2 = selectedDx * selectedDx + selectedDy * selectedDy || 1
  const projectionT = ((movingPoint.x - selectedA.x) * selectedDx + (movingPoint.y - selectedA.y) * selectedDy) / selectedLength2
  const linePoint = { x: selectedA.x + selectedDx * projectionT, y: selectedA.y + selectedDy * projectionT }
  const dx = desired.x - linePoint.x
  const dy = desired.y - linePoint.y
  const candidate = toRoom(source)
  const mover = candidate.walls.find((item) => item.id === movingWallId)
  if (!mover) return source
  const movedIndices = new Set([mover.from, mover.to])
  movedIndices.forEach((index) => {
    candidate.points[index] = {
      ...candidate.points[index],
      x: round(candidate.points[index].x + dx),
      y: round(candidate.points[index].y + dy),
    }
  })
  const targetIndex = wall[moving.endpointKey]
  if (!movedIndices.has(targetIndex)) {
    candidate.points[targetIndex] = {
      ...candidate.points[targetIndex],
      x: desired.x,
      y: desired.y,
    }
  }
  return isWallChangeValid(source, candidate, movingWallId) ? candidate : source
}

function wallSide(wall, room, point) {
  const from = room.points[wall.from]
  const to = room.points[wall.to]
  return cross(from, to, point)
}

function wallOrderIsValid(source, candidate, movedWallId) {
  const movedSource = source.walls.find((wall) => wall.id === movedWallId)
  const movedCandidate = candidate.walls.find((wall) => wall.id === movedWallId)
  if (!movedSource || !movedCandidate) return false
  const sourceMid = {
    x: (source.points[movedSource.from].x + source.points[movedSource.to].x) / 2,
    y: (source.points[movedSource.from].y + source.points[movedSource.to].y) / 2,
  }
  const candidateMid = {
    x: (candidate.points[movedCandidate.from].x + candidate.points[movedCandidate.to].x) / 2,
    y: (candidate.points[movedCandidate.from].y + candidate.points[movedCandidate.to].y) / 2,
  }
  return source.walls.every((other) => {
    if (other.id === movedWallId || shareEndpoint(movedSource, other) || other.hostWall) return true
    const before = wallSide(other, source, sourceMid)
    const after = wallSide(other, candidate, candidateMid)
    return Math.abs(before) < 1e-7 || Math.abs(after) < 1e-7 || Math.sign(before) === Math.sign(after)
  })
}

function isWallChangeValid(source, candidate, wallId) {
  const moved = candidate.walls.find((wall) => wall.id === wallId && !wall.hostWall)
  if (!moved || !candidate.points[moved.from] || !candidate.points[moved.to]) return false
  const movedA = candidate.points[moved.from]
  const movedB = candidate.points[moved.to]
  if (Math.hypot(movedB.x - movedA.x, movedB.y - movedA.y) < MIN_WALL_LENGTH) return false

  // فقط برخوردهای مربوط به دیوار در حال ویرایش مهم‌اند؛ اتاق‌های باز ممکن است
  // از قبل چند دیوار مستقل داشته باشند که با هم تداخل قدیمی دارند.
  const others = candidate.walls.filter((wall) => wall.id !== wallId && !wall.hostWall && candidate.points[wall.from] && candidate.points[wall.to])
  for (const other of others) {
    if (shareEndpoint(moved, other)) continue
    const otherA = candidate.points[other.from]
    const otherB = candidate.points[other.to]
    if (segmentsTouch(movedA, movedB, otherA, otherB)) return false
  }

  const geo = roomGeometry(candidate)
  const movedFrame = geo.byId[wallId]
  if (!movedFrame) return false
  const movedBand = wallBandPoints(movedFrame, geo.walls)
  if (movedBand) {
    for (const other of geo.walls) {
      if (other.id === wallId || other.independent) continue
      const stored = candidate.walls.find((wall) => wall.id === other.id)
      if (stored && (shareEndpoint(moved, stored) || isEndpointConnection(movedA, movedB, candidate.points[stored.from], candidate.points[stored.to], 120))) continue
      // برگشت متصل به دیوار اصلی مجاز است در محل اتصال، نوار ضخامت همان دیوار را لمس کند.
      const attachedIds = new Set(
        ['from', 'to']
          .map((endpointKey) => attachedMainWall(candidate, moved, endpointKey)?.wall.id)
          .filter(Boolean),
      )
      if (attachedIds.has(other.id)) continue
      const otherBand = wallBandPoints(other, geo.walls)
      if (otherBand && polygonsOverlap(movedBand, otherBand, 0.5)) return false
    }
  }
  // دیوارهای اضافه‌شده‌ی متصل می‌توانند با جابه‌جایی یکی از دیوارهای کناری،
  // ترتیب دور اتاق را تغییر دهند؛ اتصال‌ها و برخوردهای واقعی بالاتر بررسی شده‌اند.
  return !source.closed || connectedWalls(source, wallId).length > 0 || wallOrderIsValid(source, candidate, wallId)
}

function constrainWallChange(source, wallId, buildCandidate) {
  const full = buildCandidate(1)
  if (isWallChangeValid(source, full, wallId)) return full
  let low = 0
  let high = 1
  for (let i = 0; i < 20; i += 1) {
    const middle = (low + high) / 2
    const candidate = buildCandidate(middle)
    if (isWallChangeValid(source, candidate, wallId)) low = middle
    else high = middle
  }
  return buildCandidate(low)
}

export function moveWallParallel(input, wallId, { dx = 0, dy = 0 } = {}) {
  const source = toRoom(input)
  const wall = source.walls.find((candidate) => candidate.id === wallId && !candidate.hostWall)
  if (!wall) return source
  const requestedX = Number(dx) || 0
  const requestedY = Number(dy) || 0
  if (!requestedX && !requestedY) return source
  const moved = new Set([wall.from, wall.to])
  const candidateAt = (ratio) => {
    const room = toRoom(source)
    moved.forEach((index) => {
      const point = room.points[index]
      room.points[index] = { ...point, x: round(point.x + requestedX * ratio), y: round(point.y + requestedY * ratio) }
    })
    return room
  }
  return constrainWallChange(source, wallId, candidateAt)
}

// جابه‌جایی یک نقطه (همه‌ی دیوارهای متصل با آن جابه‌جا می‌شوند)
export function movePoint(input, index, { x, y }) {
  const room = toRoom(input)
  if (!room.points[index]) return room
  room.points[index] = { ...room.points[index], x: round(x), y: round(y) }
  return room
}

// حذف نقطه: دو دیوار متصل حذف و دیوار جایگزین بین همسایه‌ها ساخته می‌شود
export function removePoint(input, index) {
  const room = toRoom(input)
  if (room.points.length <= 2 || !room.points[index]) return room
  const count = room.points.length
  const touching = room.walls.filter((w) => w.to === index || w.from === index)
  const keep = room.walls.filter((w) => !(w.to === index || w.from === index))
  const prev = (index - 1 + count) % count
  const next = (index + 1) % count
  const reindex = (i) => (i > index ? i - 1 : i)
  const walls = keep.map((w) => ({ ...w, from: reindex(w.from), to: reindex(w.to) }))
  if (touching.length >= 2 || room.closed) {
    const from = reindex(prev)
    const to = reindex(next)
    const thickness = touching[0] ? touching[0].thickness : DEFAULT_WALL_THICKNESS
    if (from !== to) walls.push({ id: touching[0].id, name: touching[0].name || '', from, to, thickness })
  }
  const points = room.points.filter((_, i) => i !== index)
  return { points, walls, closed: room.closed, flip: room.flip, columns: room.columns }
}

// شکافتن یک دیوار با نقطه‌ی تازه (افزودن گوشه در هر محل دیوار)
export function insertPointOnWall(input, wallId, t = 0.5) {
  const room = toRoom(input)
  const idx = room.walls.findIndex((w) => w.id === wallId)
  if (idx < 0) return room
  const wall = room.walls[idx]
  const a = room.points[wall.from]
  const b = room.points[wall.to]
  const ratio = Math.min(0.9, Math.max(0.1, Number(t) || 0.5))
  const point = { id: uid('pt'), x: round(a.x + (b.x - a.x) * ratio), y: round(a.y + (b.y - a.y) * ratio) }
  const count = room.points.length
  // نقطه باید در جای درست زنجیره بنشیند، وگرنه چندضلعی خودش را قطع می‌کند و نرمال
  // بعضی دیوارها برعکس می‌شود. اگر دیوار روی یال دورگردش نبود (اتاق باز یا داده‌ی خراب)،
  // مثل قبل به انتهای فهرست اضافه می‌شود.
  const forward = (wall.from + 1) % count === wall.to
  const backward = (wall.to + 1) % count === wall.from
  let pos = count
  if (forward || backward) {
    const start = forward ? wall.from : wall.to
    pos = start === count - 1 ? count : start + 1
  }
  const points = [...room.points]
  points.splice(pos, 0, point)
  const shift = (i) => (i >= pos ? i + 1 : i)
  const walls = room.walls.map((w) => ({ ...w, from: shift(w.from), to: shift(w.to) }))
  walls.splice(
    idx,
    1,
    { ...walls[idx] },
    { id: uid('w'), name: '', from: pos, to: walls[idx].to, thickness: wall.thickness },
  )
  walls[idx].to = pos
  return { points, walls, closed: room.closed, flip: room.flip, columns: room.columns }
}

// تغییر طول یک دیوار: نقطه‌ی `to` روی همان راستا جابه‌جا می‌شود (دیوارهای همسایه هم تغییر می‌کنند)
export function setWallLength(input, wallId, length) {
  const source = toRoom(input)
  const wall = source.walls.find((w) => w.id === wallId)
  if (!wall) return source
  if (wall.hostWall) return setIndependentWall(source, wallId, { length })

  // برگشت‌های قدیمی ممکن است با نقطه‌ی نزدیک (نه همان شناسه) به دیوار اصلی وصل باشند.
  // در این حالت سر متصل به ابتدای برگشت ثابت می‌ماند و سر دیگر روی دیوار اصلی حرکت می‌کند.
  const attachedTo = attachedMainWall(source, wall, 'to')
  const attachedFrom = attachedMainWall(source, wall, 'from')
  const attached = attachedTo || attachedFrom
  if (attached) {
    const fixedKey = attachedTo ? 'from' : 'to'
    const movingKey = attachedTo ? 'to' : 'from'
    const fixed = source.points[wall[fixedKey]]
    const lineA = source.points[attached.wall.from]
    const lineB = source.points[attached.wall.to]
    const lx = lineB.x - lineA.x
    const ly = lineB.y - lineA.y
    const lineLength = Math.hypot(lx, ly) || 1
    const ux = lx / lineLength
    const uy = ly / lineLength
    const projection = ((fixed.x - lineA.x) * ux + (fixed.y - lineA.y) * uy)
    const base = { x: lineA.x + ux * projection, y: lineA.y + uy * projection }
    const perpendicular = Math.hypot(fixed.x - base.x, fixed.y - base.y)
    const requested = Math.max(10, round(length))
    if (requested < perpendicular) return source
    // سمتی را انتخاب کن که ادامه‌ی طبیعی برگشت باشد: از endpoint ثابت و دور از سر دیگر دیوار ۹.
    const fixedOnWall = wall[fixedKey] === wall.from ? attached.wall.to : attached.wall.from
    const other = source.points[fixedOnWall]
    const current = source.points[wall[movingKey]]
    const currentAlong = (current.x - base.x) * ux + (current.y - base.y) * uy
    const otherAlong = (other.x - base.x) * ux + (other.y - base.y) * uy
    const sign = Math.abs(currentAlong) > 1 ? Math.sign(currentAlong) : (otherAlong >= 0 ? -1 : 1)
    const lineAAlong = (lineA.x - base.x) * ux + (lineA.y - base.y) * uy
    const lineBAlong = (lineB.x - base.x) * ux + (lineB.y - base.y) * uy
    const maxAlong = sign > 0 ? Math.max(lineAAlong, lineBAlong) : Math.abs(Math.min(lineAAlong, lineBAlong))
    const availableAlong = Math.max(0, maxAlong)
    const requestedAlong = Math.sqrt(Math.max(0, requested * requested - perpendicular * perpendicular))
    const along = Math.min(requestedAlong, availableAlong)
    const target = Math.sqrt(perpendicular * perpendicular + along * along)
    const candidateAt = (ratio) => {
      const room = toRoom(source)
      const nextLength = perpendicular + (target - perpendicular) * ratio
      const nextAlong = Math.sqrt(Math.max(0, nextLength * nextLength - perpendicular * perpendicular))
      room.points[wall[movingKey]] = {
        ...room.points[wall[movingKey]],
        x: round(base.x + ux * nextAlong * sign),
        y: round(base.y + uy * nextAlong * sign),
      }
      return room
    }
    return candidateAt(1)
  }

  const a = source.points[wall.from]
  const b = source.points[wall.to]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const current = Math.hypot(dx, dy) || 1
  const target = Math.max(MIN_WALL_LENGTH, round(length))
  return constrainWallChange(source, wallId, (ratio) => {
    const room = toRoom(source)
    const nextLength = current + (target - current) * ratio
    room.points[wall.to] = { ...b, x: round(a.x + (dx / current) * nextLength), y: round(a.y + (dy / current) * nextLength) }
    return room
  })
}

// زاویه‌ی مطلق دیوار (نسبت به محور x صفحه، درجه؛ مثبت = چرخش ساعت‌گرد چون y به پایین است).
// دیوار حول وسط خودش می‌چرخد تا جای دیوار تقریباً سر جایش بماند؛ دو دیوار همسایه خودشان را
// با نقطه‌های مشترک تطبیق می‌دهند.
export function setWallAngle(input, wallId, degrees) {
  const source = toRoom(input)
  const wall = source.walls.find((w) => w.id === wallId)
  if (!wall) return source
  const a = source.points[wall.from]
  const b = source.points[wall.to]
  const length = Math.hypot(b.x - a.x, b.y - a.y) || MIN_WALL_LENGTH
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const currentAngle = Math.atan2(b.y - a.y, b.x - a.x)
  const targetAngle = (Number(degrees) || 0) * (Math.PI / 180)
  return constrainWallChange(source, wallId, (ratio) => {
    const rad = currentAngle + (targetAngle - currentAngle) * ratio
    const hx = (Math.cos(rad) * length) / 2
    const hy = (Math.sin(rad) * length) / 2
    const room = toRoom(source)
    room.points[wall.from] = { ...a, x: round(mx - hx), y: round(my - hy) }
    room.points[wall.to] = { ...b, x: round(mx + hx), y: round(my + hy) }
    return room
  })
}

// چرخاندن دیوار به اندازه‌ی delta درجه حول نقطه‌ی شروع آن
export function turnWall(input, wallId, deltaDegrees) {
  const room = toRoom(input)
  const wall = room.walls.find((w) => w.id === wallId)
  if (!wall) return room
  const a = room.points[wall.from]
  const b = room.points[wall.to]
  const current = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  return setWallAngle(room, wallId, current + (Number(deltaDegrees) || 0))
}

// جابه‌جایی کل اتاق یا یک نقطه در صفحه (برای کشیدن با ماوس: x/y به میلی‌متر)
export function translateRoom(input, dx, dy) {
  const room = toRoom(input)
  room.points = room.points.map((p) => ({ ...p, x: round(p.x + dx), y: round(p.y + dy) }))
  return room
}

// برگرداندن جهت داخل/بیرون (برای اتاق باز که سمت داخلی‌اش اشتباه افتاده)
export function flipRoomSide(input) {
  const room = toRoom(input)
  room.flip = !room.flip
  return room
}

// ساخت دیوار مستقل روی یک ضلع مادر؛ این دیوار نقاط اتاق را جابه‌جا نمی‌کند.
export function addIndependentWall(input, hostWall, options = {}) {
  const room = toRoom(input)
  const host = room.walls.find((wall) => wall.id === hostWall && !wall.hostWall)
  if (!host) return room
  const hostPoint = room.points[host.from]
  const hostEnd = room.points[host.to]
  const hostLength = Math.hypot(hostEnd.x - hostPoint.x, hostEnd.y - hostPoint.y)
  const startGap = Math.min(Math.max(0, round(options.startGap || 0)), Math.max(0, hostLength - MIN_WALL_LENGTH))
  const length = Math.min(Math.max(MIN_WALL_LENGTH, round(options.length || hostLength - startGap)), Math.max(MIN_WALL_LENGTH, hostLength - startGap))
  room.walls.push({
    id: uid('w'),
    name: options.name || 'دیوار مستقل',
    from: host.from,
    to: host.to,
    thickness: Math.max(0, round(options.thickness ?? host.thickness ?? DEFAULT_WALL_THICKNESS)),
    hostWall,
    startGap,
    segmentLength: length,
  })
  return room
}

export function setIndependentWall(input, wallId, patch = {}) {
  const room = toRoom(input)
  const index = room.walls.findIndex((wall) => wall.id === wallId && wall.hostWall)
  if (index < 0) return room
  const wall = { ...room.walls[index] }
  const host = room.walls.find((candidate) => candidate.id === wall.hostWall && !candidate.hostWall)
  if (!host) return room
  const a = room.points[host.from]
  const b = room.points[host.to]
  const hostLength = Math.hypot(b.x - a.x, b.y - a.y)
  const nextStart = patch.startGap === undefined ? wall.startGap : Number(patch.startGap)
  const startGap = Math.min(Math.max(0, round(nextStart)), Math.max(0, hostLength - MIN_WALL_LENGTH))
  const nextLength = patch.length === undefined ? wall.segmentLength : Number(patch.length)
  const length = Math.min(Math.max(MIN_WALL_LENGTH, round(nextLength)), Math.max(MIN_WALL_LENGTH, hostLength - startGap))
  room.walls[index] = { ...wall, startGap, segmentLength: length }
  return room
}

// ویژگی‌های ساده‌ی دیوار: نام، ضخامت و برعکس‌کردن جهت (مبدأ offset از سر دیگر)
export function updateWall(input, wallId, patch = {}) {
  const room = toRoom(input)
  const idx = room.walls.findIndex((w) => w.id === wallId)
  if (idx < 0) return room
  const wall = { ...room.walls[idx] }
  if (patch.name !== undefined) wall.name = String(patch.name || '').slice(0, 40)
  if (patch.thickness !== undefined) wall.thickness = Math.max(0, round(patch.thickness))
  if (patch.reverse) {
    const from = wall.from
    wall.from = wall.to
    wall.to = from
  }
  room.walls[idx] = wall
  return room
}

// پاک‌سازی: دیوارهای بی‌طول و نقطه‌های تکراری حذف می‌شوند و گرنه هندسه معنا ندارد
export function tidyRoom(input) {
  const room = toRoom(input)
  const points = room.points.map((p) => ({ ...p }))
  const walls = room.walls.filter((w) => {
    const a = points[w.from]
    const b = points[w.to]
    return a && b && Math.hypot(b.x - a.x, b.y - a.y) > 10
  })
  return { points, walls, closed: room.closed, flip: room.flip, columns: room.columns }
}

// برخورد دو چندضلعی محدب با آزمون محور جداکننده (SAT).
// true یعنی مساحت مشترک دارند؛ لمس لبه (تا eps میلی‌متر) برخورد حساب نمی‌شود.
export function polygonsOverlap(a, b, eps = 1) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length < 3 || b.length < 3) return false
  const axes = []
  const collect = (poly) => {
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i]
      const q = poly[(i + 1) % poly.length]
      const ex = q.x - p.x
      const ey = q.y - p.y
      const len = Math.hypot(ex, ey) || 1
      axes.push({ x: -ey / len, y: ex / len })
    }
  }
  collect(a)
  collect(b)
  for (const axis of axes) {
    let amin = Infinity
    let amax = -Infinity
    let bmin = Infinity
    let bmax = -Infinity
    a.forEach((p) => {
      const d = p.x * axis.x + p.y * axis.y
      amin = Math.min(amin, d)
      amax = Math.max(amax, d)
    })
    b.forEach((p) => {
      const d = p.x * axis.x + p.y * axis.y
      bmin = Math.min(bmin, d)
      bmax = Math.max(bmax, d)
    })
    if (amax - eps <= bmin || bmax - eps <= amin) return false
  }
  return true
}
