import { createId, DEFAULT_GAPS, DEFAULT_HANDLE_PROFILE, handleProfileOf } from './storage.js'
import { hasTopPanel, hasBottomPanel, blindInfo, leftEdge, isCoffeeBar } from './layout.js'
import { boxInsertDef } from './modules.js'
import { frontLength } from './curve.js'
import { doorFrameParts } from './classicDoor.js'

// کنج کور در layout.js تعریف شده (برای بررسی هم‌پوشانی)؛ این‌جا برای سازگاری دوباره صادر می‌شود
export { blindInfo, BLIND_SIDES, DEFAULT_BLIND_WIDTH, MIN_OPEN_WIDTH } from './layout.js'

// کابینت زمینی، کابینت هوایی و «کافی بار» چند طبقه دارند و هر طبقه یکی از حالت‌های درب،
// کشو، باز یا آب‌چکان را دارد. کافی بار یونیت ایستاده‌ی قهوه است و نیچ قهوه‌سازش یکی از طبقه‌هاست.
export const CABINET_IDS = ['base-cabinet', 'wall-cabinet', 'coffee-bar']
export const MAX_FLOORS = 8

// آب‌چکان فقط برای کابینت هوایی است
export const FLOOR_MODES = [
  { id: 'door', label: 'درب' },
  { id: 'drawer', label: 'کشو' },
  { id: 'open', label: 'بدون درب (باز)' },
  { id: 'drainer', label: 'هود/آب‌چکان', wallOnly: true },
]

// نوع لولای درب: افقی (لولای کنار) یا عمودی (لولای بالا، درب بالا می‌رود)
export const DOOR_TYPES = [
  { id: 'horizontal', label: 'لولا افقی' },
  { id: 'vertical', label: 'لولا عمودی' },
]

const PIECE_NAMES = {
  divider: 'تقسیم طبقه',
  shelf: 'قفسه',
  front: 'درب لولا افقی',
  frontVertical: 'درب لولا عمودی',
  drawerFront: 'جلوی کشو',
  drainerFront: 'درب لولا عمودی هود/آب‌چکان',
  // جعبه‌ی هر کشو: کف + دو بغل + پشت (جلو همان نمای کشوست)
  drawerSideLeft: 'بغل کشو سمت چپ',
  drawerSideRight: 'بغل کشو سمت راست',
  drawerBottom: 'کف کشو',
  drawerBack: 'پشت کشو',
}

// نام فارسی هر نوع قطعه‌ی داخلی (برای برچسب نمای سه‌بعدی)
export function pieceLabel(kind) {
  return PIECE_NAMES[kind] || kind
}

export function isCabinetModule(moduleId) {
  return CABINET_IDS.includes(moduleId)
}

// فقط کابینت زمینی قید اتصال می‌گیرد (نوارهای بالای بدنه برای بستن یونیت‌های مجاور)
export function isBaseCabinet(p) {
  const id = typeof p === 'string' ? p : p && p.moduleId
  return id === 'base-cabinet'
}

// فقط کابینت هوایی حالت آب‌چکان دارد
export function floorModesFor(moduleId) {
  return FLOOR_MODES.filter((m) => !m.wallOnly || moduleId === 'wall-cabinet')
}

// نوع دستگیره‌ی ماژول: استاندارد (بدون پروفیل) یا مخفی (L زیر صفحه‌ی کابینت زمینی).
// روی خود ماژول ذخیره می‌شود و در فرم ویرایش همان کابینت انتخاب می‌شود.
export const HANDLE_TYPES = [
  { id: 'standard', label: 'استاندارد (دستگیره‌ی روکار)' },
  { id: 'hidden-l', label: 'دستگیره‌ی مخفی' },
]

export function handleTypeOf(p) {
  return p && p.handleType === 'hidden-l' ? 'hidden-l' : 'standard'
}

// ابعاد پروفیل و کوتاه‌شدن درب برای یک ماژول. مقادیر پروژه با پیش‌فرض‌های امن خوانده می‌شوند:
// - کابینت زمینی: پروفیل L زیر صفحه و درب به اندازه‌ی baseDoorReduction از بالا کوتاه
// - کابینت هوایی: درب به اندازه‌ی wallDoorReduction از پایین بدنه پایین‌تر می‌آید (پروفیل L اجرا نمی‌شود)
export function handleFit(p, profile) {
  const hp = handleProfileOf(profile)
  // پروفیل دستگیره‌ی مخفی L فقط برای کابینت زمینی (زیر صفحه) و هوایی (درب کوتاه از پایین) است؛
  // «کافی بار» یونیت ایستاده است و دستگیره‌اش همیشه روکار می‌ماند.
  const on = handleTypeOf(p) === 'hidden-l' && !isCoffeeBar(p.moduleId)
  const base = isBaseCabinet(p)
  return {
    ...hp,
    on,
    base,
    baseRecess: on && base,
    wallRecess: on && !base,
    topCut: on && base ? hp.baseDoorReduction : 0,
    // کابینت هوایی: لبه‌ی پایین درب از کف بدنه پایین‌تر می‌آید تا دست از زیر، لبه را بگیرد
    bottomExtend: on && !base ? hp.wallDoorReduction : 0,
  }
}

// طبقه‌ی جدید: یک فضای درب‌دار و **بدون قفسه**، تا تعداد فضاهای کابینت دقیقا همان
// تعداد طبقه‌هایی باشد که کاربر وارد می‌کند؛ قفسه را خودش برای هر طبقه اضافه می‌کند.
// عمق پیش‌فرض قفسه و کشو کمی کمتر از عمق کابینت است.
export function createFloor(depth, shelfCount = 0) {
  const defaultDepth = Math.max(1, depth - 20)
  return {
    id: createId(),
    mode: 'door',
    doorType: 'horizontal',
    // تعداد درب عمدا این‌جا نوشته نمی‌شود تا مقدار قدیمی ماژول (`doorCount`) معتبر بماند؛
    // `doorCountOf` در نبود مقدار طبقه، همان مقدار ماژول و در نهایت تک‌در را برمی‌گرداند.
    shelfCount: Math.max(0, Math.round(Number(shelfCount) || 0)),
    shelfDepth: defaultDepth,
    // ارتفاع قفسه‌ها: equal (مساوی، پیش‌فرض) یا custom (دستی: ارتفاع هر فضا از پایین به بالا)
    shelfHeightMode: 'equal',
    shelfHeights: [],
    drawerCount: 3,
    drawerDepth: defaultDepth,
    // ارتفاع کشوها: standard (استاندارد) | equal (مساوی) | custom (دستی با اعداد کاربر)
    drawerHeightMode: 'standard',
    drawerHeights: [],
  }
}

// طبقات یک ماژول کابینتی. داده‌های قدیمی یا ناقص ممکن است طبقه‌ی خالی/undefined داشته باشند؛
// همه‌ی مسیرهای محاسبه و نمایش باید یک شکل معتبر و کامل دریافت کنند.
export function normalizeFloor(floor, depth, fallbackId = 'normalized-floor') {
  const base = createFloor(depth)
  if (!floor || typeof floor !== 'object') return { ...base, id: fallbackId }
  return {
    ...base,
    ...floor,
    id: floor.id || fallbackId,
    mode: FLOOR_MODES.some((item) => item.id === floor.mode) ? floor.mode : base.mode,
  }
}

// طبقات یک ماژول کابینتی. اگر ذخیره نشده باشد، یک طبقه‌ی درب‌دار بدون قفسه فرض می‌شود.
// شناسه‌ی این طبقه‌ی ضمنی ثابت است تا در هر رندر دوباره ساخته نشود (ورودی‌ها فوکوس خود را از دست ندهند).
export function floorsOf(p) {
  if (!isCabinetModule(p.moduleId)) return []
  if (Array.isArray(p.floors) && p.floors.length > 0) {
    return p.floors.map((floor, index) => normalizeFloor(floor, p.depth, floor?.id || `normalized-floor-${index}`))
  }
  return [{ ...createFloor(p.depth), id: 'implicit-floor' }]
}

// تعداد درب هر طبقه: مقدار خود طبقه، وگرنه مقدار قدیمی کل ماژول (`placement.doorCount`).
// یعنی هر طبقه می‌تواند درب مجزا (تک یا دو لنگه) داشته باشد و این مقدار روی بقیه اثر نمی‌گذارد.
export function doorCountOf(floor, placement) {
  const raw = floor && floor.doorCount != null ? floor.doorCount : placement && placement.doorCount
  return Number(raw) === 2 ? 2 : 1
}

// تعداد قفسه‌ی یک طبقه (عدد صحیح و نامنفی); قفسه هر طبقه را به shelfCount + 1 فضا می‌شکند.
export function shelfCountOf(floor) {
  return Math.max(0, Math.round(Number(floor && floor.shelfCount) || 0))
}

// جمع‌بندی طبقات برای نمایش و کنترل: تعداد طبقه، فضای داخلی و لنگه‌ی درب
export function floorStats(placement) {
  const floors = floorsOf(placement)
  let spaces = 0
  let doors = 0
  floors.forEach((f) => {
    if (f.mode === 'drawer') {
      spaces += 1
      return
    }
    if (f.mode === 'drainer') {
      spaces += 1
      doors += 1
      return
    }
    spaces += shelfCountOf(f) + 1
    if (f.mode === 'door') doors += doorCountOf(f, placement)
  })
  return { floors: floors.length, spaces, doors }
}

// ---------- کافی بار: طبقات پیش‌فرض و نیچ قهوه‌ساز ----------
// طبقات پیش‌فرض «کافی بار»: طبقه‌ی پایین کشوی ۳تایی (کپسول و لوازم) و طبقه‌ی بالا نیچ بازِ
// علامت‌خورده به‌عنوان «نیچ کافی بار» (قهوه‌ساز داخل آن می‌نشیند).
export function createCoffeeFloors(depth) {
  const drawers = { ...createFloor(depth), mode: 'drawer', drawerCount: 3 }
  const niche = { ...createFloor(depth), mode: 'open', shelfCount: 0, coffee: true }
  return [drawers, niche]
}

// شماره‌ی طبقه‌ی «نیچ کافی بار»: طبقه‌ای که `coffee: true` دارد و باز یا درب‌دار است؛
// اگر علامت‌خورده نبود اولین طبقه‌ی باز، و در نهایت بالاترین طبقه‌ی باز/درب‌دار.
export function coffeeNicheFloorIndex(p) {
  const floors = floorsOf(p)
  if (!floors.length) return -1
  const usable = (f) => f.mode === 'open' || f.mode === 'door'
  const marked = floors.findIndex((f) => f.coffee && usable(f))
  if (marked >= 0) return marked
  const open = floors.findIndex((f) => f.mode === 'open')
  if (open >= 0) return open
  for (let i = floors.length - 1; i >= 0; i--) if (usable(floors[i])) return i
  return floors.length - 1
}

// فضای نیچ کافی بار در مختصات نقشه/اتاق (مثل boxCavity): { floorIndex, floor, shelves, left, width, bottom, height, depth }.
// دستگاه داخل نیچ روی کف همان طبقه (یا پایین‌ترین فضای زیر اولین قفسه) می‌نشیند.
// حاشیه‌ی امن ۱۰mm همان BOX_INSERT_CLEARANCE است.
export const COFFEE_INSERT_CLEARANCE = 10
// فاصله‌ی جلوی دستگاه از لبه‌ی جلوی یونیت (mm) — دستگاه کمی عقب‌تر از لبه می‌ایستد
export const COFFEE_INSERT_FRONT_GAP = 30

export function coffeeNicheSpace(p, wallLength, t = 18, panels = null) {
  if (!isCoffeeBar(p && p.moduleId)) return null
  const panel = Number(t) > 0 ? Number(t) : 18
  const W = Math.max(1, Number(p.width) || 0)
  const D = Math.max(1, Number(p.depth) || 0)
  const floors = floorsOf(p)
  const index = coffeeNicheFloorIndex(p)
  const floor = floors[index] || floors[floors.length - 1]
  const bands = floorBands(p, panel)
  const band = bands[index] || bands[bands.length - 1]
  const shelves = floor.mode === 'drawer' ? 0 : shelfCountOf(floor)
  const bandHeight = Math.max(1, band.v1 - band.v0)
  // دستگاه در پایین‌ترین فضای زیر اولین قفسه می‌نشیند (ارتفاع فضا از shelfSpaceHeights؛
  // مساوی یا دستی — همان قاعده‌ای که cabinetPieces قفسه‌ها را می‌چیند)
  const height = shelves > 0 ? shelfSpaceHeights(floor, bandHeight, panel)[0] : bandHeight
  const side = panels && panels.sides === false ? 0 : panel
  return {
    floorIndex: index,
    floor,
    shelves,
    left: leftEdge(p, wallLength) + side,
    width: Math.max(1, W - 2 * side),
    bottom: (Number(p.elevation) || 0) + band.v0,
    height,
    depth: D,
  }
}

// پیکر لوازم داخل نیچ کافی بار با ابعاد واقعی خود لوازم (برخلاف باکس‌ها که مدل تا اندازه‌ی باکس
// کشیده می‌شود)؛ نزدیک لبه‌ی جلوی نیچ می‌ایستد و اگر جا نشود چک‌لیست هشدار می‌دهد.
export function coffeeInsertShapes(p, wallLength, t = 18, panels = null) {
  if (!isCoffeeBar(p && p.moduleId)) return []
  const def = boxInsertDef(p)
  if (!def || !def.width || !def.height) return []
  const space = coffeeNicheSpace(p, wallLength, t, panels)
  if (!space) return []
  const width = Math.max(1, Number(def.width) || 0)
  const height = Math.max(1, Number(def.height) || 0)
  const depth = Math.min(Math.max(1, Number(def.depth) || 0), Math.max(1, space.depth - COFFEE_INSERT_CLEARANCE))
  const left = space.left + Math.max(0, (space.width - width) / 2)
  const setback = (Number(p.setback) || 0) + Math.max(0, space.depth - depth - COFFEE_INSERT_FRONT_GAP)
  return [{ moduleId: def.id, name: def.name, left, bottom: space.bottom, width, height, depth, setback }]
}

// آیا طبقه‌ی آب‌چکان است؟ (آب‌چکان کف ندارد تا آب به پایین بچکد)
export function isDrainer(f) {
  return Boolean(f && f.mode === 'drainer')
}

// ---------- ارتفاع کشو ----------
// حالت تعیین ارتفاع نمای کشوها:
//   standard: استاندارد کارگاهی — کشوی بالایی کم‌ارتفاع (کارد و چنگال) و بقیه هم‌اندازه
//   equal:    مساوی (تقسیم مساوی ارتفاع طبقه بین کشوها)
//   custom:   دستی — کاربر برای هر کشو ارتفاع دلخواه می‌دهد
export const DRAWER_HEIGHT_MODES = [
  { id: 'standard', label: 'استاندارد' },
  { id: 'equal', label: 'مساوی' },
  { id: 'custom', label: 'دستی' },
]
// ارتفاع استاندارد کشوی بالایی (کشوی رومیزی/کارد و چنگال) و کم‌ترین ارتفاع مجاز هر نما
export const DRAWER_TOP_STANDARD = 140
export const DRAWER_MIN_FRONT = 60

export function drawerHeightMode(floor) {
  const m = floor && floor.drawerHeightMode
  return m === 'equal' || m === 'custom' ? m : 'standard'
}

// ارتفاع هر نمای کشو (بدون درز) که جمعشان دقیقاً برابر ارتفاع فضای کشو (bandHeight) است.
// ترتیب آرایه از **بالا به پایین** است (کشوی ۱ بالاترین کشو).
// standard: کشوی بالایی DRAWER_TOP_STANDARD و بقیه مساوی؛ پس یونیت ۳ کشوی ۷۰۰ میلی‌متری
// دقیقاً ۱۴۰ + ۲۸۰ + ۲۸۰ می‌شود (استاندارد رایج کشوی زمینی).
// custom: اعداد کاربر به عنوان ارتفاع واقعی گرفته می‌شود؛ اگر جمعشان کمتر از فضا باشد اختلاف
// به کشوی پایینی اضافه و اگر بیشتر باشد نسبتاً کوچک می‌شود، تا همیشه کل فضا پر شود.
// پر کردن دستی از ابتدای آرایه (برای کشوها از بالا به پایین و برای فضاهای قفسه از پایین به بالا):
// هر عدد ورودی تا جایی که برای بقیه جا بماند پذیرفته می‌شود (سقف هر خانه = باقیمانده منهای
// کمترین ارتفاع بقیه)، پس هیچ‌وقت «خودکار کوچک» نمی‌شود و عدد کاربر سر جایش می‌ماند؛
// آخرین خانه همیشه باقیمانده است تا جمع دقیقاً total شود. اگر هیچ عدد معتبری در خانه‌های
// قابل‌ویرایش نبود، fallback (تقسیم مساوی) برمی‌گردد.
function fillCustomHeights(raw, n, total, minRaw, fallback) {
  const T = Math.max(n, Number(total) || 0)
  if (n <= 1) return [T]
  const list = Array.isArray(raw) ? raw : []
  if (!list.slice(0, n - 1).some((v) => Number(v) > 0)) return fallback()
  const minEach = Math.max(1, Math.min(minRaw, Math.floor(T / n)))
  const out = []
  let used = 0
  for (let k = 0; k < n - 1; k++) {
    const want = Math.max(minEach, Math.round(Number(list[k]) || 0))
    const cap = Math.max(minEach, T - used - minEach * (n - 1 - k))
    const take = Math.min(want, cap)
    out.push(take)
    used += take
  }
  out.push(T - used)
  return out
}

// تقسیم مساوی صحیح (جمع خروجی دقیقاً total)
function evenHeights(total, n) {
  const out = []
  let used = 0
  for (let k = 0; k < n - 1; k++) {
    out.push(Math.floor(total / n))
    used += out[k]
  }
  out.push(total - used)
  return out
}

export function drawerFrontHeights(floor, bandHeight, count) {
  const n = Math.max(1, Math.round(Number(count != null ? count : floor && floor.drawerCount) || 1))
  const H = Math.max(n, Number(bandHeight) || 0)
  const even = (total) => evenHeights(total, n)
  const standard = () => {
    if (n === 1) return [H]
    // کشوی بالایی از میانگین بیشتر نشود (طبقه‌های کوتاه)
    const top = Math.round(Math.min(DRAWER_TOP_STANDARD, H / n))
    const rest = (H - top) / (n - 1)
    const out = [top]
    let used = top
    for (let k = 0; k < n - 2; k++) {
      out.push(Math.round(rest))
      used += out[k + 1]
    }
    out.push(H - used)
    return out
  }

  const mode = drawerHeightMode(floor)
  if (mode === 'equal') return even(H)
  if (mode !== 'custom') return standard()

  return fillCustomHeights(floor && floor.drawerHeights, n, H, DRAWER_MIN_FRONT, () => even(H))
}

// ---------- ارتفاع قفسه‌ها ----------
// مثل ارتفاع دستی کشوها، برای طبقه‌های قفسه‌دار (درب/باز) هم می‌شود ارتفاع فضاهای قفسه‌بندی را
// دستی داد. تعداد فضاها = تعداد قفسه + ۱ و ترتیب آرایه از **پایین به بالا** است.
export const SHELF_HEIGHT_MODES = [
  { id: 'equal', label: 'مساوی' },
  { id: 'custom', label: 'دستی' },
]
// کم‌ترین ارتفاع معتبر هر فضای قفسه (mm)
export const SHELF_MIN_SPACE = 40

export function shelfHeightMode(floor) {
  return floor && floor.shelfHeightMode === 'custom' ? 'custom' : 'equal'
}

// ارتفاع خالی هر فضای بین قفسه‌ها (از پایین به بالا) که جمعشان با ضخامت قفسه‌ها دقیقاً
// برابر ارتفاع فضای طبقه (bandHeight) است.
// equal: همان تقسیم مساوی قبلی — مرکز قفسه‌ی k در (k+1)*H/(shelves+1)؛ پس فضای پایین/بالا
//        به اندازه‌ی نصف ضخامت قفسه از فضاهای میانی بزرگ‌تر است.
// custom: اعداد کاربر از پایین به بالا؛ هر ورودی تا جایی که برای بقیه جا بماند پذیرفته می‌شود
//         و فضای **بالایی** همیشه باقیمانده است (پس فضای دستگاه/نیچ پایین دست‌نخورده می‌ماند
//         و هیچ عددی خودکار کوچک نمی‌شود). اگر ورودی معتبری نباشد تقسیم مساوی می‌آید.
export function shelfSpaceHeights(floor, bandHeight, thickness = 18) {
  const t = Math.max(0, Number(thickness) || 0)
  const shelves = shelfCountOf(floor)
  const H = Math.max(1, Number(bandHeight) || 0)
  if (shelves <= 0) return [H]
  const n = shelves + 1
  const pitch = H / n
  const even = Array.from({ length: n }, (_, k) => Math.max(1, k === 0 || k === n - 1 ? pitch - t / 2 : pitch - t))
  if (shelfHeightMode(floor) !== 'custom') return even
  const clear = Math.max(n, H - shelves * t)
  return fillCustomHeights(floor && floor.shelfHeights, n, clear, SHELF_MIN_SPACE, () => evenHeights(clear, n))
}

// مرکز هر قفسه از کف همان طبقه (mm)؛ خروجی آرایه‌ای به طول تعداد قفسه‌ها.
// equal: دقیقاً فرمول قبلی (k+1)*H/(shelves+1) — پس چیدمان قفسه‌های مساوی عوض نمی‌شود.
// custom: از روی ارتفاع فضاهای دستی؛ مرکز قفسه‌ی k = مجموع فضاهای پایین‌تر + ضخامت قفسه‌های زیرش + t/2
export function shelfPositions(floor, bandHeight, thickness = 18) {
  const t = Math.max(0, Number(thickness) || 0)
  const shelves = shelfCountOf(floor)
  const H = Math.max(1, Number(bandHeight) || 0)
  if (shelves <= 0) return []
  if (shelfHeightMode(floor) !== 'custom') {
    return Array.from({ length: shelves }, (_, k) => ((k + 1) * H) / (shelves + 1))
  }
  const spaces = shelfSpaceHeights(floor, H, t)
  const out = []
  let y = 0
  for (let k = 0; k < shelves; k++) {
    y += spaces[k] + t / 2
    out.push(y)
    y += t / 2
  }
  return out
}

// ---------- جعبه‌ی کشو ----------
// هر کشو یک جعبه دارد: کف + بغل سمت راست + بغل سمت چپ + پشت؛ جلو همان نمای کشوست.
// این اعداد یک‌جا هستند تا نمای سه‌بعدی، نقشه‌ی انفجاری، ریز قطعات و لیست برش همه یک اندازه بدهند.
export const DRAWER_SIDE_CLEARANCE = 13 // فاصله‌ی لازم هر طرف جعبه برای ریل کشو (mm)
export const DRAWER_MAX_SIDE_HEIGHT = 190 // بلندترین بغل جعبه تا کشوی بلند جعبه‌ی خیلی عمیق نگیرد
export const DRAWER_MIN_BOX = 60 // کوچک‌ترین اندازه‌ی معتبر جعبه (mm)
export const DRAWER_VERTICAL_CLEARANCE = 24 // فاصله‌ی جعبه از کف و سقف فضای کشو (mm)

// قطعات جعبه‌ی کشوهای یک طبقه در مختصات محلی یونیت (u,v,w همان cabinetPieces).
// جعبه در مرکز بخش باز و از جلوی یونیت به سمت پشت می‌نشیند؛ جلو آن نمای کشو است، پس پنل جلو ندارد.
export function drawerBoxPieces(p, t, f, bandBottom, bandTop, blind = blindInfo(p)) {
  const D = p.depth
  const count = Math.max(1, Math.round(Number(f.drawerCount) || 1))
  // ارتفاع هر کشو از قاعده‌ی استاندارد/مساوی/دستی می‌آید (cabinetPieces هم همین را برای نما استفاده می‌کند)
  const slots = drawerFrontHeights(f, bandTop - bandBottom, count)
  // فضای داخلی بخش باز: بین دو بغل (بخش کور هم از آن کم شده است)
  const innerU0 = blind.open[0] + t
  const innerU1 = Math.max(innerU0 + DRAWER_MIN_BOX, blind.open[1] - t)
  // عرض جعبه: فضای داخلی منهای فاصله‌ی ریل از دو طرف
  const boxWidth = Math.max(DRAWER_MIN_BOX, innerU1 - innerU0 - 2 * DRAWER_SIDE_CLEARANCE)
  const bu0 = innerU0 + Math.max(0, (innerU1 - innerU0 - boxWidth) / 2)
  const bu1 = bu0 + boxWidth
  // عمق جعبه: از جلوی یونیت تا پشت؛ از عمق کابینت بیشتر نمی‌شود
  const wantDepth = Number(f.drawerDepth) || D - 20
  const dd = Math.max(DRAWER_MIN_BOX, Math.min(wantDepth, D - t))
  const wBack = Math.max(0, D - dd)
  const innerW = Math.max(1, boxWidth - 2 * t)
  const bottomDepth = Math.max(1, dd - t)
  const out = []
  for (let k = 0; k < count; k++) {
    // هر جعبه در فضای کشوی خودش وسط‌چین می‌شود (ارتفاع فضای هر کشو متفاوت است)
    // slots از بالا به پایین است و k از پایین به بالا، پس اندیس برعکس خوانده می‌شود
    const slotH = slots[count - 1 - k]
    // ارتفاع بغل: کمتر از ارتفاع همین فضای کشو تا جعبه به بالا و پایین گیر نکند
    // (برای کشوی کم‌ارتفاع مثل کشوی ۱۴۰ میلی‌متری بالایی، جعبه هم کوتاه‌تر ساخته می‌شود)
    const sideH = Math.max(DRAWER_MIN_BOX / 2, Math.min(DRAWER_MAX_SIDE_HEIGHT, slotH - DRAWER_VERTICAL_CLEARANCE))
    const slotTop = bandBottom + slots.slice(count - k, count).reduce((a, b) => a + b, 0)
    const bv0 = slotTop + (slotH - sideH) / 2
    const bv1 = bv0 + sideH
    // چیدمان جعبه در عمق (w از دیوار به سمت اتاق): کابینت از w=۰ (دیوار) تا w=D (نمای کشو).
    //   بغل‌ها تمام‌عمق جعبه‌اند: از پشت جعبه (wBack) تا جلوی آن (D).
    //   پشت جعبه **در انتهای بغل‌ها** یعنی سمت عقب کابینت می‌نشیند (wBack … wBack+t).
    //   کف بین دو بغل و از پشت جعبه تا جلوی آن است (پشت کار بین دو بغل است، پس از عمق کم می‌شود).
    //   جلو جلوِ جعبه همان «جلوی کشو» (نمای روکار) است که سوار لبه‌ی جلویی بغل‌ها می‌شود.
    // جهت باز شدن هر قطعه در نقشه‌ی انفجاری هم صریح است، چون مرکز قطعه گمراه‌کننده می‌شود.
    out.push({ kind: 'drawerSideLeft', u: [bu0, bu0 + t], v: [bv0, bv1], w: [wBack, D], len: dd, wid: sideH, material: 'body', explode: { u: -0.6, v: 0, w: 0 } })
    out.push({ kind: 'drawerSideRight', u: [bu1 - t, bu1], v: [bv0, bv1], w: [wBack, D], len: dd, wid: sideH, material: 'body', explode: { u: 0.6, v: 0, w: 0 } })
    out.push({ kind: 'drawerBack', u: [bu0 + t, bu1 - t], v: [bv0, bv1], w: [wBack, wBack + t], len: innerW, wid: sideH, material: 'body', explode: { u: 0, v: 0, w: -0.55 } })
    out.push({ kind: 'drawerBottom', u: [bu0 + t, bu1 - t], v: [bv0, bv0 + t], w: [wBack + t, D], len: innerW, wid: bottomDepth, material: 'body', explode: { u: 0, v: -0.35, w: 0.45 } })
  }
  return out
}

// مرز قائم و ارتفاع «فضای نما»ی هر طبقه در ارتفاع یونیت (V از کف).
// height همان ارتفاعی است که بین درب/کشوهای آن طبقه تقسیم می‌شود؛ فرم تنظیمات طبقات هم از
// همین تابع استفاده می‌کند تا عددی که به کاربر نشان می‌دهد دقیقا همان چیزی باشد که ساخته می‌شود.
export function floorBands(p, t = 18) {
  const H = Math.max(1, Number(p.height) || 0)
  const floors = floorsOf(p)
  const n = floors.length
  const bottomInset = hasBottomPanel(p.moduleId) && !isDrainer(floors[0]) ? t : 0
  const topInset = hasTopPanel(p.moduleId) ? t : 0
  const floorHeight = Math.max(1, (H - topInset - bottomInset - (n - 1) * t) / n)
  return floors.map((f, i) => {
    const v0 = bottomInset + i * (floorHeight + t)
    const v1 = v0 + floorHeight
    // نما «روکار» است و لبه‌ی بالایی و پایینی بدنه را می‌پوشاند؛ بین دو طبقه فقط ورق تقسیم
    // نصف می‌شود تا فاصله‌ی خالی بین نماها نماند.
    const bandBottom = i === 0 ? 0 : v0 - t / 2
    const bandTop = i === n - 1 ? H : v1 + t / 2
    return { id: f.id, v0, v1, bandBottom, bandTop, height: bandTop - bandBottom }
  })
}

// قطعات داخلی کابینت در مختصات محلی:
// u: روی عرض از لبه‌ی چپ، v: ارتفاع از کف، w: عمق از دیوار به سمت اتاق.
// kind: نوع قطعه. material: body یا facade. ارتفاع طبقات به‌طور مساوی بین تقسیم‌ها تقسیم می‌شود.
// کف و سقف ماژول: آب‌چکان کف ندارد، و اگر پایین‌ترین طبقه آب‌چکان باشد کف کلی هم حذف می‌شود.
export function cabinetPieces(p, t, gaps = DEFAULT_GAPS, profile = DEFAULT_HANDLE_PROFILE) {
  const { width: W, height: H, depth: D } = p
  const blind = blindInfo(p)
  // دستگیره‌ی مخفی: لبه‌ی نمای بالاترین طبقه‌ی کابینت زمینی از بالا و لبه‌ی نمای پایین‌ترین
  // طبقه‌ی کابینت هوایی از پایین به اندازه‌ی همین برش عقب می‌نشیند (پروفیل L در parts/scene3d)
  const handle = handleFit(p, profile)
  // درز درب و کشو (mm) از تنظیمات «درز درب و کشو» در موجودی انبار می‌آید
  const doorGap = Math.max(0, Number(gaps.door) || 0)
  const drawerGap = Math.max(0, Number(gaps.drawer) || 0)
  // طول برش: برای ماژول خمیده طول کمان جلو و برای بقیه همان u1−u0.
  // کنج گرد روی خود یونیت اثری ندارد (یونیت ساده است)؛ فقط تکه‌ی خم بیرون بغل‌ها اضافه می‌شود.
  const cutLen = (u0, u1) => Math.max(1, frontLength(p, u0, u1))

  const floors = floorsOf(p)
  const n = floors.length
  // ماژول‌های بدنه‌دار غیر کابینتی (کمد دیواری، کمد ایستاده، تی‌وی وال، جزیره) طبقه‌بندی کابینتی
  // ندارند؛ قطعه‌ی داخلی هم ندارند. بدون این محافظ، `bands[0]` خالی می‌شد و خواندن `.v0` خطا می‌داد.
  if (n === 0) return { pieces: [], floors, floorHeight: 0, bottomInset: 0, topInset: 0 }
  const bands = floorBands(p, t)
  // همان مقادیری که floorBands از آن‌ها استفاده می‌کند (برای خروجی و تقسیم قفسه‌ها)
  const bottomInset = bands[0].v0
  const topInset = H - bands[n - 1].v1
  const floorHeight = Math.max(1, bands[0].v1 - bands[0].v0)
  const pieces = []

  floors.forEach((f, i) => {
    const band = bands[i]
    const { v0, v1 } = band
    // نما «روکار» است؛ با دستگیره‌ی مخفی لبه‌ی بالای نمای بالاترین طبقه‌ی کابینت زمینی به اندازه‌ی
    // topCut پایین‌تر و لبه‌ی پایین نمای پایین‌ترین طبقه‌ی کابینت هوایی به اندازه‌ی bottomExtend
    // پایین‌تر از کف بدنه می‌آید (لبه‌ای که دست از زیر آن را می‌گیرد). حداقل ۲۰ میلی‌متر نما برای
    // هر طبقه می‌ماند تا با تنظیم بزرگ، هندسه معکوس نشود.
    const frontTop = i === n - 1 ? Math.min(band.bandTop, Math.max(band.bandBottom + 20, H - handle.topCut)) : band.bandTop
    const frontBottom =
      i === 0
        ? band.bandBottom - Math.min(handle.bottomExtend, Math.max(0, band.bandTop - band.bandBottom - 20))
        : band.bandBottom

    // تقسیم بین این طبقه و طبقه‌ی بالایی؛ زیر آب‌چکان تقسیم نیست تا آب به پایین بچکد
    if (i < n - 1 && !isDrainer(floors[i + 1])) {
      pieces.push({ kind: 'divider', u: [t, W - t], v: [v1, v1 + t], w: [0, D], len: cutLen(t, W - t), wid: D, material: 'body' })
    }

    // بخش کور پنل ندارد؛ در سه‌بعدی و لیست برش دیده نمی‌شود (فقط هاشور دوبعدی)

    if (f.mode === 'drainer') {
      // آب‌چکان: درب عمودی بدون قفسه و بدون کف، فقط روی بخش باز (با درز دور تا دور)
      const du = [blind.open[0] + doorGap / 2, blind.open[1] - doorGap / 2]
      const dv = [frontBottom + doorGap / 2, frontTop - doorGap / 2]
      pieces.push({
        kind: 'drainerFront',
        u: du,
        v: dv,
        w: [D, D + t],
        len: cutLen(du[0], du[1]),
        wid: dv[1] - dv[0],
        material: 'facade',
      })
      return
    }

    const shelfDepth = Math.min(f.shelfDepth, D - t)
    const shelves = f.mode === 'drawer' ? 0 : shelfCountOf(f)
    if (shelves > 0) {
      // جای قفسه‌ها از shelfPositions می‌آید: مساوی (فرمول قبلی) یا دستی
      shelfPositions(f, floorHeight, t).forEach((offset) => {
        const y = v0 + offset
        pieces.push({ kind: 'shelf', u: [t, W - t], v: [y - t / 2, y + t / 2], w: [t, t + shelfDepth], len: cutLen(t, W - t), wid: shelfDepth, material: 'body' })
      })
    }

    if (f.mode === 'door') {
      // تک‌در: یک درب روی بخش باز. دودر: دو درب هم‌اندازه کنار هم.
      // هر درز doorGap است: نصفش از هر لبه‌ی بیرونی و یک درز کامل بین دو درب.
      const kind = f.doorType === 'vertical' ? 'frontVertical' : 'front'
      // هر طبقه تعداد درب خودش را دارد؛ اگر نداشته باشد مقدار قدیمی کل ماژول خوانده می‌شود
      const doorCount = doorCountOf(f, p)
      // درب فقط روی بخش باز می‌آید
      const usable = Math.max(1, blind.openWidth - doorGap * doorCount)
      const part = usable / doorCount
      const dv = [frontBottom + doorGap / 2, frontTop - doorGap / 2]
      for (let k = 0; k < doorCount; k++) {
        const u0 = blind.open[0] + doorGap / 2 + k * (part + doorGap)
        pieces.push({
          kind,
          u: [u0, u0 + part],
          v: dv,
          w: [D, D + t],
          len: cutLen(u0, u0 + part),
          wid: dv[1] - dv[0],
          material: 'facade',
        })
      }
    }
    if (f.mode === 'drawer') {
      // جعبه‌ی هر کشو (کف، دو بغل و پشت): در سه‌بعدی، نقشه‌ی انفجاری، ریز قطعات و لیست برش
      drawerBoxPieces(p, t, f, band.bandBottom, frontTop, blind).forEach((pc) => pieces.push(pc))
      // نمای کشوها مرزهای همین طبقه را بین خودشان تقسیم می‌کنند (روکار، مثل درب)
      // ارتفاع‌ها از قاعده‌ی استاندارد/مساوی/دستی می‌آید: مثلا ۳ کشو در ۷۰۰ → ۱۴۰+۲۸۰+۲۸۰
      const drawCount = Math.max(1, Math.round(Number(f.drawerCount) || 1))
      // heights از بالا به پایین است و حلقه از پایین به بالا می‌چیند
      const heights = drawerFrontHeights(f, frontTop - frontBottom, drawCount)
      // نمای کشو با درز از بالا و پایین؛ عرض هم به اندازه‌ی نصف درز از هر طرف کمتر است
      const du = [blind.open[0] + drawerGap / 2, blind.open[1] - drawerGap / 2]
      let vTop = frontBottom
      for (let k = 0; k < drawCount; k++) {
        const h = heights[drawCount - 1 - k]
        const dv0 = vTop + drawerGap / 2
        const dv1 = vTop + h - drawerGap / 2
        vTop += h
        pieces.push({
          kind: 'drawerFront',
          u: du,
          v: [dv0, dv1],
          w: [D, D + t],
          len: cutLen(du[0], du[1]),
          wid: dv1 - dv0,
          material: 'facade',
        })
      }
    }
  })

  return { pieces, floors, floorHeight, bottomInset, topInset }
}

// قطعات داخلی برای لیست برش: قفسه‌ها، تقسیم‌ها، درب‌ها و جعبه‌ی کشوها
// قطعات مشابه یکی می‌شوند و تعدادشان جمع می‌شود.
// doorFrame > 0 (سبک کلاسیک، فاز ۲): هر درب/درب آب‌چکان/جلوی کشو قابدار می‌شود — دو ترکه‌ی عمودی،
// دو ترکه‌ی افقی و یک پنل وسط (به جای یک ردیف درب صاف).
export function cabinetPartRows(p, t, gaps = DEFAULT_GAPS, cutRows = null, notchRows = null, profile = DEFAULT_HANDLE_PROFILE, doorFrame = 0) {
  // همه‌ی ردیف‌ها از همان قطعاتی ساخته می‌شوند که در سه‌بعدی دیده می‌شوند؛ پس جعبه‌ی کشو
  // (کف، بغل سمت راست، بغل سمت چپ و پشت) هم دقیقاً همان‌جا هست که در نقشه‌ی انفجاری می‌بینید.
  const { pieces } = cabinetPieces(p, t, gaps, profile)
  const rows = pieces.flatMap((pc) => {
    // نما (درب، درب آب‌چکان، جلوی کشو): برش مانع دیوار/ستون روی نما نمی‌افتد و ابعاد برش همان
    // طول و ارتفاع خود قطعه است (بازه‌ی w برای نما فقط ضخامت درب است، نه عرض آن).
    if (pc.material === 'facade') {
      const label = pieceLabel(pc.kind)
      const ff = doorFrameParts(pc.len, pc.wid, doorFrame)
      if (ff) {
        return [
          { partName: `${label} · قاب عمودی`, ...ff.stile, material: 'facade' },
          { partName: `${label} · قاب افقی`, ...ff.rail, material: 'facade' },
          { partName: `${label} · پنل وسط`, ...ff.field, material: 'facade' },
        ]
      }
      return [
        {
          partName: label,
          length: Math.max(1, Math.round(pc.len)),
          width: Math.max(1, Math.round(pc.wid)),
          quantity: 1,
          material: 'facade',
        },
      ]
    }
    const cuts = cutRows ? cutRows(pc) : null
    const ranges = cuts && cuts.length ? cuts : [{ u0: pc.u[0], u1: pc.u[1], w0: pc.w[0], w1: pc.w[1] }]
    const notches = notchRows ? notchRows(pc) : null
    return ranges.map((cut) => ({
      partName: pieceLabel(pc.kind),
      length: Math.max(1, cut.u1 - cut.u0),
      width: Math.max(1, cut.w1 - cut.w0),
      quantity: 1,
      material: pc.material,
      ...(notches && notches.length ? { notches } : {}),
    }))
  })
  return mergeRows(rows)
}

function mergeRows(rows) {
  const map = new Map()
  rows.forEach((r) => {
    const key = [r.partName, r.length, r.width, r.material].join('|')
    const prev = map.get(key)
    if (prev) prev.quantity += r.quantity
    else map.set(key, { ...r })
  })
  return [...map.values()]
}
