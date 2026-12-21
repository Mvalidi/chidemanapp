import { cabinetPieces, isCabinetModule, blindInfo, handleTypeOf } from './cabinet.js'
import { wallsOf, leftEdge, plinthLift, isBuiltModule, EXTRA_PANEL_IDS, isCoffeeBar } from './layout.js'
import { HARDWARE_ITEMS, DEFAULT_HARDWARE_RULES } from './hardwareConfig.js'

const round2 = (x) => Math.round(x * 100) / 100

// قواعد ذخیره‌شده ممکن است ناقص، صفرشده یا خالی باشند؛ مقدار نامعتبر با پیش‌فرض جبران می‌شود
// تا نقاط یراق روی نقشه به‌خاطر داده‌ی قدیمی ناپدید نشوند.
function normalizeRules(rules) {
  const out = { ...DEFAULT_HARDWARE_RULES }
  Object.entries(rules || {}).forEach(([key, value]) => {
    if (key in out && Number.isFinite(value) && value >= 0) out[key] = value
  })
  if (Object.values(out).every((v) => v === 0)) return { ...DEFAULT_HARDWARE_RULES }
  return out
}

// رنگ و برچسب هر نوع نقطه‌ی یراق در نقشه‌ی دوبعدی و سه‌بعدی
export const MARKER_STYLE = {
  hinge: { label: 'لولا', color: 0xf59e0b },
  gas: { label: 'جک گاز', color: 0xf97316 },
  rail: { label: 'ریل کشو', color: 0x22d3ee },
  handle: { label: 'دستگیره', color: 0xa3e635 },
  leveler: { label: 'پایه‌ی تنظیم', color: 0xe879f9 },
}

export const markerHex = (color) => `#${color.toString(16).padStart(6, '0')}`

// n عدد یکنواخت بین a و b
function spread(n, a, b) {
  if (n <= 0) return []
  if (n === 1) return [(a + b) / 2]
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
}

// تعداد لولای یک درب افقی بر اساس ارتفاعش
export function hingesFor(height, rules) {
  return height > rules.hingeHeightLimit ? rules.hingesAboveLimit : rules.hingesBelowLimit
}

// محیط پروژه (mm): مجموع طول دیوارهایی که حداقل یک ماژول دارند
export function roomPerimeter(layout) {
  return wallsOf(layout).reduce((sum, { id }) => sum + (layout.placements.some((p) => p.wall === id) ? layout.walls[id] : 0), 0)
}

// نقاط یراق. x: مختصات روی دیوار (از لبه‌ی چپ دیوار)، y: ارتفاع مطلق از کف،
// w: عمق از دیوار به سمت اتاق. این نقاط هم در دوبعدی و هم در سه‌بعدی رسم می‌شوند.
export function hardwareMarkers(layout, t, rulesIn, profile) {
  const rules = normalizeRules(rulesIn)
  const out = []
  const plinth = layout.plinth || 0

  layout.placements.forEach((p) => {
    const wallLength = layout.walls[p.wall]
    const baseX = leftEdge(p, wallLength)
    const lift = p.elevation + plinthLift(p.moduleId, plinth)
    const push = (type, u, v, w) => out.push({ type, wall: p.wall, x: baseX + u, y: v, w })

    if (p.moduleId === 'base-cabinet') {
      spread(rules.levelersPerBase, t + 40, p.width - t - 40).forEach((u, i) =>
        push('leveler', u, lift + 15, i % 2 === 0 ? 40 : p.depth - 40),
      )
    }
    // کمد ایستاده و کمد دیواری و «کافی بار» روی زمین می‌ایستند و پاخور ندارند؛ مثل کابینت زمینی پایه‌ی تنظیم می‌گیرند
    if (p.moduleId === 'tall-cabinet' || p.moduleId === 'wardrobe-wall' || (isCoffeeBar(p.moduleId) && (Number(p.elevation) || 0) <= 5)) {
      spread(rules.levelersPerBase, t + 40, p.width - t - 40).forEach((u, i) =>
        push('leveler', u, lift + 15, i % 2 === 0 ? 40 : p.depth - 40),
      )
    }
    if (!isCabinetModule(p.moduleId)) {
      // ماژول‌های بدنه‌دار غیر کابینتی (کمد دیواری، کمد ایستاده، تی‌وی وال، جزیره):
      // یک درب روی کل جلو می‌آید؛ لولا و دستگیره‌اش مثل درب کابینت حساب می‌شود.
      if (!isBuiltModule(p.moduleId) || !p.hasFront) return
      const top = lift + p.height
      const inset = Math.min(80, p.height / 4)
      const frontW = p.depth + 8 // یراق کمی جلوتر از صفحه‌ی درب
      spread(hingesFor(p.height, rules), lift + inset, top - inset).forEach((v) => push('hinge', 30, v, frontW))
      spread(rules.handlesPerFront, Math.min(100, p.width / 3), p.width - Math.min(100, p.width / 3)).forEach((u) =>
        push('handle', u, top - 40, frontW),
      )
      return
    }

    // دستگیره‌ی مخفی (پروفیل L زیر صفحه / لبه‌ی پایین درب هوایی): دستگیره‌ی روکار در یراق‌آلات
    // حساب نمی‌شود؛ نه در لیست یراق و قطعات و نه در نمای سه‌بعدی/نقشه.
    const hiddenHandle = handleTypeOf(p) === 'hidden-l'
    cabinetPieces(p, t, undefined, profile).pieces.forEach((pc) => {
      const frontW = pc.w[1] + 8 // یراق کمی جلوتر از صفحه‌ی درب
      const top = pc.v[1] + lift
      const inset = Math.min(80, (pc.v[1] - pc.v[0]) / 4)
      const bottomV = pc.v[0] + inset + lift

      if (pc.kind === 'front') {
        spread(hingesFor(pc.v[1] - pc.v[0], rules), bottomV, top - inset).forEach((v) => push('hinge', pc.u[0] + 30, v, frontW))
        if (!hiddenHandle) spread(rules.handlesPerFront, pc.u[0] + 100, pc.u[1] - 100).forEach((u) => push('handle', u, top - 40, frontW))
      }
      if (pc.kind === 'frontVertical' || pc.kind === 'drainerFront') {
        spread(rules.gasPerVerticalDoor, pc.u[0] + 80, pc.u[1] - 80).forEach((u) => push('gas', u, top - 40, frontW))
        spread(rules.hingesPerVerticalDoor, pc.u[0] + 30, pc.u[1] - 30).forEach((u) => push('hinge', u, top - 30, frontW))
        // درب لولا عمودی (بالابر) هم مثل بقیه‌ی درب‌ها دستگیره دارد؛ چون از پایین باز می‌شود،
        // دستگیره نزدیک لبه‌ی پایین درب می‌نشیند. با دستگیره‌ی مخفی، دستگیره‌ی روکار حذف می‌شود.
        if (!hiddenHandle) {
          spread(rules.handlesPerFront, pc.u[0] + 100, pc.u[1] - 100).forEach((u) =>
            push('handle', u, pc.v[0] + lift + 45, frontW),
          )
        }
      }
      if (pc.kind === 'drawerFront') {
        const mid = (pc.v[0] + pc.v[1]) / 2 + lift
        if (!hiddenHandle) spread(rules.handlesPerFront, pc.u[0] + 100, pc.u[1] - 100).forEach((u) => push('handle', u, top - 40, frontW))
        // ریل روی سمت کنج کور قرار نمی‌گیرد (آنجا پنل پر است)
        const blind = blindInfo(p)
        for (let k = 0; k < rules.railsPerDrawer; k++) {
          if (!(blind.on && blind.side === 'left')) push('rail', t + 5, mid, p.depth / 2)
          if (!(blind.on && blind.side === 'right')) push('rail', p.width - t - 5, mid, p.depth / 2)
        }
      }
    })
  })
  return out
}

// ردیف‌های یراق با تعداد و قیمت. هر جفت ریل دو نقطه دارد؛ ریل آویز بر حسب متر طول کابینت‌های هوایی.
export function hardwareRows(layout, t, rules, prices, profile) {
  const markers = hardwareMarkers(layout, t, rules, profile)
  const count = (type) => markers.filter((m) => m.type === type).length
  // «بدنه اضافه» فقط یک ورق است، بدنه‌ی مستقل با اتصال (اسبی/مینی‌فیکس) نیست
  const carcasses = layout.placements.filter((p) => isBuiltModule(p.moduleId) && !EXTRA_PANEL_IDS.includes(p.moduleId)).length
  const wallRailMm = wallsOf(layout).reduce((sum, { id }) => {
    const items = layout.placements.filter((p) => p.wall === id && p.moduleId === 'wall-cabinet')
    if (items.length === 0) return sum
    const wallLength = layout.walls[id]
    const lefts = items.map((p) => leftEdge(p, wallLength))
    const rights = items.map((p, i) => lefts[i] + p.width)
    return sum + Math.max(...rights) - Math.min(...lefts)
  }, 0)

  const quantities = {
    hinge: count('hinge'),
    gas: count('gas'),
    rail: count('rail') / 2,
    handle: count('handle'),
    leveler: count('leveler'),
    connector: carcasses * rules.connectorsPerCarcass,
    wallRail: round2(wallRailMm / 1000),
    meter: round2(roomPerimeter(layout) / 1000),
  }

  return HARDWARE_ITEMS.map((item) => {
    const quantity = quantities[item.id]
    const unitPrice = prices[item.id] || 0
    return { ...item, quantity, unitPrice, total: round2(quantity * unitPrice) }
  })
}
