import * as THREE from 'three'
import { leftEdge, plinthLift } from './layout.js'
import { wallSpace } from './scene3d.js'

// پل رفت‌وبرگشت با اسکچ‌آپ:
// ۱) خروجی JSON مدل (هر یونیت با گروه/قطعه‌ها و مختصات محلی) برای اسکریپت Ruby اسکچ‌آپ
// ۲) خواندن فایل تغییرات اسکچ‌آپ و نشاندن هندسه‌ی دستی روی همان یونیت در چیدمان
// ۳) تصویر دوبعدی (نمای جلو) از هندسه‌ی دستی برای نقشه‌های چیدمان
//
// دستگاه مختصات محلی هر یونیت (همان دستگاه لایه‌بندی سه‌بعدی):
//   u: روی طول دیوار از لبه‌ی چپ یونیت، v: ارتفاع از کف یونیت (شامل پاخور)، w: عمق از دیوار به سمت اتاق
export const SKETCHUP_FORMAT = 'chideman-sketchup'
export const SKETCHUP_EDITS_FORMAT = 'chideman-sketchup-edits'
export const SKETCHUP_FORMAT_VERSION = 1
const MAX_VERTS_PER_MESH = 240000
const MAX_TRIS_PER_MESH = 120000

const round = (v, digits = 2) => {
  const n = Number(v)
  if (!Number.isFinite(n)) return 0
  const k = 10 ** digits
  return Math.round(n * k) / k
}

// رنگ ورودی (رشته‌ی #rrggbb یا آرایه‌ی ۰..۱ / ۰..۲۵۵) → رشته‌ی #rrggbb
export function normalizeColor(input) {
  if (typeof input === 'string') {
    const s = input.trim()
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase()
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase()
    }
    return '#cccccc'
  }
  if (Array.isArray(input) && input.length >= 3) {
    let [r, g, b] = input.map(Number)
    if (![r, g, b].every(Number.isFinite)) return '#cccccc'
    if (r <= 1 && g <= 1 && b <= 1) {
      r *= 255
      g *= 255
      b *= 255
    }
    const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
    return `#${h(r)}${h(g)}${h(b)}`
  }
  return '#cccccc'
}

// آیا این یونیت هندسه‌ی دستی (اصلاح‌شده در اسکچ‌آپ) دارد؟
export function hasCustomGeometry(placement) {
  return Boolean(
    placement &&
      placement.customGeometry &&
      Array.isArray(placement.customGeometry.pieces) &&
      placement.customGeometry.pieces.some(
        (pc) => pc && Array.isArray(pc.meshes) && pc.meshes.some((m) => m && Array.isArray(m.triangles) && m.triangles.length >= 3),
      ),
  )
}

// دستگاه محلی یونیت: مبدأ در (لبه‌ی چپ، کف یونیت، خط دیوار) و محورها در دنیای سه‌بعدی (Y بالا)
export function unitFrame(layout, placement) {
  const space = wallSpace(layout, placement.wall)
  const wallLength = (layout.walls && layout.walls[placement.wall]) || (space ? space.length : 0)
  const left = leftEdge(placement, wallLength)
  const sw = space && space.sw ? space.sw : 1
  const y0 = (Number(placement.elevation) || 0) + plinthLift(placement.moduleId, layout.plinth)
  const theta = space ? space.theta : 0
  const originWall = space ? space.origin : { x: 0, z: 0 }
  const wallM = new THREE.Matrix4().makeRotationY(theta)
  wallM.setPosition(originWall.x, 0, originWall.z)
  const frameM = wallM.clone().multiply(new THREE.Matrix4().makeTranslation(left, y0, 0))
  const origin = new THREE.Vector3(left, y0, 0).applyMatrix4(wallM)
  const ax = new THREE.Vector3(1, 0, 0).transformDirection(wallM)
  const ay = new THREE.Vector3(0, 1, 0).transformDirection(wallM)
  const az = new THREE.Vector3(0, 0, sw).transformDirection(wallM)
  const inv = frameM.clone().invert()
  return { inv, origin, ax, ay, az, sw, left, y0 }
}

function placementName(placement, names) {
  return (names && names[placement.id]) || placement.name || placement.id
}

// ساخت مدل قابل نوشتن برای اسکچ‌آپ از صحنه‌ی سه‌بعدی ساخته‌شده (buildScene)
export function buildSketchupModel(layout, root, { title = 'model', names = {} } = {}) {
  root.updateMatrixWorld(true)
  const byId = new Map((layout.placements || []).map((p) => [p.id, p]))
  const frames = new Map()
  const units = new Map()
  const p = new THREE.Vector3()

  root.traverse((obj) => {
    if (!obj.isMesh || obj.visible === false || !obj.geometry) return
    let hiddenParent = false
    obj.traverseAncestors((a) => {
      if (a.visible === false) hiddenParent = true
    })
    if (hiddenParent) return
    if (obj.material && obj.material.transparent) return
    const placementId = obj.userData.placementId
    if (!placementId) return
    const placement = byId.get(placementId)
    if (!placement) return
    // یونیتی که هندسه‌ی دستی دارد از همان داده‌ی ذخیره‌شده صادر می‌شود (پایین‌تر)، نه از صحنه
    if (hasCustomGeometry(placement)) return
    if (!frames.has(placementId)) frames.set(placementId, unitFrame(layout, placement))
    const frame = frames.get(placementId)
    if (!units.has(placementId)) {
      units.set(placementId, {
        id: placementId,
        name: placementName(placement, names),
        origin: [round(frame.origin.x, 1), round(frame.origin.y, 1), round(frame.origin.z, 1)],
        axes: [
          [round(frame.ax.x, 6), round(frame.ax.y, 6), round(frame.ax.z, 6)],
          [round(frame.ay.x, 6), round(frame.ay.y, 6), round(frame.ay.z, 6)],
          [round(frame.az.x, 6), round(frame.az.y, 6), round(frame.az.z, 6)],
        ],
        pieces: new Map(),
      })
    }
    const unit = units.get(placementId)

    // نام قطعه: پیشوند «نام یونیت · » برداشته می‌شود تا داخل گروه یونیت تمیز باشد
    const fullName = obj.userData.name ? String(obj.userData.name) : ''
    const prefix = `${placement.name} · `
    let pieceName = fullName.startsWith(prefix) ? fullName.slice(prefix.length) : fullName
    pieceName = pieceName.trim() || 'قطعه'
    const pieceKey = obj.userData.pieceKey || `name:${pieceName}`
    if (!unit.pieces.has(pieceKey)) unit.pieces.set(pieceKey, { name: pieceName, meshes: new Map() })
    const piece = unit.pieces.get(pieceKey)

    const color = obj.material && obj.material.color ? `#${obj.material.color.getHexString()}` : '#cccccc'
    if (!piece.meshes.has(color)) piece.meshes.set(color, { color, vertexMap: new Map(), vertices: [], triangles: [] })
    const meshData = piece.meshes.get(color)

    const geometry = obj.geometry
    const position = geometry.getAttribute('position')
    if (!position || position.count === 0) return
    const index = geometry.index
    const count = index ? index.count : position.count
    const triCount = Math.floor(count / 3)
    if (triCount < 1) return
    if (meshData.triangles.length / 3 + triCount > MAX_TRIS_PER_MESH) return

    const localIndex = new Map()
    const vertIndex = (i) => {
      if (localIndex.has(i)) return localIndex.get(i)
      p.fromBufferAttribute(position, i).applyMatrix4(obj.matrixWorld).applyMatrix4(frame.inv)
      const u = round(p.x, 2)
      const v = round(p.y, 2)
      const w = round(frame.sw * p.z, 2)
      const key = `${u}|${v}|${w}`
      let idx = meshData.vertexMap.get(key)
      if (idx === undefined) {
        idx = meshData.vertices.length / 3
        if ((idx + 1) * 3 > MAX_VERTS_PER_MESH) return -1
        meshData.vertexMap.set(key, idx)
        meshData.vertices.push(u, v, w)
      }
      localIndex.set(i, idx)
      return idx
    }
    for (let t = 0; t + 2 < count; t += 3) {
      const a = vertIndex(index ? index.getX(t) : t)
      const b = vertIndex(index ? index.getX(t + 1) : t + 1)
      const c = vertIndex(index ? index.getX(t + 2) : t + 2)
      if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue
      meshData.triangles.push(a, b, c)
    }
  })

  const frameOf = (placementId) => {
    if (!frames.has(placementId)) frames.set(placementId, unitFrame(layout, byId.get(placementId)))
    return frames.get(placementId)
  }
  const frameInfo = (frame) => ({
    origin: [round(frame.origin.x, 1), round(frame.origin.y, 1), round(frame.origin.z, 1)],
    axes: [
      [round(frame.ax.x, 6), round(frame.ax.y, 6), round(frame.ax.z, 6)],
      [round(frame.ay.x, 6), round(frame.ay.y, 6), round(frame.ay.z, 6)],
      [round(frame.az.x, 6), round(frame.az.y, 6), round(frame.az.z, 6)],
    ],
  })

  const unitList = (layout.placements || [])
    .map((pl) => {
      if (hasCustomGeometry(pl)) {
        const pieces = uniquePieceNames(piecesForExport(pl.customGeometry.pieces))
        if (!pieces.length) return null
        const info = frameInfo(frameOf(pl.id))
        return { id: pl.id, name: placementName(pl, names), origin: info.origin, axes: info.axes, pieces }
      }
      const unit = units.get(pl.id)
      if (!unit) return null
      const pieces = uniquePieceNames(
        [...unit.pieces.values()]
          .map((pc) => ({
            name: pc.name,
            meshes: [...pc.meshes.values()]
              .filter((m) => m.triangles.length >= 3)
              .map((m) => ({ color: m.color, vertices: m.vertices, faces: mergeTrianglesToFaces(m.vertices, m.triangles) })),
          }))
          .filter((pc) => pc.meshes.length > 0),
      )
      return { id: unit.id, name: unit.name, origin: unit.origin, axes: unit.axes, pieces }
    })
    .filter((u) => u && u.pieces.length > 0)

  return {
    format: SKETCHUP_FORMAT,
    version: SKETCHUP_FORMAT_VERSION,
    title,
    unit: 'mm',
    createdAt: new Date().toISOString(),
    units: unitList,
  }
}

// قطعه‌های هندسه‌ی دستی برای صدور دوباره (همیشه faces دارند؛ اگر قدیمی بود از triangles ساخته می‌شود)
function piecesForExport(pieces) {
  return (Array.isArray(pieces) ? pieces : [])
    .map((pc) => ({
      name: (pc && pc.name) || 'قطعه',
      meshes: (Array.isArray(pc && pc.meshes) ? pc.meshes : [])
        .map((m) => {
          const verts = Array.isArray(m && m.vertices) ? m.vertices : []
          let faces = Array.isArray(m && m.faces) ? m.faces.filter((f) => Array.isArray(f) && f.length >= 3) : []
          if (!faces.length) {
            const t = Array.isArray(m && m.triangles) ? m.triangles : []
            faces = []
            for (let i = 0; i + 2 < t.length; i += 3) faces.push([t[i], t[i + 1], t[i + 2]])
          }
          return { color: normalizeColor(m && m.color), vertices: verts, faces }
        })
        .filter((m) => m.faces.length > 0 && m.vertices.length >= 9),
    }))
    .filter((pc) => pc.meshes.length > 0)
}

// نام قطعه‌های هم‌نام یک یونیت شماره می‌خورد («بغل کشو سمت چپ ۱»، «... ۲») تا در Outliner
// اسکچ‌آپ جدا باشند و در export/import قاطی نشوند (مثل کشوها که چند قطعه‌ی هم‌نام دارند).
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const faNum = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)])
function uniquePieceNames(pieces) {
  const list = Array.isArray(pieces) ? pieces : []
  const totals = new Map()
  list.forEach((pc) => {
    const name = (pc && pc.name) || 'قطعه'
    totals.set(name, (totals.get(name) || 0) + 1)
  })
  const seen = new Map()
  return list.map((pc) => {
    const name = (pc && pc.name) || 'قطعه'
    if (totals.get(name) <= 1) return pc
    const k = (seen.get(name) || 0) + 1
    seen.set(name, k)
    return { ...pc, name: `${name} ${faNum(k)}` }
  })
}

// مثلث‌های یک مش را به وجه‌های چندضلعی (مثلث یا چهارضلعی) برمی‌گرداند تا در اسکچ‌آپ
// هر ورق یک وجه مستطیلی باشد، نه دو مثلث با قطر دیده‌شدنی. دو مثلث هم‌صفحه که یک ضلع
// مشترک دارند و با هم چهارضلعی محدب می‌سازند، یک وجه ۴ضلعی می‌شوند.
export function mergeTrianglesToFaces(vertices, tris) {
  const pos = (i) => [vertices[i * 3], vertices[i * 3 + 1], vertices[i * 3 + 2]]
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const triList = []
  for (let i = 0; i + 2 < tris.length; i += 3) triList.push([tris[i], tris[i + 1], tris[i + 2]])
  const n = triList.length
  const used = new Array(n).fill(false)
  const edgeOwner = new Map()
  for (let i = 0; i < n; i++) {
    const [a, b, c] = triList[i]
    edgeOwner.set(`${a}>${b}`, i)
    edgeOwner.set(`${b}>${c}`, i)
    edgeOwner.set(`${c}>${a}`, i)
  }
  const faces = []
  for (let i = 0; i < n; i++) {
    if (used[i]) continue
    const t = triList[i]
    const p = t.map(pos)
    const nrm = cross(sub(p[1], p[0]), sub(p[2], p[0]))
    const len = Math.hypot(nrm[0], nrm[1], nrm[2])
    if (len < 1e-9) {
      used[i] = true
      faces.push(t)
      continue
    }
    const unitN = [nrm[0] / len, nrm[1] / len, nrm[2] / len]
    let merged = null
    let mergedWith = -1
    for (let e = 0; e < 3 && !merged; e++) {
      const u = t[e]
      const v = t[(e + 1) % 3]
      const w = t[(e + 2) % 3]
      const j = edgeOwner.get(`${v}>${u}`)
      if (j === undefined || j === i || used[j]) continue
      const t2 = triList[j]
      const p2 = t2.map(pos)
      const n2 = cross(sub(p2[1], p2[0]), sub(p2[2], p2[0]))
      const len2 = Math.hypot(n2[0], n2[1], n2[2])
      if (len2 < 1e-9) continue
      if (dot(unitN, [n2[0] / len2, n2[1] / len2, n2[2] / len2]) < 0.999) continue
      // هم‌صفحه‌بودن: فاصله‌ی رأس‌های مثلث دوم از صفحه‌ی مثلث اول
      if (p2.some((pt) => Math.abs(dot(sub(pt, p[0]), unitN)) > 1e-3)) continue
      // مثلث دوم باید ضلع v→u را داشته باشد: (v, u, x)
      const idx = t2.findIndex((k, ki) => k === v && t2[(ki + 1) % 3] === u)
      if (idx < 0) continue
      const x = t2[(idx + 2) % 3]
      if (x === undefined || x === w) continue
      // چندضلعی حاصل از حذف ضلع مشترک: u → x → v → w (پادساعت‌گرد)
      const quad = [u, x, v, w]
      const qp = quad.map(pos)
      let convex = true
      for (let k = 0; k < 4; k++) {
        const cur = qp[k]
        const next = qp[(k + 1) % 4]
        const prev = qp[(k + 3) % 4]
        const c = dot(cross(sub(cur, prev), sub(next, cur)), unitN)
        if (c <= 1e-6) {
          convex = false
          break
        }
      }
      if (!convex) continue
      merged = quad
      mergedWith = j
    }
    used[i] = true
    if (merged) {
      if (mergedWith >= 0) used[mergedWith] = true
      faces.push(merged)
    } else {
      faces.push(t)
    }
  }
  return faces
}

export function sketchupModelJson(model) {
  return JSON.stringify(model)
}

function cleanMesh(m) {
  if (!m || typeof m !== 'object') return null
  const rawVerts = Array.isArray(m.vertices) ? m.vertices : []
  if (rawVerts.length < 9) return null
  const verts = rawVerts.map(Number)
  if (!verts.every(Number.isFinite) || verts.length / 3 > MAX_VERTS_PER_MESH) return null
  const count = Math.floor(verts.length / 3)
  const validPoly = (pl) => {
    if (!Array.isArray(pl) || pl.length < 3 || pl.length > 64) return false
    const seen = new Set()
    for (const raw of pl) {
      const k = Number(raw)
      if (!Number.isFinite(k)) return false
      const n = Math.trunc(k)
      if (n < 0 || n >= count || seen.has(n)) return false
      seen.add(n)
    }
    return true
  }
  // وجه‌های چندضلعی (مثل مستطیل ۴ضلعی که اسکچ‌آپ از آن می‌سازد)
  const faces = []
  ;(Array.isArray(m.faces) ? m.faces : []).forEach((pl) => {
    if (faces.length < MAX_TRIS_PER_MESH && validPoly(pl)) faces.push(pl.map((k) => Math.trunc(Number(k))))
  })
  // مثلث‌ها: اگر فرستنده داده باشد همان، وگرنه از وجه‌ها (چندضلعی‌های محدب)
  const triangles = []
  const rawTris = Array.isArray(m.triangles) ? m.triangles : []
  for (let i = 0; i + 2 < rawTris.length && triangles.length / 3 < MAX_TRIS_PER_MESH; i += 3) {
    const a = Math.trunc(Number(rawTris[i]))
    const b = Math.trunc(Number(rawTris[i + 1]))
    const c = Math.trunc(Number(rawTris[i + 2]))
    if (!(a >= 0 && b >= 0 && c >= 0 && a < count && b < count && c < count)) continue
    if (a === b || b === c || a === c) continue
    triangles.push(a, b, c)
  }
  if (!faces.length && triangles.length >= 3) {
    for (let i = 0; i + 2 < triangles.length; i += 3) faces.push([triangles[i], triangles[i + 1], triangles[i + 2]])
  }
  if (!triangles.length && faces.length) {
    faces.forEach((pl) => {
      for (let k = 1; k + 1 < pl.length && triangles.length / 3 < MAX_TRIS_PER_MESH; k++) triangles.push(pl[0], pl[k], pl[k + 1])
    })
  }
  if (!faces.length || !triangles.length) return null
  return {
    color: normalizeColor(m.color),
    vertices: verts.map((v) => round(v, 2)),
    faces,
    triangles,
  }
}

// خواندن خروجی تغییرات اسکچ‌آپ (JSON). ساختار معتبر: { format, units:[{id, pieces:[{name, meshes:[...]}]}] }
export function parseSketchupEdits(text) {
  let data
  try {
    data = JSON.parse(String(text == null ? '' : text))
  } catch {
    throw new Error('فایل JSON معتبر نیست.')
  }
  if (!data || typeof data !== 'object' || (data.format !== SKETCHUP_EDITS_FORMAT && data.format !== SKETCHUP_FORMAT)) {
    throw new Error('این فایل، خروجی تغییرات اسکچ‌آپِ چیدمان نیست (format ناشناخته).')
  }
  const units = []
  ;(Array.isArray(data.units) ? data.units : []).forEach((u) => {
    if (!u || typeof u.id !== 'string' || !u.id) return
    const pieces = []
    ;(Array.isArray(u.pieces) ? u.pieces : []).forEach((pc, pi) => {
      if (!pc || typeof pc !== 'object') return
      const name = String(pc.name || `قطعه ${pi + 1}`).trim() || `قطعه ${pi + 1}`
      const meshes = (Array.isArray(pc.meshes) ? pc.meshes : []).map(cleanMesh).filter(Boolean)
      if (meshes.length) pieces.push({ name, meshes })
    })
    if (pieces.length) units.push({ id: u.id, name: u.name ? String(u.name) : '', pieces })
  })
  if (!units.length) throw new Error('در این فایل هندسه‌ی معتبری برای هیچ یونیتی پیدا نشد.')
  return { format: SKETCHUP_EDITS_FORMAT, version: SKETCHUP_FORMAT_VERSION, units }
}

// امضای هندسی یک یونیت، مستقل از مثلث‌بندی و گروه‌بندی مش‌ها:
// همه‌ی مثلث‌های همه‌ی مش‌ها (از triangles یا fan روی faces) با رأس‌های چسبیده (۰٫۱mm)
// کنار هم در نظر گرفته می‌شوند و به «پچ‌های هم‌صفحه‌ی متصلِ هم‌رنگ» گروه می‌شوند؛ امضای هر
// پچ = رنگ + صفحه‌اش (نرمال و فاصله) + مجموعه‌ی مختصات رأس‌هایش. پس مثلث‌بندی متفاوت،
// وجه ۴ضلعی به‌جای دو مثلث، یا ادغام/جدا کردن قطعه‌ها/مش‌ها امضا را عوض نمی‌کند؛ ولی
// تغییر شکل واقعی (قوس، جابه‌جایی رأس، حذف/اضافه‌شدن وجه) امضا را عوض می‌کند.
export function unitSignature(unit) {
  const weldMap = new Map()
  const keys = []
  const coordOf = []
  const weldPoint = (x, y, z) => {
    if (![x, y, z].every(Number.isFinite)) return -1
    const key = `${Math.round(x * 10)}|${Math.round(y * 10)}|${Math.round(z * 10)}`
    let idx = weldMap.get(key)
    if (idx === undefined) {
      idx = keys.length
      weldMap.set(key, idx)
      keys.push(key)
      coordOf.push([x, y, z])
    }
    return idx
  }
  const triList = []
  const triColor = []
  ;((unit && unit.pieces) || []).forEach((pc) => {
    ;((pc && pc.meshes) || []).forEach((m) => {
      const verts = Array.isArray(m && m.vertices) ? m.vertices : []
      if (verts.length < 9) return
      const color = normalizeColor(m && m.color)
      const weldIdx = (i) => weldPoint(verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2])
      const addTri = (a, b, c) => {
        const ia = weldIdx(a)
        const ib = weldIdx(b)
        const ic = weldIdx(c)
        if (ia < 0 || ib < 0 || ic < 0 || ia === ib || ib === ic || ia === ic) return
        triList.push([ia, ib, ic])
        triColor.push(color)
      }
      const tris = Array.isArray(m && m.triangles) ? m.triangles : []
      if (tris.length >= 3) {
        for (let i = 0; i + 2 < tris.length; i += 3) addTri(tris[i], tris[i + 1], tris[i + 2])
      } else {
        ;(Array.isArray(m && m.faces) ? m.faces : []).forEach((f) => {
          if (!Array.isArray(f) || f.length < 3) return
          for (let k = 1; k + 1 < f.length; k++) addTri(f[0], f[k], f[k + 1])
        })
      }
    })
  })
  const n = triList.length
  if (!n) return ''
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const normals = []
  const valid = []
  for (let t = 0; t < n; t++) {
    const [a, b, c] = triList[t]
    const pa = coordOf[a]
    const pb = coordOf[b]
    const pc = coordOf[c]
    const nrm = cross(sub(pb, pa), sub(pc, pa))
    const len = Math.hypot(nrm[0], nrm[1], nrm[2])
    if (len < 1e-9) {
      valid.push(false)
      normals.push(null)
      continue
    }
    valid.push(true)
    normals.push([nrm[0] / len, nrm[1] / len, nrm[2] / len])
  }
  const edgeMap = new Map()
  for (let t = 0; t < n; t++) {
    if (!valid[t]) continue
    const [a, b, c] = triList[t]
    ;[
      [a, b],
      [b, c],
      [c, a],
    ].forEach(([u, v]) => {
      const key = u < v ? `${u}|${v}` : `${v}|${u}`
      if (!edgeMap.has(key)) edgeMap.set(key, [])
      edgeMap.get(key).push(t)
    })
  }
  const parent = Array.from({ length: n }, (_, i) => i)
  const find = (x) => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]]
      x = parent[x]
    }
    return x
  }
  const union = (a, b) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent[rb] = ra
  }
  const coplanar = (t1, t2) => {
    if (triColor[t1] !== triColor[t2]) return false
    const n1 = normals[t1]
    const n2 = normals[t2]
    if (Math.abs(dot(n1, n2)) < 0.999) return false
    const p0 = coordOf[triList[t1][0]]
    return triList[t2].every((idx) => Math.abs(dot(sub(coordOf[idx], p0), n1)) <= 0.05)
  }
  edgeMap.forEach((list) => {
    if (list.length < 2) return
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (valid[list[i]] && valid[list[j]] && coplanar(list[i], list[j])) union(list[i], list[j])
      }
    }
  })
  const groups = new Map()
  for (let t = 0; t < n; t++) {
    if (!valid[t]) continue
    const r = find(t)
    if (!groups.has(r)) groups.set(r, [])
    groups.get(r).push(t)
  }
  const patchKeys = []
  groups.forEach((list) => {
    const t0 = list[0]
    const [ia] = triList[t0]
    const pa = coordOf[ia]
    let nx = normals[t0][0]
    let ny = normals[t0][1]
    let nz = normals[t0][2]
    let off = nx * pa[0] + ny * pa[1] + nz * pa[2]
    // علامت نرمال یکسان‌سازی می‌شود: اولین مؤلفه‌ی غیرصفر مثبت
    const flip = nx < -1e-9 || (Math.abs(nx) <= 1e-9 && (ny < -1e-9 || (Math.abs(ny) <= 1e-9 && nz < 0)))
    if (flip) {
      nx = -nx
      ny = -ny
      nz = -nz
      off = -off
    }
    const planeKey = `${Math.round(nx * 1000)}|${Math.round(ny * 1000)}|${Math.round(nz * 1000)}|${Math.round(off * 10)}`
    const set = new Set()
    list.forEach((t) => triList[t].forEach((i) => set.add(keys[i])))
    patchKeys.push(`${triColor[t0]}|${planeKey}[${[...set].sort().join(',')}]`)
  })
  patchKeys.sort()
  return patchKeys.join('~')
}

// نگاشت شناسه‌ی یونیت → امضای هندسی (از خروجی مدل یا مستقیم از صحنه)
export function modelSignatures(model) {
  const map = new Map()
  if (model instanceof Map) return model
  ;((model && model.units) || []).forEach((u) => {
    if (u && u.id) map.set(u.id, unitSignature(u))
  })
  return map
}

// نشاندن هندسه‌ی اسکچ‌آپ روی همان یونیت‌ها (با شناسه‌ی placement) در چیدمان.
// baseline: خروجی مدلی که پیش‌تر به اسکچ‌آپ داده شده (هندسه‌ی فعلی چیدمان)؛ هر یونیتی که
// هندسه‌اش دقیقاً همان baseline باشد «بدون تغییر» می‌ماند و به هندسه‌ی دستی تبدیل نمی‌شود.
export function applySketchupEdits(layout, edits, { baseline = null } = {}) {
  if (!layout || !Array.isArray(layout.placements)) return { layout, applied: [], unchanged: [], skipped: [] }
  const byId = new Map((edits && Array.isArray(edits.units) ? edits.units : []).map((u) => [u.id, u]))
  const baselineSig = baseline ? modelSignatures(baseline) : null
  const applied = []
  const unchanged = []
  const skipped = []
  const seen = new Set()
  const placements = layout.placements.map((p) => {
    const u = byId.get(p.id)
    if (!u) return p
    seen.add(p.id)
    if (baselineSig && baselineSig.has(p.id) && baselineSig.get(p.id) === unitSignature(u)) {
      unchanged.push({ id: p.id, name: p.name })
      return p
    }
    applied.push({ id: p.id, name: p.name, pieces: u.pieces.length })
    return {
      ...p,
      customGeometry: {
        source: 'sketchup',
        updatedAt: new Date().toISOString(),
        name: u.name || p.name,
        pieces: u.pieces,
      },
    }
  })
  ;(edits && Array.isArray(edits.units) ? edits.units : []).forEach((u) => {
    if (!seen.has(u.id)) skipped.push(u.id)
  })
  return { layout: repairLegacyCustomGrooves({ ...layout, placements }), applied, unchanged, skipped }
}

// اصلاح هندسه‌ی دستی قدیمی: خروجی نسخه‌ی قبل از اصلاح «شیار روی دیوارهای قرینه» شیار بغل/کف را
// به‌جای پشت، نزدیک جلوی پنل داشت (w = D−inset−width و D−inset). اگر پنل هندسه‌ی دستی فقط همین
// چهار صفحه‌ی عمق را داشته باشد (۰، دو صفحه‌ی شیار، D) و هر دو صفحه‌ی داخلی نزدیک جلو باشند،
// شیار را قرینه می‌کنیم تا پشت پنل (۰، inset، inset+width، D) بنشیند. اگر هندسه ویرایش دیگری
// داشته باشد دست نمی‌زنیم.
const GROOVED_PANEL_NAMES = new Set(['بغل چپ', 'بغل راست', 'کف'])
const roundW = (v) => Math.round(Number(v) * 10) / 10
export function repairLegacyCustomGrooves(layout) {
  if (!layout || !Array.isArray(layout.placements)) return layout
  let changed = false
  const placements = layout.placements.map((p) => {
    const pieces = p && p.customGeometry && p.customGeometry.pieces
    const D = Number(p && p.depth) || 0
    if (!Array.isArray(pieces) || !pieces.length || !(D > 0)) return p
    let pChanged = false
    const nextPieces = pieces.map((pc) => {
      const name = String((pc && pc.name) || '').trim()
      if (!GROOVED_PANEL_NAMES.has(name) || !Array.isArray(pc.meshes)) return pc
      let pcChanged = false
      const nextMeshes = pc.meshes.map((m) => {
        const verts = m && Array.isArray(m.vertices) ? m.vertices : null
        if (!verts || verts.length < 24) return m
        const uniq = [...new Set(verts.filter((_, i) => i % 3 === 2).map(roundW))].sort((a, b) => a - b)
        if (uniq.length !== 4) return m
        const [a, b, c, d] = uniq
        if (Math.abs(a) > 1 || Math.abs(d - D) > 1) return m
        // الگوی قدیمی: هر دو صفحه‌ی شیار نزدیک جلوی پنل‌اند (نصف جلوتر از D/2)
        if (!(b > D / 2 && c > D / 2)) return m
        const map = new Map([
          [a, a],
          [b, roundW(D - c)],
          [c, roundW(D - b)],
          [d, d],
        ])
        const vertices = verts.slice()
        for (let i = 2; i < vertices.length; i += 3) {
          const w = roundW(vertices[i])
          if (map.has(w)) vertices[i] = map.get(w)
        }
        pcChanged = true
        return { ...m, vertices }
      })
      if (!pcChanged) return pc
      pChanged = true
      return { ...pc, meshes: nextMeshes }
    })
    if (!pChanged) return p
    changed = true
    return { ...p, customGeometry: { ...p.customGeometry, pieces: nextPieces } }
  })
  return changed ? { ...layout, placements } : layout
}

export function removeCustomGeometry(layout, placementId) {
  if (!layout || !Array.isArray(layout.placements)) return layout
  return {
    ...layout,
    placements: layout.placements.map((p) => {
      if (p.id !== placementId || !p.customGeometry) return p
      const { customGeometry: _removed, ...rest } = p
      return rest
    }),
  }
}

// فهرست یونیت‌هایی که هندسه‌ی دستی اسکچ‌آپ دارند
export function customGeometryUnits(layout) {
  return (layout && Array.isArray(layout.placements) ? layout.placements : [])
    .filter((p) => hasCustomGeometry(p))
    .map((p) => ({
      id: p.id,
      name: p.name,
      updatedAt: p.customGeometry.updatedAt || '',
      triangles: p.customGeometry.pieces.reduce(
        (sum, pc) => sum + pc.meshes.reduce((s, m) => s + Math.floor((m.triangles || []).length / 3), 0),
        0,
      ),
    }))
}

// تصویر دوبعدی نمای جلو از هندسه‌ی دستی (مختصات محلی u,v):
// مثلث‌ها از دور به نزدیک مرتب می‌شوند (نقاشی بدون z-buffer). برای خط دور، همه‌ی مثلث‌ها
// در صفحه‌ی دوبعدی هم‌جهت (CCW) در نظر گرفته می‌شوند؛ لبه‌های داخلی هر سطح دو بار در جهت
// مخالف پیموده می‌شوند و حذف می‌شوند، ولی لبه‌های مرزی (خط دور قوس و مرز قطعات) می‌مانند.
export function frontProjection(pieces) {
  const triangles = []
  const edgeNet = new Map()
  const weld = (u, v) => `${Math.round(u * 10)}|${Math.round(v * 10)}`
  ;(Array.isArray(pieces) ? pieces : []).forEach((piece) => {
    ;(piece && Array.isArray(piece.meshes) ? piece.meshes : []).forEach((mesh) => {
      const v = Array.isArray(mesh.vertices) ? mesh.vertices : []
      const t = Array.isArray(mesh.triangles) ? mesh.triangles : []
      const color = normalizeColor(mesh.color)
      for (let i = 0; i + 2 < t.length; i += 3) {
        const ia = t[i] * 3
        const ib = t[i + 1] * 3
        const ic = t[i + 2] * 3
        if (ic + 2 >= v.length) continue
        const a = [v[ia], v[ia + 1], v[ia + 2]]
        const b = [v[ib], v[ib + 1], v[ib + 2]]
        const c = [v[ic], v[ic + 1], v[ic + 2]]
        if (![a[0], a[1], b[0], b[1], c[0], c[1]].every(Number.isFinite)) continue
        const area2 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if (Math.abs(area2) < 1e-6) continue // مثلث عمود بر صفحه‌ی نما (لبه‌ای) در تصویر خط است
        triangles.push({
          depth: (a[2] + b[2] + c[2]) / 3,
          color,
          pts: [
            [a[0], a[1]],
            [b[0], b[1]],
            [c[0], c[1]],
          ],
        })
        // جهت مثلث در صفحه‌ی نما یکسان‌سازی می‌شود تا لبه‌های مشترک داخلی حذف شوند
        const pts = area2 > 0 ? [a, b, c] : [a, c, b]
        const keys = [weld(pts[0][0], pts[0][1]), weld(pts[1][0], pts[1][1]), weld(pts[2][0], pts[2][1])]
        const pairs = [
          [0, 1],
          [1, 2],
          [2, 0],
        ]
        pairs.forEach(([x, y]) => {
          const k1 = keys[x]
          const k2 = keys[y]
          const forward = k1 < k2
          const key = forward ? `${k1}#${k2}` : `${k2}#${k1}`
          let e = edgeNet.get(key)
          if (!e) {
            const p1 = forward ? pts[x] : pts[y]
            const p2 = forward ? pts[y] : pts[x]
            e = { net: 0, a: [round(p1[0], 2), round(p1[1], 2)], b: [round(p2[0], 2), round(p2[1], 2)] }
            edgeNet.set(key, e)
          }
          e.net += forward ? 1 : -1
        })
      }
    })
  })
  triangles.sort((p, q) => p.depth - q.depth)
  const edges = []
  edgeNet.forEach((e) => {
    if (e.net !== 0) edges.push([e.a[0], e.a[1], e.b[0], e.b[1]])
  })
  return { triangles, edges }
}

// دانلود یک فایل متنی (JSON/اسکریپت) در مرورگر/الکترون؛ خروجی: اندازه‌ی فایل (بایت)
export function downloadTextFile(filename, text, mime = 'application/json') {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return blob.size
}
