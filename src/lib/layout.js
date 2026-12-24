import { MODULES, boxInsertDef, boxInsertTopDef } from './modules.js'
import { curveInfo } from './curve.js'
import { DEFAULT_TIES } from './storage.js'
import {
  wallsOf,
  wallFrame,
  roomGeometry,
  normalizeRoom,
  defaultRoom,
  withSyncedWalls,
  placementCorners,
  polygonsOverlap,
  polygonArea,
  pointInPolygon,
  DEFAULT_WALL_THICKNESS,
} from './room.js'

// اتاق: دیوارها ممکن است هر زاویه‌ای داشته باشند (lib/room.js). WALLS فقط نام مستطیل کلاسیک است
// و برای اتاق‌های ترسیم‌شده از wallsOf(layout) استفاده کنید.
export const WALLS = [
  { id: 'front', label: 'جلو' },
  { id: 'back', label: 'پشت' },
  { id: 'right', label: 'راست' },
  { id: 'left', label: 'چپ' },
]

export {
  wallsOf,
  wallFrame,
  roomGeometry,
  normalizeRoom,
  defaultRoom,
  withSyncedWalls,
  placementCorners,
  polygonsOverlap,
  polygonArea,
  DEFAULT_WALL_THICKNESS,
}

// کابینت‌های ۳ در فضای بین دو برگشت: عرض از طول دیوار ۹ و ضخامت دیوارهای ۸ و ۱۰ محاسبه می‌شود.
// این قاعده فقط روی دو placement نام‌گذاری‌شده‌ی سناریوی برگشت اعمال می‌شود.
export function fitReturnCabinetSpans(layout) {
  // کابینت‌های شماره ۳ در یک اتاق بسته، فقط شماره‌ی عادی ماژول هستند؛
  // منطق کشیده‌شدن بین دو برگشت فقط برای دیوارهای داخلیِ اتاق باز معتبر است.
  if (!layout || !layout.room || layout.room.closed !== false || !Array.isArray(layout.room.walls)) return layout
  const targetWallIds = new Set(
    layout.placements
      .filter((p) => p.name === 'کابینت زمینی ۳' || p.name === 'کابینت هوایی ۳')
      .map((p) => p.wall),
  )
  if (!targetWallIds.size) return layout
  const room = normalizeRoom(layout)
  const frames = roomGeometry(room).walls
  const placements = layout.placements.map((placement) => {
    if (!targetWallIds.has(placement.wall)) return placement
    const index = frames.findIndex((frame) => frame.id === placement.wall)
    if (index <= 0 || index >= frames.length - 1) return placement
    const wall = frames[index]
    const leftWall = frames[index - 1]
    const rightWall = frames[index + 1]
    const leftExtension = Math.max(0, Number(leftWall.thickness) || 0)
    const rightExtension = Math.max(0, Number(rightWall.thickness) || 0)
    return {
      ...placement,
      offset: -leftExtension,
      width: Math.round(wall.length + leftExtension + rightExtension),
    }
  })
  return { ...layout, placements }
}

// چیدمانِ هم‌گام با اتاق: طول دیوارها از هندسه‌ی فعلی اتاق بازسازی می‌شود و قاعده‌ی
// کابینت‌های برگشتی هم اعمال می‌شود. هر تغییر چیدمان/اتاق باید از این عبور کند،
// وگرنه نقشه‌ی دوبعدی و محاسبه‌های وابسته به طول دیوار با هندسه‌ی تازه هم‌خوان نمی‌شوند.
export function syncLayout(layout) {
  return fitReturnCabinetSpans(syncExtraPanels(syncTowerBoxes(withSyncedWalls(layout))))
}

// برچسب فارسی هر دیوار (برای پیام‌ها و جدول‌ها) — با اتاق آزاد کار می‌کند
export function wallLabel(layout, wallId) {
  const frame = wallFrame(layout, wallId)
  if (frame) return frame.label
  return (WALLS.find((w) => w.id === wallId) || {}).label || String(wallId)
}

export const DEFAULT_ROOM_HEIGHT = 2700
export const DEFAULT_WALL_LENGTH = 3000

// ماژول‌هایی که از ورق ساخته می‌شوند.
// بقیه‌ی ماژول‌ها (پنجره، لوازم خانگی، سینک، هود، گاز) قطعه‌ی ورقی ندارند.
export const BUILT_MODULE_IDS = [
  'island',
  'tv-wall',
  'wardrobe-wall',
  'fridge-box',
  'fridge-box-frame',
  'oven-box',
  'oven-microwave-box',
  'oven-tower-box',
  'dishwasher-box',
  'washing-machine-box',
  'extra-panel',
  'base-cabinet',
  'wall-cabinet',
  'tall-cabinet',
  'coffee-bar',
]

export function isBuiltModule(moduleId) {
  return BUILT_MODULE_IDS.includes(moduleId)
}

// کابینت زمینی سقف ندارد (سقفش زیر کانتر است)؛ بقیه‌ی ماژول‌های بدنه‌دار کف و سقف دارند.
// باکس ظرفشویی و باکس ماشین لباسشویی هم سقف ورقی ندارند: سقفشان همیشه صفحه‌ی کابینتی است،
// چه بین دو کابینت باشند و چه انتهای ردیف. «بدنه اضافه» فقط یک ورق است: بدون بغل/کف/سقف/پشت.
export function hasTopPanel(moduleId) {
  return (
    moduleId !== 'base-cabinet' &&
    !SIDELESS_BOX_IDS.includes(moduleId) &&
    !TOWER_BOX_IDS.includes(moduleId) &&
    !EXTRA_PANEL_IDS.includes(moduleId)
  )
}

// پاخور فقط زیر کابینت زمینی اعمال می‌شود؛ باکس فر و یخچال روی کف می‌مانند
export const PLINTH_MODULE_IDS = ['base-cabinet']
// فاصله‌ی جلوی ورق پاخور از جلوی کابینت (mm)
export const KICK_SETBACK = 50

// مقدار بالا رفتن یک ماژول به‌خاطر پاخور
export function plinthLift(moduleId, plinth) {
  return PLINTH_MODULE_IDS.includes(moduleId) ? plinth || 0 : 0
}

// ارتفاع واقعی کف یک ماژول از کف اتاق (elevation + پاخور در صورت کابینت زمینی)
export function actualBottom(p, layout) {
  return (p.elevation || 0) + plinthLift(p.moduleId, layout.plinth)
}

// offset (فاصله‌ی ثبت‌شده) برای یک لبه‌ی چپ مشخص
export function offsetForLeft(left, wall, wallLength, width) {
  return offsetFromLeft(left, wall, wallLength, width)
}

// موقعیت یک ماژول تازه که روی (above) یا زیر (below) ماژول مرجع قرار می‌گیرد.
// همان فاصله‌ی افقی مرجع را نگه می‌دارد. خروجی: { offset, elevation } به‌صورت مقدار خام فرم.
export function stackedValues(layout, ref, base, direction) {
  const wallLength = layout.walls[ref.wall]
  const left = leftEdge(ref, wallLength)
  const offset = offsetForLeft(left, ref.wall, wallLength, base.width)
  const refBottom = actualBottom(ref, layout)
  const bottom = direction === 'above' ? refBottom + ref.height : refBottom - base.height
  return { offset, elevation: bottom - plinthLift(base.id, layout.plinth) }
}

// همان کار بالا، ولی عرض و ارتفاع را داخل محدوده‌ی اتاق و دیوار می‌آورد تا
// «افزودن روی/زیر» هیچ‌وقت با خطای «از ارتفاع اتاق بیرون می‌زند» رد نشود؛
// کاربر بعد از افزودن می‌تواند ابعاد را در فرم ویرایش اصلاح کند.
// خروجی: { offset, elevation, width, height, shrunkHeight, shrunkWidth, movedUp }
export function stackedCandidate(layout, ref, base, direction) {
  const wallLength = layout.walls[ref.wall]
  const left = Math.max(0, Math.min(leftEdge(ref, wallLength), wallLength - 1))
  // عرض به اندازه‌ی فضای باقی‌مانده‌ی دیوار کم می‌شود (لبه‌ی چپ ثابت می‌ماند)
  const width = Math.max(1, Math.round(Math.min(base.width, wallLength - left)))
  const offset = offsetForLeft(left, ref.wall, wallLength, width)

  const lift = plinthLift(base.id, layout.plinth)
  const refBottom = actualBottom(ref, layout)
  const wanted = direction === 'above' ? refBottom + ref.height : refBottom - base.height
  // کف واقعی نه از کف اتاق پایین‌تر می‌رود و نه زیر پاخور خودش
  const bottom = Math.max(lift, wanted)
  // تاج کابینت هوایی هم باید زیر سقف جا شود
  const crown = base.id === 'wall-cabinet' ? layout.crown || 0 : 0
  const maxHeight = Math.max(1, layout.roomHeight - crown - bottom)
  const height = Math.max(1, Math.round(Math.min(base.height, maxHeight)))

  return {
    offset,
    elevation: Math.round(bottom - lift),
    width,
    height,
    // فضای باقی‌مانده تا سقف (با کسر تاج) و فضای زیر ماژول مرجع، برای پیام «جا نیست»
    space: Math.max(0, Math.round(maxHeight)),
    spaceBelow: Math.max(0, Math.round(refBottom - lift)),
    shrunkHeight: height < base.height,
    shrunkWidth: width < base.width,
    movedUp: bottom > wanted,
  }
}

// بازه‌های آزاد یک پنل روی دیوار پس از بریدن دیوارهای جلوآمده.
// هر مستطیل در دستگاه محلی دیوار با u=طول و w=عمق برگردانده می‌شود.
// این تابع پایه‌ی مشترک صفحه، بدنه‌ی کابینت و قطعات است تا نمایش/برش از یک هندسه پیروی کنند.
export function wallCutRects(layout, wall, u0, u1, w0, w1, { removeFullDepth = false, v0 = 0, v1 = Infinity, ignoreColumns = false } = {}) {
  const loU = Math.min(u0, u1)
  const hiU = Math.max(u0, u1)
  const loW = Math.min(w0, w1)
  const hiW = Math.max(w0, w1)
  const loV = Math.min(v0, v1)
  const hiV = Math.max(v0, v1)
  if (!(hiU > loU) || !(hiW > loW) || !(hiV > loV)) return []
  const columnSpans = ignoreColumns ? [] : ((layout.room && layout.room.columns) || [])
    .filter((column) => column.wall === wall && column.offset < hiU && column.offset + column.width > loU)
    .filter((column) => column.elevation < hiV && loV < column.elevation + column.height)
    .map((column) => ({
      from: Math.max(loU, column.offset),
      to: Math.min(hiU, column.offset + column.width),
      depthFrom: 0,
      depthTo: Math.max(0, Number(column.depth) || 0),
    }))
  const spans = wallBlockedSpans(layout, wall)
    .filter((span) => span.from < hiU - 1 && loU < span.to - 1)
    .map((span) => ({
      from: Math.max(loU, span.from),
      to: Math.min(hiU, span.to),
      depthFrom: Math.max(0, Number(span.clearance) || 0),
      depthTo: Math.max(0, Number(span.occupiedTo) || 0),
    }))
    .concat(columnSpans)
    // فقط بخشی از مانع که واقعاً در عمق این پنل قرار دارد برش می‌خورد.
    .filter((span) => span.depthFrom < hiW - 1 && span.depthTo > loW + 1)
    .sort((a, b) => a.from - b.from)
  if (!spans.length) return [{ u0: loU, u1: hiU, w0: loW, w1: hiW }]
  // صفحه/پاخور باید از کل بازه‌ی مانع حذف شود؛ باقی‌مانده‌ی پشت دیوار صفحه‌ی قابل‌ساخت نیست.
  if (removeFullDepth) {
    const out = []
    let cursor = loU
    spans.forEach((span) => {
      if (span.from > cursor + 1) out.push({ u0: cursor, u1: span.from, w0: loW, w1: hiW })
      cursor = Math.max(cursor, span.to)
    })
    if (hiU > cursor + 1) out.push({ u0: cursor, u1: hiU, w0: loW, w1: hiW })
    return out
  }
  // برای بدنه، فقط حجم اشغال‌شده‌ی دیوار حذف می‌شود و فضای پشت مانع حفظ می‌شود.
  let rects = [{ u0: loU, u1: hiU, w0: loW, w1: hiW }]
  spans.forEach((span) => {
    const next = []
    rects.forEach((rect) => {
      if (rect.u1 <= span.from + 1 || span.to <= rect.u0 + 1 || rect.w1 <= span.depthFrom + 1 || span.depthTo <= rect.w0 + 1) {
        next.push(rect)
        return
      }
      if (span.from > rect.u0 + 1) next.push({ ...rect, u1: span.from })
      if (span.to < rect.u1 - 1) next.push({ ...rect, u0: span.to })
      const mid0 = Math.max(rect.u0, span.from)
      const mid1 = Math.min(rect.u1, span.to)
      const frontTo = Math.min(rect.w1, span.depthFrom)
      const backFrom = Math.max(rect.w0, span.depthTo)
      if (frontTo > rect.w0 + 1) next.push({ u0: mid0, u1: mid1, w0: rect.w0, w1: frontTo })
      if (rect.w1 > backFrom + 1) next.push({ u0: mid0, u1: mid1, w0: backFrom, w1: rect.w1 })
    })
    rects = next
  })
  return rects.filter((rect) => rect.u1 - rect.u0 > 1 && rect.w1 - rect.w0 > 1)
}

// محل دوربرش ستون روی یک قطعه‌ی یک‌تکه؛ خود ستون قطعه را به چند ردیف تقسیم نمی‌کند.
export function columnNotches(layout, wall, u0, u1, w0, w1, v0 = 0, v1 = Infinity) {
  const loU = Math.min(u0, u1)
  const hiU = Math.max(u0, u1)
  const loW = Math.min(w0, w1)
  const hiW = Math.max(w0, w1)
  const loV = Math.min(v0, v1)
  const hiV = Math.max(v0, v1)
  return ((layout.room && layout.room.columns) || [])
    .filter((column) => column.wall === wall && column.offset < hiU && loU < column.offset + column.width)
    .filter((column) => column.elevation < hiV && loV < column.elevation + column.height)
    .filter((column) => (Number(column.depth) || 0) > loW && hiW > 0)
    .map((column) => ({
      columnId: column.id,
      name: column.name || 'ستون',
      from: Math.max(loU, column.offset),
      to: Math.min(hiU, column.offset + column.width),
      depthFrom: loW,
      depthTo: Math.min(hiW, Number(column.depth) || 0),
    }))
    .filter((notch) => notch.to - notch.from > 1 && notch.depthTo - notch.depthFrom > 1)
}

// ورق پاخور: فضای خالی زیر هر کابینت زمینی را می‌پوشاند.
// برای هر دیوار، یک قطعه از چپ‌ترین تا راست‌ترین کابینت زمینی با ارتفاع پاخور و عمق KICK_SETBACK.
// خروجی: [{ wall, left, length, height, depth, thickness, elevation: 0 }]
// ورق پاخور در جلوی کابینت، کمی عقب‌تر از خط جلوی کابینت (KICK_SETBACK)، همان‌جا که پاخور دیده می‌شود.
// depthFrom: فاصله‌ی شروع ورق از دیوار (mm)، thickness: ضخامت ورق.
export function plinthSheetRuns(layout, plinthSheet) {
  const plinth = layout.plinth || 0
  if (!plinthSheet || plinth <= 0) return []
  const thickness = Math.max(1, plinthSheet.thickness || 18)
  return countertopRunsBase(layout).flatMap((r) => {
    const pieces = wallCutRects(layout, r.wall, r.left, r.left + r.length, r.depth - KICK_SETBACK - thickness, r.depth - KICK_SETBACK, { removeFullDepth: true }).flatMap(
      (cut) => subtractUSpans(cut, coffeeBarSpans(layout, r.wall, null, { floorOnly: true })),
    )
    return pieces.map((cut, index) => ({
      wall: r.wall,
      left: cut.u0,
      length: cut.u1 - cut.u0,
      elevation: 0,
      height: plinth,
      depthFrom: cut.w0,
      thickness,
      piece: index + 1,
      pieces: pieces.length,
    }))
  })
}

// بازه‌ی کابینت‌های زمینی روی هر دیوار (بدون صفحه‌ی کابینتی).
// depth: بیشترین عمق کابینت‌های زمینی آن دیوار (خط جلوی کابینت).
function countertopRunsBase(layout) {
  return wallsOf(layout).map(({ id: wall }) => {
    const bases = layout.placements.filter((p) => p.wall === wall && p.moduleId === 'base-cabinet')
    if (bases.length === 0) return null
    const wallLength = layout.walls[wall]
    const lefts = bases.map((p) => leftEdge(p, wallLength))
    const rights = bases.map((p, i) => lefts[i] + p.width)
    const left = Math.min(...lefts)
    return { wall, left, length: Math.max(...rights) - left, depth: Math.max(...bases.map((p) => p.depth)) }
  }).filter(Boolean)
}

// تاج کابینت هوایی: نواری صاف بالای کابینت‌های هوایی هر دیوار با ارتفاع layout.crown (mm).
// bottom: کف تاج (لبه‌ی بالای کابینت‌های هوایی)، front: کم‌عمق‌ترین خط جلوی گروه.
// تاج همیشه صاف است و از خط جلوی کم‌عمق‌ترین کابینت شروع می‌شود.
// هر گروه از کابینت‌های هوایی که به هم چسبیده‌اند یک نوار تاج می‌گیرد؛
// جای خالی بین دو گروه (مثلاً جای فر) تاج ندارد.
export function crownBands(layout) {
  const crown = layout.crown || 0
  if (crown <= 0) return []
  const bands = []
  wallsOf(layout).forEach(({ id: wall }) => {
    const wallLength = layout.walls[wall]
    const items = layout.placements
      .filter((p) => p.wall === wall && p.moduleId === 'wall-cabinet')
      .map((p) => ({ p, left: leftEdge(p, wallLength) }))
      .sort((a, b) => a.left - b.left)
    let run = null
    const close = () =>
      bands.push({
        wall,
        left: run.left,
        length: run.right - run.left,
        bottom: run.bottom,
        height: crown,
        depth: run.depth,
        front: run.front,
        bow: run.bow,
      })
    items.forEach(({ p, left }) => {
      const right = left + p.width
      const bow = curveInfo(p).plan ? curveInfo(p).bulge : 0
      if (run && left <= run.right + 1e-6) {
        run.right = Math.max(run.right, right)
        run.bottom = Math.max(run.bottom, p.elevation + p.height)
        run.depth = Math.max(run.depth, p.depth)
        run.front = Math.min(run.front, p.depth)
        run.bow = Math.max(run.bow, bow)
      } else {
        if (run) close()
        run = { left, right, bottom: p.elevation + p.height, depth: p.depth, front: p.depth, bow }
      }
    })
    if (run) close()
  })
  return bands
}

// ورق تاج با ضخامت ورق تاج، در جلوی کابینت‌های هوایی (هم‌تراز با جلو)
export function crownSheetRuns(layout, crownSheet) {
  if (!crownSheet) return []
  return crownBands(layout).map((b) => {
    const thickness = Math.max(1, crownSheet.thickness || 18)
    // تاج از خط جلوی کم‌عمق‌ترین کابینت شروع می‌شود تا روی قوس/خمیدگی ننشیند
    const front = b.front ?? b.depth
    return { ...b, depthFrom: Math.max(0, front - thickness), thickness }
  })
}

// پروفیل تزئینی پاخور (متری): همان محدوده‌ی ورق پاخور — تکه‌بندی دیوارهای جلوآمده و
// شکاف قهوه‌بار — ولی مبنای عمق همان خط جلوی ورق پاخور است (depthFrom + thickness)؛
// پروفیل از آن خط به سمت اتاق پیش می‌آید. maxDepth = عقب‌نشینی پاخور تا از جلوی کابینت بیرون نزند.
export const PROFILE_PLINTH_BASE_THICKNESS = 18
export function plinthProfileRuns(layout) {
  return plinthSheetRuns(layout, { thickness: PROFILE_PLINTH_BASE_THICKNESS }).map((r) => ({
    wall: r.wall,
    left: r.left,
    length: r.length,
    height: r.height,
    back: r.depthFrom + r.thickness,
    maxDepth: KICK_SETBACK,
    piece: r.piece,
    pieces: r.pieces,
  }))
}

// باکس‌هایی که بغل و سقفشان می‌تواند از همسایه‌ها/صفحه‌ی کابینتی تأمین شود:
// ظرفشویی و لباسشویی توکار بین دو کابینت زمینی می‌نشینند و بدنه‌ی مستقل نمی‌خواهند.
export const SIDELESS_BOX_IDS = ['dishwasher-box', 'washing-machine-box']

// ماژول‌های باکس فر که روی کابینت زمینی می‌نشینند: «ماژول باکس فر و مایکروفر» (دو طبقه) و
// «ماژول باکس فر» (یک طبقه). بدون سقف و پشت؛ عمق و عقب‌نشینی‌شان از کابینت زمینی زیرشان می‌آید.
export const TOWER_BOX_IDS = ['oven-microwave-box', 'oven-tower-box']
// عمق ماژول باکس فر = عمق کابینت زمینی زیرش منهای این مقدار؛ جلو هم‌تراز جلوی کابینت می‌نشیند
export const TOWER_DEPTH_CUTOFF = 100
// ارتفاع پیش‌فرض قید میانی (رویِ قید میانی = کف طبقه‌ی بالا) از کف ماژول دوطبقه
export const TOWER_SPLIT_DEFAULT = 710

export function isTowerBox(moduleId) {
  return TOWER_BOX_IDS.includes(moduleId)
}

// «بدنه اضافه»: یک ورق ایستاده ۱۶mm هم‌جهت بغل راست/چپ یونیت (ضخامت در امتداد دیوار)؛
// عرض ماژول همیشه همین ۱۶mm می‌ماند و عمق و ارتفاع قابل تغییرند.
export const EXTRA_PANEL_IDS = ['extra-panel']
export const EXTRA_PANEL_THICKNESS = 16

export function isExtraPanel(moduleId) {
  return EXTRA_PANEL_IDS.includes(moduleId)
}

// «کافی بار»: یونیت ایستاده‌ی قهوه با موتور کامل کابینت (در cabinet.js به CABINET_IDS اضافه شده).
// روی زمین می‌ایستد (پاخور ندارد) و اگر کنار کابینت‌های زمینی وسط ردیف باشد، صفحه‌ی کابینتی و
// ورق پاخور نباید از رویش رد شوند؛ پس بازه‌ی افقی‌اش از صفحه و پاخور کم می‌شود.
export const COFFEE_BAR_IDS = ['coffee-bar']

export function isCoffeeBar(moduleId) {
  const id = typeof moduleId === 'string' ? moduleId : moduleId && moduleId.moduleId
  return COFFEE_BAR_IDS.includes(id)
}

// بازه‌های طول دیوار که «کافی بار» اشغال کرده است.
// elevation: صفحه‌ی کابینتی فقط جایی بریده می‌شود که کافی بار از سطح صفحه بلندتر باشد.
// floorOnly: فقط کافی بارهایی که روی زمین ایستاده‌اند (برای بریدن ورق پاخور).
export function coffeeBarSpans(layout, wall, elevation = null, { floorOnly = false } = {}) {
  const wallLength = (layout.walls || {})[wall]
  if (!wallLength) return []
  return (layout.placements || [])
    .filter((p) => p && p.wall === wall && COFFEE_BAR_IDS.includes(p.moduleId))
    .filter((p) => {
      const bottom = Number(p.elevation) || 0
      if (floorOnly) return bottom <= 5
      if (elevation == null) return true
      return bottom + (Number(p.height) || 0) > elevation + 1
    })
    .map((p) => {
      const left = leftEdge(p, wallLength)
      return { from: left, to: left + (Number(p.width) || 0) }
    })
}

// باکس ظرفشویی/لباسشویی وقتی بین دو ماژول است بغل کامل نمی‌گیرد؛ به‌جای آن در دو طرف جلوی باکس
// یک نوار جلوی بغل با همین عمق و ضخامت و هم‌ارتفاع با خود باکس می‌نشیند (mm)
export const SIDELESS_BOX_SIDE_STRIP = 80
export const SIDELESS_BOX_SIDE_THICKNESS = 16

// باکس‌های یخچال: «باکس یخچال» و «باکس یخچال با قاب» (همان باکس + قاب نمای سه‌طرفه).
// هر دو کف ندارند؛ فقط دومی قاب می‌گیرد.
export const FRIDGE_BOX_IDS = ['fridge-box', 'fridge-box-frame']

// آیا این ماژول قاب نمای «قاب یخچال» دارد؟ (فقط نسخه‌ی «باکس یخچال با قاب»)
export function hasFridgeFrame(moduleId) {
  return moduleId === 'fridge-box-frame'
}

// ورق پشت: باکس یخچال (با قاب یا ساده، با لوازم داخل یا خالی) و باکس‌های بدون بدنه‌ی مستقل
// (فر/ظرفشویی/لباسشویی) در تعریفشان hasBack:false دارند و در سه‌بعدی هم پشت ندارند — فقط ورق‌های
// بالا، راست و چپ. جای‌گیری‌های قدیمی ممکن است پرچم hasBack را نداشته باشند، پس ماژول هم چک می‌شود.
export function hasBackSheet(moduleId, placement) {
  if (placement && placement.hasBack === false) return false
  return !FRIDGE_BOX_IDS.includes(moduleId) && !TOWER_BOX_IDS.includes(moduleId) && !EXTRA_PANEL_IDS.includes(moduleId)
}

// باکس یخچال کف ندارد؛ بقیه‌ی ماژول‌های بدنه‌دار کف دارند (به‌جز «بدنه اضافه» که فقط یک ورق است)
export function hasBottomPanel(moduleId) {
  return !FRIDGE_BOX_IDS.includes(moduleId) && !SIDELESS_BOX_IDS.includes(moduleId) && !EXTRA_PANEL_IDS.includes(moduleId)
}

// آیا این باکس بین دو بدنه‌ی ورقیِ هم‌دیوار (چسبیده، با اشتراک ارتفاع) قرار گرفته؟
// tolerance: فاصله‌ی مجاز لبه‌ها (mm)
export function boxFlanked(layout, p, tolerance = 5) {
  const wallLength = (layout.walls || {})[p.wall]
  if (!wallLength) return false
  const left = leftEdge(p, wallLength)
  const right = left + p.width
  const bottom = p.elevation || 0
  const top = bottom + p.height
  let hasLeft = false
  let hasRight = false
  ;(layout.placements || []).forEach((o) => {
    if (!o || o.id === p.id || o.wall !== p.wall || !isBuiltModule(o.moduleId)) return
    const oLeft = leftEdge(o, wallLength)
    const oRight = oLeft + o.width
    const oBottom = o.elevation || 0
    const oTop = oBottom + o.height
    // همسایه باید هم‌تراز عمودی با باکس باشد (کابینت هوایی بغل باکس زمینی نمی‌شود)
    if (oTop <= bottom + tolerance || oBottom >= top - tolerance) return
    if (Math.abs(oRight - left) <= tolerance) hasLeft = true
    if (Math.abs(oLeft - right) <= tolerance) hasRight = true
  })
  return hasLeft && hasRight
}

// پنل‌های بدنه‌ی یک باکس: بغل و سقف فقط وقتی لازم است که یک طرف آزاد باشد
// (باکس ظرفشویی/لباسشویی بین دو کابینت: بغل از کابینت‌های همسایه، سقف از صفحه‌ی کابینتی)
// باکس بین دو ماژول بغل کامل ندارد؛ به‌جای آن دو نوار جلوی بغل (عمق و ضخامت مشخص‌شده در
// sideDepth/sideThickness) در دو طرف جلوی باکس می‌نشیند. یک طرف آزاد: بغل کامل.
export function boxPanels(layout, p) {
  if (!p) return { sides: true, top: true, bottom: true }
  // «بدنه اضافه» یک ورق یک‌تکه است؛ بغل/کف/سقف/پشت ندارد
  if (EXTRA_PANEL_IDS.includes(p.moduleId)) return { sides: false, top: false, bottom: false }
  const bottom = hasBottomPanel(p.moduleId)
  const top = hasTopPanel(p.moduleId)
  if (!SIDELESS_BOX_IDS.includes(p.moduleId)) {
    return { sides: true, top, bottom }
  }
  // سقف: هیچ‌وقت — صفحه‌ی کابینتی همیشه روی باکس می‌آید.
  if (boxFlanked(layout, p)) {
    return { sides: true, top, bottom, sideDepth: SIDELESS_BOX_SIDE_STRIP, sideThickness: SIDELESS_BOX_SIDE_THICKNESS }
  }
  return { sides: true, top, bottom }
}

// ---------- ماژول‌های باکس فر روی کابینت زمینی ----------
// کابینت زمینی زیر ماژول: هم‌دیوار، کف ماژول روی سقف کابینت (اختلاف ≤۵mm) و هم‌پوشانی افقی
export function towerBase(layout, p) {
  if (!p || !TOWER_BOX_IDS.includes(p.moduleId)) return null
  const wallLength = (layout.walls || {})[p.wall]
  if (!wallLength) return null
  const left = leftEdge(p, wallLength)
  const right = left + (Number(p.width) || 0)
  const bottom = actualBottom(p, layout)
  return (
    (layout.placements || []).find((o) => {
      if (!o || o.id === p.id || o.wall !== p.wall || o.moduleId !== 'base-cabinet') return false
      const oLeft = leftEdge(o, wallLength)
      const oRight = oLeft + (Number(o.width) || 0)
      const oTop = actualBottom(o, layout) + (Number(o.height) || 0)
      if (Math.abs(oTop - bottom) > 5) return false
      const overlap = Math.min(oRight, right) - Math.max(oLeft, left)
      return overlap >= Math.min(oRight - oLeft, right - left) / 2 - 1
    }) || null
  )
}

// عمق و عقب‌نشینی ماژول از کابینت زمینی زیرش: عمق = عمق کابینت − ۱۰۰ و جلو هم‌تراز جلوی کابینت
export function towerFit(layout, p) {
  const base = towerBase(layout, p)
  if (!base) return null
  const baseDepth = Math.max(0, Number(base.depth) || 0)
  const baseSetback = Math.max(0, Number(base.setback) || 0)
  const depth = Math.max(1, Math.round(baseDepth - TOWER_DEPTH_CUTOFF))
  const setback = Math.max(0, Math.round(baseSetback + baseDepth - depth))
  return { base, depth, setback }
}

// ارتفاع قید میانی (رویِ قید = کف طبقه‌ی بالا) از کف ماژول؛ فقط برای ماژول دوطبقه معنا دارد
export function towerSplitOf(p) {
  return Math.max(1, Math.round(Number(p && p.splitHeight) || TOWER_SPLIT_DEFAULT))
}

// بازه‌های طول دیوار که ماژول باکس فر روی کابینت زمینی نشسته و صفحه‌ی کابینتی آن‌جا حذف می‌شود
export function towerCountertopSpans(layout, wall, elevation) {
  const wallLength = (layout.walls || {})[wall]
  if (!wallLength) return []
  return (layout.placements || [])
    .filter((p) => p && p.wall === wall && TOWER_BOX_IDS.includes(p.moduleId))
    .filter((p) => Math.abs(actualBottom(p, layout) - elevation) <= 5)
    .map((p) => {
      const left = leftEdge(p, wallLength)
      return { from: left, to: left + (Number(p.width) || 0) }
    })
}

// کم‌کردن بازه‌های ممنوع از یک قطعه‌ی مستطیلی روی طول دیوار (u)؛ خروجی [{u0,u1,w0,w1}]
function subtractUSpans(rect, spans) {
  let parts = [rect]
  ;(spans || []).forEach((span) => {
    const next = []
    parts.forEach((r) => {
      if (span.to <= r.u0 + 1 || span.from >= r.u1 - 1) {
        next.push(r)
        return
      }
      if (span.from > r.u0 + 1) next.push({ ...r, u1: span.from })
      if (span.to < r.u1 - 1) next.push({ ...r, u0: span.to })
    })
    parts = next
  })
  return parts.filter((r) => r.u1 - r.u0 > 1 && r.w1 - r.w0 > 1)
}

// عرض «بدنه اضافه» همیشه ضخامت ورق (۱۶mm) می‌ماند؛ هر تغییر دیگری روی عرض (فرم، درگ) به ۱۶ برمی‌گردد
export function syncExtraPanels(layout) {
  if (!Array.isArray(layout.placements)) return layout
  let changed = false
  const placements = layout.placements.map((p) => {
    if (!EXTRA_PANEL_IDS.includes(p.moduleId)) return p
    if (Math.round(Number(p.width) || 0) === EXTRA_PANEL_THICKNESS) return p
    changed = true
    return { ...p, width: EXTRA_PANEL_THICKNESS }
  })
  return changed ? { ...layout, placements } : layout
}

// هم‌گام‌سازی عمق/عقب‌نشینی ماژول‌های باکس فر با کابینت زمینی زیرشان (در syncLayout)
export function syncTowerBoxes(layout) {
  if (!Array.isArray(layout.placements)) return layout
  let changed = false
  const placements = layout.placements.map((p) => {
    if (!TOWER_BOX_IDS.includes(p.moduleId)) return p
    const fit = towerFit(layout, p)
    if (!fit) return p
    if (Math.round(Number(p.depth) || 0) === fit.depth && Math.round(Number(p.setback) || 0) === fit.setback) return p
    changed = true
    return { ...p, depth: fit.depth, setback: fit.setback }
  })
  return changed ? { ...layout, placements } : layout
}

// ---------- سینک و گاز رومیزی: نصب روی صفحه‌ی کابینتی ----------
// این لوازم روی سطح صفحه می‌نشینند، نه بالای آن: بدنه‌شان از سطح صفحه به پایین می‌رود و
// صفحه در محدوده‌ی آن‌ها برش می‌خورد. اندازه‌ی برش = ابعاد ماژول منهای حاشیه‌ی نشیمن از هر طرف.
export const SURFACE_APPLIANCE_IDS = ['sink', 'countertop-stove']
// حاشیه‌ی نشیمن پیش‌فرض لبه‌ی سینک/صفحه‌ی گاز روی صفحه (mm از هر طرف).
// در فرم مشخصات همان ماژول با فیلد «حاشیه‌ی نشیمن روی صفحه» قابل تغییر است (`surfaceRim`).
export const SURFACE_APPLIANCE_RIM = 20

// حاشیه‌ی نشیمن یک ماژول: مقدار ذخیره‌شده یا پیش‌فرض ۲۰mm؛ طوری محدود می‌شود که برش از بین نرود.
export function surfaceRimOf(placement) {
  const raw = placement && placement.surfaceRim !== undefined && placement.surfaceRim !== null && placement.surfaceRim !== ''
    ? Number(placement.surfaceRim)
    : SURFACE_APPLIANCE_RIM
  if (!Number.isFinite(raw) || raw < 0) return SURFACE_APPLIANCE_RIM
  const smallest = Math.min(Number(placement && placement.width) || 0, Number(placement && placement.depth) || 0)
  const max = Math.max(0, smallest / 2 - 1)
  return Math.min(raw, max)
}
// لبه‌ی سینک/گاز چند میلی‌متر بالاتر از سطح صفحه می‌نشیند (لبه‌ی دیده‌شدنی)
export const SURFACE_APPLIANCE_LIFT = { sink: 3, 'countertop-stove': 2 }

// سطح نصب یک سینک/گاز: بالای صفحه‌کابینتی زیرش. خروجی null یعنی روی صفحه ننشسته است.
export function surfaceTopFor(layout, placement, runs = null) {
  if (!placement || !SURFACE_APPLIANCE_IDS.includes(placement.moduleId)) return null
  const frame = wallFrame(layout, placement.wall)
  if (!frame) return null
  const list = runs || []
  const left = leftEdge(placement, frame.length)
  const right = left + (Number(placement.width) || 0)
  const found = list.find((run) => run.wall === placement.wall && run.left < right - 1 && left < run.left + run.length - 1)
  if (!found) return null
  return (Number(found.elevation) || 0) + (Number(found.thickness) || 0)
}

// ارتفاعی که سینک/گاز باید با آن رسم/ساخته شود تا لبه‌اش هم‌سطح صفحه بنشیند و بدنه داخل یونیت برود.
export function surfaceApplianceElevation(placement, surfaceTop) {
  const lift = SURFACE_APPLIANCE_LIFT[placement.moduleId] || 0
  return (Number(surfaceTop) || 0) + lift - (Number(placement.height) || 0)
}

// برش‌های سطح صفحه‌کابینتی در محدوده‌ی یک ران: جای سینک و گاز رومیزی.
// خروجی در مختصات دیوار است: u روی طول دیوار و w از سطح دیوار؛ به بازه‌ی همان ران بریده می‌شود.
export function surfaceHoles(layout, run) {
  if (!run) return []
  const wall = run.wall
  const frame = wallFrame(layout, wall)
  if (!frame) return []
  const elevation = Number(run.elevation) || 0
  const thickness = Number(run.thickness) || 0
  const left = Number(run.left) || 0
  const right = left + (Number(run.length) || 0)
  const depthFrom = Number(run.depthFrom) || 0
  const depthTo = depthFrom + (Number(run.depth) || 0)
  return (layout.placements || [])
    .filter((p) => p.wall === wall && SURFACE_APPLIANCE_IDS.includes(p.moduleId))
    .map((p) => {
      const pLeft = leftEdge(p, frame.length)
      const pRight = pLeft + (Number(p.width) || 0)
      const setback = Math.max(0, Number(p.setback) || 0)
      const rim = surfaceRimOf(p)
      // فقط وقتی روی همین سطح نشسته است (داده‌های قدیمی ارتفاع بزرگ‌تر هم پذیرفته می‌شود)
      const base = Number(p.elevation) || 0
      const top = base + (Number(p.height) || 0)
      const onSurface = Math.abs(base - elevation) <= 300 || (base < elevation + thickness + 60 && top > elevation - 60)
      if (!onSurface) return null
      const holeU0 = Math.max(left, pLeft + rim)
      const holeU1 = Math.min(right, pRight - rim)
      const holeW0 = Math.max(depthFrom, setback + rim)
      const holeW1 = Math.min(depthTo, setback + (Number(p.depth) || 0) - rim)
      if (!(holeU1 - holeU0 > 1) || !(holeW1 - holeW0 > 1)) return null
      return { id: p.id, name: p.name, moduleId: p.moduleId, u0: holeU0, u1: holeU1, w0: holeW0, w1: holeW1 }
    })
    .filter(Boolean)
}

// صفحه‌ی کابینتی: برای هر دیواری که کابینت زمینی دارد، یک صفحه از چپ‌ترین تا راست‌ترین کابینت زمینی آن دیوار.
// خروجی: [{ wall, left, length, elevation, depth, thickness, holes }]؛ left از لبه‌ی چپ دیوار است.
export function countertopRuns(layout, countertop, { ignoreColumns = false } = {}) {
  if (!countertop) return []
  return wallsOf(layout).map(({ id: wall }) => {
    const wallLength = layout.walls[wall]
    const bases = layout.placements.filter((p) => p.wall === wall && p.moduleId === 'base-cabinet')
    // صفحه‌ی کابینتی باید کابینت زمینی داشته باشد تا رویش بنشیند
    if (bases.length === 0) return null
    const lefts = bases.map((p) => leftEdge(p, wallLength))
    const rights = bases.map((p, i) => lefts[i] + p.width)
    let left = Math.min(...lefts)
    let right = Math.max(...rights)
    // باکس ظرفشویی/لباسشویی سقف ورقی ندارد، پس صفحه‌ی کابینتی باید رویش هم بیاید —
    // حتی اگر انتهای ردیف باشد. باکس‌هایی که به همین ران چسبیده‌اند کم‌کم به دو سر اضافه می‌شوند
    // (زنجیره‌ای: کابینت → باکس → باکس). tol: فاصله‌ی مجاز لبه‌ها (mm)
    const tol = 20
    const covers = layout.placements.filter((p) => p.wall === wall && SIDELESS_BOX_IDS.includes(p.moduleId))
    const used = new Set()
    const coveredTop = []
    let changed = covers.length > 0
    while (changed) {
      changed = false
      covers.forEach((b) => {
        if (used.has(b.id)) return
        const bLeft = leftEdge(b, wallLength)
        const bRight = bLeft + b.width
        if (Math.abs(bRight - left) <= tol) left = Math.min(left, bLeft)
        else if (Math.abs(bLeft - right) <= tol) right = Math.max(right, bRight)
        else return
        used.add(b.id)
        coveredTop.push((b.elevation || 0) + b.height)
        changed = true
      })
    }
    // اگر باکسی بلندتر از کابینت‌ها باشد صفحه روی بلندترین می‌نشیند تا توی باکس فرو نرود
    const topOfBases = (layout.plinth || 0) + Math.max(...bases.map((p) => p.elevation + p.height))
    const elevation = Math.max(topOfBases, ...(coveredTop.length ? coveredTop : [topOfBases]))
    const runDepth = Math.max(Number(countertop.depth) || 0, ...bases.map((base) => Number(base.depth) || 0))
    const pieces = wallCutRects(layout, wall, left, right, 0, runDepth, {
      removeFullDepth: countertop.cornerCutMode !== 'trim',
      v0: elevation,
      v1: elevation + (Number(countertop.thickness) || 0),
      ignoreColumns,
    }).flatMap((piece) =>
      subtractUSpans(piece, [...towerCountertopSpans(layout, wall, elevation), ...coffeeBarSpans(layout, wall, elevation)]),
    )
    return pieces.map((piece, index) => {
      const run = {
        wall,
        left: piece.u0,
        length: piece.u1 - piece.u0,
        elevation,
        depth: piece.w1 - piece.w0,
        depthFrom: piece.w0,
        thickness: countertop.thickness,
        piece: index + 1,
        pieces: pieces.length,
      }
      // برش سینک/گاز روی همین قطعه (اگر روی درز دو قطعه بیفتد، به هر دو قطعه بریده می‌شود)
      return { ...run, holes: surfaceHoles(layout, run) }
    })
  }).filter(Boolean).flat()
}

// ران بصری صفحه برای سه‌بعدی: صفحه روی شکاف‌های اجرایی پل می‌زند تا سطح کار یکپارچه دیده شود.
// قطعات ساختنی همچنان از countertopRuns جدا می‌مانند و برش موانع را حفظ می‌کنند.
export function countertopVisualRuns(layout, countertop, options = {}) {
  if (!countertop) return []
  const runs = countertopRuns(layout, countertop, options)
  // حالت split در سه‌بعدی یک سطح بصری پیوسته دارد؛ حالت trim باید شکاف واقعی را نگه دارد.
  if (countertop.cornerCutMode !== 'trim') {
    return runs.reduce((out, run) => {
      const last = out[out.length - 1]
      if (last && last.wall === run.wall) {
        // شکاف اجرایی پل زده می‌شود، ولی جای ماژول باکس فر (که روی کابینت زمینی نشسته) نه
        const gap0 = Math.min(last.right, run.left)
        const gap1 = Math.max(last.right, run.left)
        const bridgeBlocks = [...towerCountertopSpans(layout, run.wall, Math.min(last.elevation, run.elevation)), ...coffeeBarSpans(layout, run.wall, Math.min(last.elevation, run.elevation))]
        const blocked = bridgeBlocks.some((span) => span.from < gap1 - 1 && span.to > gap0 + 1)
        if (!blocked) {
          last.left = Math.min(last.left, run.left)
          last.right = Math.max(last.right, run.left + run.length)
          last.depth = Math.max(last.depth, run.depth)
          last.elevation = Math.max(last.elevation, run.elevation)
          last.length = last.right - last.left
          return out
        }
      }
      out.push({ wall: run.wall, left: run.left, right: run.left + run.length, length: run.length, elevation: run.elevation, depth: run.depth, depthFrom: 0, thickness: run.thickness })
      return out
    }, []).map(({ right: _right, ...run }) => run)
      // سطح یکپارچه، برش‌های سینک/گاز همان سطح را هم یک‌جا دارد
      .map((run) => ({ ...run, holes: surfaceHoles(layout, run) }))
  }
  return runs.map((run) => ({
    wall: run.wall,
    left: run.left,
    length: run.length,
    elevation: run.elevation,
    depth: run.depth,
    depthFrom: run.depthFrom || 0,
    thickness: run.thickness,
    holes: surfaceHoles(layout, run),
  }))
}

// ---------- شکاف کنج: پرکن و پنل برگشتی ----------
// ضخامت پرکن و پنل برگشتی (mm) — هم‌ضخامت ورق نما
export const FILLER_THICKNESS = 18
// کمتر از این عرض پرکن ساخته نمی‌شود (درز اجرایی است) و بیشتر از این «شکاف معماری» است نه پرکن.
export const FILLER_MIN_WIDTH = 20
export const FILLER_MAX_WIDTH = 300
// جای پای یک ماژول در دستگاه محلی دیوار دیگر: { u0, u1, w0, w1 }
// u روی طول همان دیوار و w عمق از سطح آن؛ برای کنج‌هایی که دو دیوار عمود بر هم‌اند
// لبه‌ی جلوی همسایه معمولاً یک w ثابت می‌شود.
function footprintInFrame(layout, frame, placement) {
  const other = wallFrame(layout, placement.wall)
  if (!other) return null
  const setback = Math.max(0, Number(placement.setback) || 0)
  const depth = Math.max(0, Number(placement.depth) || 0)
  const corners = placementCorners(other, leftEdge(placement, other.length), placement.width, setback, setback + depth)
  const local = corners.map((corner) => ({
    u: (corner.x - frame.from.x) * frame.dir.x + (corner.y - frame.from.y) * frame.dir.y,
    w: (corner.x - frame.from.x) * frame.inward.x + (corner.y - frame.from.y) * frame.inward.y,
  }))
  return {
    id: placement.id,
    name: placement.name,
    u0: Math.min(...local.map((c) => c.u)),
    u1: Math.max(...local.map((c) => c.u)),
    w0: Math.min(...local.map((c) => c.w)),
    w1: Math.max(...local.map((c) => c.w)),
  }
}

// شکاف‌های کنار یک ماژول که با پرکن و پنل برگشتی بسته می‌شوند.
// فقط شکافی برمی‌گردد که انتهای این ماژول را به ماژولی روی دیوار دیگر وصل کند
// (همان حالت «یونیت روی دیوار برگشتی + ردیف کابینت روی دیوار عمود»).
export function fillerRuns(layout, placement) {
  const frame = wallFrame(layout, placement.wall)
  if (!frame) return []
  const left = leftEdge(placement, frame.length)
  const right = left + placement.width
  const setback = Math.max(0, Number(placement.setback) || 0)
  const frontDepth = setback + Math.max(0, Number(placement.depth) || 0)
  const elevation = actualBottom(placement, layout)
  const height = Math.max(0, Number(placement.height) || 0)
  if (!(height > 0) || !(frontDepth > FILLER_THICKNESS * 2)) return []
  const out = []
  layout.placements.forEach((q) => {
    if (q.id === placement.id || q.wall === placement.wall) return
    const foot = footprintInFrame(layout, frame, q)
    if (!foot) return
    // شکاف فقط یک بار و از طرف یونیتِ روی دیوار عقب‌تر ساخته می‌شود: اگر پشت همسایه از سطح
    // این دیوار عقب‌تر باشد (w منفی)، یعنی این یونیت در بازه‌ی برگشتی نشسته و پرکن به آن تعلق دارد.
    if (!(foot.w0 < -1)) return
    // فقط همسایه‌ای که در ارتفاع مشترک است
    const qBase = actualBottom(q, layout)
    if (!(qBase < elevation + height - 1 && elevation < qBase + q.height - 1)) return
    // شکاف بعد از این ماژول یا قبل از آن؛ فاصله‌ی کمتر از FILLER_MIN_WIDTH درز اجرایی است
    const afterGap = foot.u0 - right
    const beforeGap = left - foot.u1
    const gap = afterGap >= FILLER_MIN_WIDTH
      ? { from: right, to: foot.u0, after: true }
      : beforeGap >= FILLER_MIN_WIDTH
        ? { from: foot.u1, to: left, after: false }
        : null
    if (!gap) return
    const width = gap.to - gap.from
    if (!(width <= FILLER_MAX_WIDTH)) return
    const returnW1 = frontDepth
    const returnW0 = foot.w0
    out.push({
      wall: placement.wall,
      placementId: placement.id,
      neighbourId: q.id,
      neighbourName: q.name,
      left: gap.from,
      length: width,
      elevation,
      height,
      depthFrom: frontDepth - FILLER_THICKNESS,
      depthTo: frontDepth,
      // پنل برگشتی: پوستِ تمام‌شده روی کناره‌ی همسایه، از پشت او تا خط جلو
      returnLeft: gap.after ? foot.u0 - FILLER_THICKNESS : foot.u1,
      returnLength: FILLER_THICKNESS,
      returnW0,
      returnW1,
      returnDepth: Math.max(0, returnW1 - returnW0),
    })
  })
  return out
}

// همه‌ی شکاف‌های یک دیوار (برای نقشه‌ی دوبعدی)
export function wallFillers(layout, wall) {
  return layout.placements.filter((p) => p.wall === wall).flatMap((p) => fillerRuns(layout, p))
}

// همه‌ی شکاف‌های چیدمان (برای سه‌بعدی و لیست قطعات)
export function allFillers(layout) {
  return layout.placements.flatMap((p) => fillerRuns(layout, p))
}

export function getModuleDefaults(moduleId) {
  return MODULES.find((m) => m.id === moduleId) || null
}

// شماره‌گذاری خودکار نام ماژول‌ها تا در جدول‌ها، لیست قطعات و نمای سه‌بعدی با هم اشتباه نشوند:
// «کابینت هوایی ۱»، «کابینت هوایی ۲»، …
// فقط نام پیش‌فرضِ ماژول (یا همان نام + شماره) شماره می‌خورد؛ نامی که کاربر دستی عوض کرده دست‌نخورده می‌ماند.
// ترتیب شماره‌ها: ترتیب دیوار (جلو، پشت، راست، چپ)، سپس فاصله از ابتدای دیوار، سپس ارتفاع از کف.
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const faNumber = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)])
const NAME_NUMBER_TAIL = /[\s‌-]+[0-9۰-۹]+$/

export function renumberPlacements(layout) {
  if (!layout || !Array.isArray(layout.placements)) return layout
  const groups = new Map()
  layout.placements.forEach((p) => {
    const def = getModuleDefaults(p.moduleId)
    if (!def) return
    const base = def.name
    const current = String(p.name || '').trim()
    // فقط نام پیش‌فرض یا «نام پیش‌فرض + شماره» کاندید شماره‌گذاری است
    if (current !== base && current.replace(NAME_NUMBER_TAIL, '').trim() !== base) return
    if (!groups.has(base)) groups.set(base, [])
    groups.get(base).push(p)
  })
  const wallOrder = wallsOf(layout).map((w) => w.id)
  const order = (wall) => {
    const i = wallOrder.indexOf(wall)
    return i < 0 ? wallOrder.length : i
  }
  const renames = new Map()
  groups.forEach((list, base) => {
    // تک‌ماژول شماره نمی‌خورد؛ اگر قبلاً شماره داشت، شماره برداشته می‌شود
    if (list.length === 1) {
      if (list[0].name !== base) renames.set(list[0].id, base)
      return
    }
    const sorted = [...list].sort(
      (a, b) => order(a.wall) - order(b.wall) || a.offset - b.offset || a.elevation - b.elevation,
    )
    sorted.forEach((p, i) => renames.set(p.id, `${base} ${faNumber(i + 1)}`))
  })
  let changed = false
  const placements = layout.placements.map((p) => {
    const name = renames.get(p.id)
    if (name === undefined || name === p.name) return p
    changed = true
    return { ...p, name }
  })
  return changed ? { ...layout, placements } : layout
}

// ارتفاع پیش‌فرض از کف (mm). بقیه‌ی ماژول‌ها روی کف (۰) قرار می‌گیرند.
// کابینت هوایی حدود ۱۴۵۰ mm از کف نصب می‌شود.
const DEFAULT_ELEVATION = {
  window: 900,
  'wall-cabinet': 1450,
  // هود بالای صفحه‌ی گاز، فر توکار در کمد ایستاده، و لوازم رومیزی روی صفحه‌ی کابینت
  hood: 1450,
  oven: 600,
  'countertop-stove': 820,
  sink: 800,
  // ماکروویو رومیزی روی صفحه‌ی کابینت می‌نشیند (داخل باکس فر را خود باکس تعیین می‌کند)
  microwave: 900,
  // قهوه‌ساز و آسیاب رومیزی روی صفحه‌ی کابینت؛ داخل نیچ کافی بار را خود نیچ تعیین می‌کند
  'coffee-machine': 900,
  'coffee-grinder': 900,
}

export function getDefaultElevation(moduleId) {
  return DEFAULT_ELEVATION[moduleId] ?? 0
}

// دیوار راست: همه‌ی ماژول‌ها از سمت راست چیده می‌شوند (بقیه‌ی دیوارها از چپ)
export function isFromRight(wall) {
  return wall === 'right'
}

// فاصله‌ی لبه‌ی چپ ماژول از ابتدای دیوار (مختصات واقعی برای نقشه و بررسی برخورد).
// offset برای دیوار راست از سمت راست و برای بقیه از سمت چپ حساب می‌شود.
export function leftEdge(placement, wallLength) {
  return isFromRight(placement.wall)
    ? wallLength - placement.offset - placement.width
    : placement.offset
}

// هندسه‌ی باکس‌ها: ضخامت پیش‌فرض ورق بدنه‌ی باکس (mm)
const BOX_PANEL = 18

// فضای داخلی یک باکس (بعد از دو بغل و سقف/کف) — در مختصات نقشه‌ی دوبعدی
// خروجی: { left, width, bottom, height, depth }
export function boxCavity(box, wallLength, t = BOX_PANEL, panels = null) {
  const panel = Number(t) > 0 ? Number(t) : BOX_PANEL
  const pn = panels || { sides: true, top: hasTopPanel(box.moduleId), bottom: hasBottomPanel(box.moduleId) }
  const side = pn.sides ? Number(pn.sideThickness) || panel : 0
  const bottom = pn.bottom ? panel : 0
  const top = pn.top ? panel : 0
  return {
    left: leftEdge(box, wallLength) + side,
    width: Math.max(1, box.width - 2 * side),
    bottom: (box.elevation || 0) + bottom,
    height: Math.max(1, box.height - bottom - top),
    depth: Math.max(1, box.depth),
  }
}

// فاصله‌ی آزاد دور لوازم داخل باکس (mm)؛ همان «درز» fitBoxToInsert است، پس بعد از انتخاب لوازم
// ابعاد مدل دقیقاً همان ابعاد واقعی خودش می‌شود و با تغییر باکس، همان‌قدر تغییر می‌کند.
export const BOX_INSERT_CLEARANCE = 10

// جای لوازمِ داخل باکس در مختصات نقشه؛ خالی اگر باکس خالی باشد.
// عرض، ارتفاع و عمق لوازم تا فضای داخلی باکس کشیده می‌شود (منهای درز)، یعنی هر تغییری در ابعاد
// باکس با همان نسبت روی مدل داخل هم اعمال می‌شود (فر، ماکروویو، یخچال، ظرفشویی، لباسشویی).
// خروجی: { moduleId, name, left, bottom, width, height, depth }
export function boxInsertShape(box, wallLength, t = BOX_PANEL, panels = null) {
  const def = boxInsertDef(box)
  if (!def) return null
  const cavity = boxCavity(box, wallLength, t, panels)
  const clear = BOX_INSERT_CLEARANCE
  const width = Math.max(1, cavity.width - clear)
  const height = Math.max(1, cavity.height - clear)
  return {
    moduleId: def.id,
    name: def.name,
    left: cavity.left + (cavity.width - width) / 2,
    bottom: cavity.bottom,
    width,
    height,
    depth: Math.max(1, cavity.depth - clear),
  }
}

// اندازه‌ی نوار قید پروژه (عرض و ضخامت) برای طبقات ماژول‌های باکس فر؛ پیش‌فرض امن
function towerTieSize(ties) {
  const width = Math.max(1, Number(ties && ties.width) || DEFAULT_TIES.width)
  const thickness = Math.max(1, Number(ties && ties.thickness) || DEFAULT_TIES.thickness)
  return { width, thickness }
}

// طبقه‌های ماژول‌های باکس فر (ارتفاع‌ها از کف خود ماژول):
// قیدهای این ماژول‌ها خوابیده‌اند: عرض نوار قید (۸۰) در امتداد عمق و ضخامت آن (۱۶) در امتداد ارتفاع؛
// پس فضای خالی هر طبقه به ضخامت قید کم می‌شود، نه به عرض آن.
// پایین = از روی کف تا زیر قید میانی، بالا = از روی قید میانی تا زیر قیدهای بالا.
// قیدهای بالا در بازه‌ی [H − t − tieThickness, H − t] می‌نشینند (رویه‌ی بالا ۱۸mm زیر لبه‌ی بالا).
export function towerCompartments(box, t = BOX_PANEL, ties = null) {
  const panel = Number(t) > 0 ? Number(t) : BOX_PANEL
  const { width: tieWidth, thickness: tieThickness } = towerTieSize(ties)
  const H = Math.max(1, Number(box && box.height) || 0)
  const W = Math.max(1, Number(box && box.width) || 0)
  const D = Math.max(1, Number(box && box.depth) || 0)
  const elevation = Number(box && box.elevation) || 0
  const innerWidth = Math.max(1, W - 2 * panel)
  // ماژول یک‌طبقه (باکس فر): یک فضای واحد بین کف و زیر قیدهای بالا
  const single = !box || box.moduleId !== 'oven-microwave-box'
  const innerHeight = Math.max(1, H - 2 * panel - tieThickness)
  if (single) {
    return {
      split: H - panel - tieThickness,
      tieWidth,
      tieThickness,
      lower: { bottom: elevation + panel, height: innerHeight, width: innerWidth, depth: D },
      upper: { bottom: elevation + panel + innerHeight, height: 0, width: innerWidth, depth: D },
    }
  }
  // قید میانی باید بین کف و قید بالا جا شود
  const lo = panel + tieThickness + 1
  const hi = Math.max(lo, H - panel - 2 * tieThickness - 1)
  const split = Math.min(Math.max(towerSplitOf(box), lo), hi)
  return {
    split,
    tieWidth,
    tieThickness,
    lower: { bottom: elevation + panel, height: Math.max(1, split - tieThickness - panel), width: innerWidth, depth: D },
    upper: { bottom: elevation + split, height: Math.max(1, H - panel - tieThickness - split), width: innerWidth, depth: D },
  }
}

// لوازم داخل ماژول‌های باکس فر: فر در طبقه‌ی پایین و ماکروویو در طبقه‌ی بالا (چندتکه)؛
// برای بقیه‌ی باکس‌ها همان تک‌شکل قبلی برمی‌گردد.
export function boxInsertShapes(box, wallLength, t = BOX_PANEL, panels = null, ties = null) {
  if (!box || !TOWER_BOX_IDS.includes(box.moduleId)) {
    const shape = boxInsertShape(box, wallLength, t, panels)
    return shape ? [shape] : []
  }
  const cavity = boxCavity(box, wallLength, t, panels)
  const clear = BOX_INSERT_CLEARANCE
  const parts = towerCompartments(box, t, ties)
  const out = []
  const add = (def, area) => {
    if (!def) return
    const width = Math.max(1, area.width - clear)
    const height = Math.max(1, area.height - clear)
    out.push({
      moduleId: def.id,
      name: def.name,
      left: cavity.left + (cavity.width - width) / 2,
      bottom: area.bottom,
      width,
      height,
      depth: Math.max(1, Math.min(cavity.depth, area.depth) - clear),
    })
  }
  add(boxInsertDef(box), parts.lower)
  add(boxInsertTopDef(box), parts.upper)
  return out
}

// اندازه‌ی پیشنهادی باکس برای جا دادن یک لوازم: عرض + دو بغل + درز، ارتفاع + سقف + درز،
// عمق + فاصله‌ی جلو. به مضرب ۱۰ گرد می‌شود تا اندازه‌ها ساختنی بمانند.
const round10 = (v) => Math.ceil(v / 10) * 10

export function fitBoxToInsert(def, t = BOX_PANEL) {
  const panel = Number(t) > 0 ? Number(t) : BOX_PANEL
  const gap = 10
  return {
    width: round10(def.width + 2 * panel + gap),
    height: round10(def.height + panel + gap),
    depth: round10(def.depth + 20),
  }
}

// بخشی از این دیوار که ماژولِ دیوار مجاور با عمقش روی آن تداخل دارد (برای نمای دوبعدی).
// معیار: جای پای همسایه، در ارتفاع مشترک، وارد نوار عمقی کابینت‌های همین دیوار شود؛
// پس همسایه‌ای که به دیوار چسبیده و همسایه‌ای که کمی جلوتر ایستاده ولی تا عمق کابینت می‌آید
// هر دو هشدار می‌گیرند. یونیت کنج کور هم حساب می‌شود، چون بازه‌ی گوشه را واقعاً اشغال می‌کند.
// خروجی: [{ id, label, corner, x, width, base, height, depthFrom, depthTo, blind }]؛ x و width روی طول همین دیوار.
export function adjacentSpans(layout, wall) {
  const frame = wallFrame(layout, wall)
  if (!frame) return []
  const wallLength = frame.length
  // نوار عمقی این دیوار = بیشترین عمق کابینت‌های ساخته‌شده‌ی روی آن (پیش‌فرض ۶۰۰)
  const ownDepths = (layout.placements || [])
    .filter((p) => p.wall === wall && isBuiltModule(p.moduleId))
    .map((p) => Number(p.depth) || 0)
  const wallDepth = ownDepths.length ? Math.max(...ownDepths) : 600
  const spans = []
  layout.placements.forEach((p) => {
    if (p.wall === wall || !(Number(p.depth) > 0)) return
    const other = wallFrame(layout, p.wall)
    if (!other) return
    const setback = Math.max(0, Number(p.setback) || 0)
    const corners = placementCorners(other, leftEdge(p, other.length), p.width, setback, setback + p.depth)
    const local = corners.map((c) => ({
      u: (c.x - frame.from.x) * frame.dir.x + (c.y - frame.from.y) * frame.dir.y,
      w: (c.x - frame.from.x) * frame.inward.x + (c.y - frame.from.y) * frame.inward.y,
    }))
    const depthFrom = Math.min(...local.map((c) => c.w))
    const depthTo = Math.max(...local.map((c) => c.w))
    // همسایه باید با نوار عمقی کابینت‌های این دیوار هم‌پوشانی داشته باشد
    if (!(depthTo > WALL_BLOCK_TOLERANCE) || !(depthFrom < wallDepth - 1)) return
    const from = Math.max(0, Math.min(...local.map((c) => c.u)))
    const to = Math.min(wallLength, Math.max(...local.map((c) => c.u)))
    const width = to - from
    if (!(width > 1)) return
    spans.push({
      id: p.id,
      label: `${p.name} (${other.label})`,
      corner: from <= wallLength - to ? 'start' : 'end',
      x: from,
      width,
      base: actualBottom(p, layout),
      height: p.height,
      depthFrom,
      depthTo,
      blind: Boolean(p.blindCorner),
    })
  })
  return spans
}

// آستانه‌ی ناچیز برای اینکه برجستگیِ کمتر از این مقدار اشغال حساب نشود (mm)
export const WALL_BLOCK_TOLERANCE = 5

// بخش‌هایی از یک دیوار که جسم دیوار دیگری تا داخل اتاق پیش آمده و دیگر جای ماژول نیست.
// فرورفتگی (جسم دیوار پشت سطح این دیوار) اشغال حساب نمی‌شود و آن بازه آزاد می‌ماند؛
// فقط برجستگی به سمت داخل اتاق بسته می‌شود.
// خروجی: [{ id, label, labels, walls, from, to, clearance, occupiedTo }]؛ from/to روی طول این دیوار.
export function wallBlockedSpans(layout, wall) {
  const room = normalizeRoom(layout)
  const geo = roomGeometry(room)
  const base = geo.walls.find((frame) => frame.id === wall)
  if (!base) return []
  const spans = []
  geo.walls.forEach((other) => {
    if (other.id === base.id) return
    if (!(Number(other.thickness) > 0)) return
    // جسم دیوار دیگر: از سطح داخلی خودش به سمت بیرون (همان چیزی که رسم می‌شود)
    const band = placementCorners(other, 0, other.length, 0, -other.thickness)
    const center = band.reduce((acc, c) => ({ x: acc.x + c.x / band.length, y: acc.y + c.y / band.length }), { x: 0, y: 0 })
    // فقط دیواری مانع است که جسمش داخل اتاق باشد (پارتیشن یا برجستگی)؛ دیوارهای مرز اتاق نه
    const insideRoom = geo.closed && geo.points.length >= 3 ? pointInPolygon(geo.points, center) : true
    if (!insideRoom) return
    // در اتاق باز که چندضلعی ندارد، دیوار روبه‌رو (نرمال مخالف) مرز حساب می‌شود
    if (!(geo.closed && geo.points.length >= 3) && other.inward.x * base.inward.x + other.inward.y * base.inward.y < -0.5) return
    const local = band.map((corner) => ({
      u: (corner.x - base.from.x) * base.dir.x + (corner.y - base.from.y) * base.dir.y,
      w: (corner.x - base.from.x) * base.inward.x + (corner.y - base.from.y) * base.inward.y,
    }))
    const from = Math.max(0, Math.min(...local.map((c) => c.u)))
    const to = Math.min(base.length, Math.max(...local.map((c) => c.u)))
    if (!(to - from > 1)) return
    // دورترین فاصله‌ی جسم دیوار از سطح این دیوار؛ مثبت یعنی پیش‌آمدگی به داخل اتاق
    const occupiedTo = Math.max(...local.map((c) => c.w))
    if (!(occupiedTo > WALL_BLOCK_TOLERANCE)) return
    spans.push({
      id: `${base.id}-${other.id}`,
      label: other.label || other.name || 'دیوار',
      wallId: other.id,
      from,
      to,
      clearance: Math.max(0, Math.min(...local.map((c) => c.w))),
      occupiedTo,
    })
  })
  // بازه‌های روی‌هم‌افتاده یکی می‌شوند تا هاشور و پیام تکراری نشود
  return spans
    .sort((a, b) => a.from - b.from)
    .reduce((acc, span) => {
      const last = acc[acc.length - 1]
      if (last && span.from <= last.to + 1) {
        last.to = Math.max(last.to, span.to)
        last.occupiedTo = Math.max(last.occupiedTo, span.occupiedTo)
        last.clearance = Math.min(last.clearance, span.clearance)
        last.walls.push({ id: span.wallId, label: span.label })
        last.labels = [...new Set(last.walls.map((w) => w.label))]
        last.label = last.labels.join('، ')
        return acc
      }
      acc.push({ ...span, walls: [{ id: span.wallId, label: span.label }], labels: [span.label] })
      return acc
    }, [])
}

// بازه‌ی اشغال‌شده‌ای که این ماژول با عمق مانع دیوار در آن می‌افتد (یا null)
export function blockedSpanFor(layout, placement, spans = null) {
  const list = spans || wallBlockedSpans(layout, placement.wall)
  if (!list.length) return null
  const frame = wallFrame(layout, placement.wall)
  if (!frame) return null
  const blind = blindInfo(placement)
  const left = leftEdge(placement, frame.length)
  const from = left + blind.open[0]
  const to = left + blind.open[1]
  const setback = Math.max(0, Number(placement.setback) || 0)
  const depth = Math.max(0, Number(placement.depth) || 0)
  const reach = setback + depth
  return (
    list.find(
      (span) =>
        span.from < to - 1 && from < span.to - 1 && span.clearance < reach - 1 && setback < span.occupiedTo - 1,
    ) || null
  )
}

// بخش زرد: ماژول‌های اطراف که از عمق خود وارد محدوده‌ی این دیوار می‌شوند.
// فقط بخشی از بازه که در ارتفاع ماژول مجاور است نمایش داده و مسدود می‌شود.
export function adjacentClashFor(layout, placement, spans = null) {
  if (placement.blindCorner) return null
  const list = spans || adjacentSpans(layout, placement.wall)
  if (!list.length) return null
  const frame = wallFrame(layout, placement.wall)
  if (!frame) return null
  const left = leftEdge(placement, frame.length)
  const blind = blindInfo(placement)
  const from = left + blind.open[0]
  const to = left + blind.open[1]
  const bottom = actualBottom(placement, layout)
  const top = bottom + Number(placement.height || 0)
  const reach = Math.max(0, Number(placement.setback) || 0) + Math.max(0, Number(placement.depth) || 0)
  return list.find((span) => {
    const overlap = span.x < to - 1 && from < span.x + span.width - 1
    const vertical = span.base < top && bottom < span.base + span.height
    const depth = span.depthFrom < reach - 1 && reach > span.depthFrom + 1
    return overlap && vertical && depth
  }) || null
}

// جای پای دوبعدی یک ماژول روی نقشه (چهار گوشه در میلی‌متر) — با هر زاویه‌ی دیوار کار می‌کند
export function footprintOf(layout, placement) {
  const frame = wallFrame(layout, placement.wall)
  if (!frame) return null
  const setback = Math.max(0, Number(placement.setback) || 0)
  const left = leftEdge(placement, frame.length)
  return placementCorners(frame, left, placement.width, setback, setback + Math.max(0, Number(placement.depth) || 0))
}

// برخورد واقعی دوبعدی ماژول‌های دو دیوار مختلف (کنج‌های غیر ۹۰ درجه).
// خروجی: [{ a, b, labelA, labelB }]؛ ماژول کنج کور حساب نمی‌شود چون عمداً در گوشه جا می‌گیرد.
export function crossWallClashes(layout) {
  const list = (layout.placements || []).filter((p) => p.depth > 0 && !p.blindCorner)
  const out = []
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i]
      const b = list[j]
      if (a.wall === b.wall) continue
      const polyA = footprintOf(layout, a)
      const polyB = footprintOf(layout, b)
      if (!polyA || !polyB) continue
      if (!polygonsOverlap(polyA, polyB, 5)) continue
      const baseA = actualBottom(a, layout)
      const baseB = actualBottom(b, layout)
      if (!(baseB < baseA + a.height && baseA < baseB + b.height)) continue
      out.push({ a: a.id, b: b.id, labelA: a.name, labelB: b.name })
    }
  }
  return out
}

function offsetFromLeft(left, wall, wallLength, width) {
  return isFromRight(wall) ? wallLength - left - width : left
}

// چیدمان خالی یک پروژه‌ی تازه. اگر «پروفایل کارگاه» داده شود، ارتفاع اتاق و پاخور/تاج
// از همان پروفایل می‌آید تا هر پروژه‌ی جدید با استانداردهای کارگاه شروع شود.
export function createDefaultLayout(profile = null) {
  const p = profile || {}
  const num = (value, fallback) => (Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback)
  const room = defaultRoom(DEFAULT_WALL_LENGTH, DEFAULT_WALL_LENGTH)
  return {
    roomHeight: num(p.roomHeight, DEFAULT_ROOM_HEIGHT) || DEFAULT_ROOM_HEIGHT,
    plinth: num(p.plinth, 0), // پاخور: فاصله‌ی همه‌ی ماژول‌ها از کف (mm)
    crown: num(p.crown, 0), // ارتفاع تاج کابینت هوایی (mm)، صفر یعنی بدون تاج
    // اتاق ترسیم‌شده: نقطه‌ها و دیوارها (lib/room.js). برای پروژه‌های قدیمی،
    // normalizeRoom همین را از walls می‌سازد.
    room,
    walls: {
      front: DEFAULT_WALL_LENGTH,
      back: DEFAULT_WALL_LENGTH,
      right: DEFAULT_WALL_LENGTH,
      left: DEFAULT_WALL_LENGTH,
    },
    // دستگیره‌ی مخفی برای همه‌ی کابینت‌های زمینی/هوایی همین پروژه (نوع هر کابینت جداست)
    handleAll: false,
    placements: [],
  }
}

// کنج کور: بخشی از کابینت که دیوار مجاور آن را می‌پوشاند. درب و کشو فقط روی بخش باز می‌آیند
// و بخش کور با یک پنل پر (از ورق نما) بسته می‌شود. بخش باز حداقل MIN_OPEN_WIDTH می‌ماند.
export const BLIND_MODULE_IDS = ['base-cabinet', 'wall-cabinet']
export const BLIND_SIDES = [
  { id: 'right', label: 'راست' },
  { id: 'left', label: 'چپ' },
]
export const DEFAULT_BLIND_WIDTH = 300
export const MIN_OPEN_WIDTH = 200

// وضعیت کنج کور یک ماژول در مختصات محلی (u از لبه‌ی چپ، mm).
// clamped یعنی عرض درخواستی به‌خاطر حداقل بخش باز کوچک شده است.
export function blindInfo(p) {
  const W = p.width
  const requested = Number.isFinite(p.blindWidth) ? p.blindWidth : DEFAULT_BLIND_WIDTH
  const on = BLIND_MODULE_IDS.includes(p.moduleId) && Boolean(p.blindCorner)
  const width = on ? Math.max(0, Math.min(requested, W - MIN_OPEN_WIDTH)) : 0
  const side = p.blindSide === 'left' ? 'left' : 'right'
  const active = on && width > 0
  const blind = !active ? null : side === 'right' ? [W - width, W] : [0, width]
  const open = !active ? [0, W] : side === 'right' ? [0, W - width] : [width, W]
  return {
    on: active,
    side,
    width,
    clamped: on && requested > width,
    blind,
    open,
    openWidth: open[1] - open[0],
  }
}

// خروجی: پیام خطا یا null اگر موقعیت معتبر باشد.
export function validatePlacement(placement, layout, ignoreId = null, options = {}) {
  const wallLength = layout.walls[placement.wall]
  if (!(placement.width > 0) || !(placement.height > 0)) return 'عرض و ارتفاع باید بزرگ‌تر از صفر باشند.'
  if (placement.elevation < 0) return 'موقعیت عمودی ماژول نمی‌تواند منفی باشد.'

  const left = leftEdge(placement, wallLength)
  const lift = plinthLift(placement.moduleId, layout.plinth)
  if (lift + placement.elevation + placement.height > layout.roomHeight) {
    return `ماژول از ارتفاع اتاق (${layout.roomHeight} mm) بیرون می‌زند.`
  }
  if (placement.moduleId === 'wall-cabinet' && (layout.crown || 0) > 0 && placement.elevation + placement.height + layout.crown > layout.roomHeight) {
    return `تاج کابینت هوایی از ارتفاع اتاق (${layout.roomHeight} mm) بیرون می‌زند.`
  }

  // هم‌پوشانی عمودی با ارتفاع واقعی از کف (همراه با پاخور کابینت زمینی) سنجیده می‌شود
  const bottom = actualBottom(placement, layout)
  // هم‌پوشانی فقط روی بخش قابل‌دیدن (بخش باز) سنجیده می‌شود؛ بخش کنج کور پشت ماژول مجاور قرار می‌گیرد
  const own = blindInfo(placement)
  const ownL = left + own.open[0]
  const ownR = left + own.open[1]
  const overlaps = layout.placements.some((p) => {
    if (p.id === ignoreId || p.wall !== placement.wall) return false
    const otherBase = leftEdge(p, wallLength)
    const other = blindInfo(p)
    const otherL = otherBase + other.open[0]
    const otherR = otherBase + other.open[1]
    const otherBottom = actualBottom(p, layout)
    return (
      otherL < ownR &&
      ownL < otherR &&
      otherBottom < bottom + placement.height &&
      bottom < otherBottom + p.height
    )
  })
  if (overlaps) return 'این ماژول با ماژول دیگری روی همین دیوار هم‌پوشانی دارد.'

  // بخشی از دیوار که دیوار دیگری تا داخل اتاق پیش آمده، جای ماژول نیست
  const blocked = blockedSpanFor(layout, placement, options.blockedSpans ?? null)
  if (blocked) {
    return `این محدوده توسط «${blocked.label}» اشغال شده است؛ فاصله یا عرض ماژول را تغییر دهید.`
  }
  // محدوده‌ی زرد هشدار عمقی است؛ برخورد واقعی دو جای پا در crossWallClashes بررسی می‌شود.
  return null
}

// اولین جای خالی روی دیوار را برای base پیدا می‌کند و offset آن را برمی‌گرداند.
// base: { wall, width, height, depth, elevation }. خروجی null یعنی جای خالی نیست.
// کاندیدها: کنار لبه‌های ماژول‌های موجود روی همان دیوار. دیوار راست از راست، بقیه از چپ شروع می‌شوند.
export function findFreeSpot(layout, base) {
  const wallLength = layout.walls[base.wall]
  const width = base.width
  const starts = [0, wallLength - width]
  const moduleId = base.moduleId
  layout.placements
    .filter((p) => p.wall === base.wall)
    .forEach((p) => {
      const left = leftEdge(p, wallLength)
      starts.push(left + p.width, left - width)
    })

  const candidates = [...new Set(starts)]
    .filter((left) => left >= 0 && left + width <= wallLength)
    .sort((a, b) => (isFromRight(base.wall) ? b - a : a - b))

  for (const left of candidates) {
    const offset = offsetFromLeft(left, base.wall, wallLength, width)
    if (validatePlacement({ ...base, moduleId, offset }, layout) === null) return offset
  }
  return null
}

// پیشنهاد موقعیت برای یک ماژول تازه از فهرست MODULES.
// خروجی: { offset, elevation } یا null.
export function suggestPlacement(layout, placements, wall, base) {
  const elevation = getDefaultElevation(base.id)
  // moduleId صریح است، چون id در اینجا شناسه‌ی جای‌گذاری است و null می‌شود
  const offset = findFreeSpot(
    { ...layout, placements },
    { ...base, moduleId: base.id, id: null, wall, elevation },
  )
  return offset === null ? null : { offset, elevation }
}
