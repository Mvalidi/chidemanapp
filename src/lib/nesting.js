import { MATERIAL_LABELS } from './parts.js'
import { dimText } from './format.js'

const round2 = (x) => Math.round(x * 100) / 100

// ترتیب نمایش انواع ورق
export const MATERIAL_ORDER = ['body', 'facade', 'back', 'top', 'plinth', 'crown']

// پیشوند کد قطعه در هر نوع ورق؛ روی نقشه‌ی ورق و در لیست چاپی دیده می‌شود
export const MATERIAL_CODES = { body: 'B', facade: 'F', back: 'K', top: 'T', plinth: 'P', crown: 'C' }

// گروه نوار لبه‌ی هر نوع ورق: نوار بدنه، نوار نما و نوار صفحه/پاخور/تاج
export const BAND_GROUPS = { body: 'body', facade: 'facade', top: 'other', plinth: 'other', crown: 'other' }

// چهار وجه نوار، به زبان کارگاه نه به زبان نقشه.
// در داده‌های قطعه `length` امتداد رو به جلو (لبه‌ی دید) و `width` عمق است؛
// پس دو لبه‌ی طول همان «جلو» و «پشت» و دو لبه‌ی عرض همان «کنار چپ» و «کنار راست» هستند.
// در پیکر انتخاب وجه (EdgePicker) همین چهار وجه دور یک مستطیل چیده می‌شوند تا جای هر کدام معلوم باشد.
export const EDGE_SIDES = [
  { id: 'T', label: 'جلو (لبه‌ی طول)', short: 'جلو', side: 'top' },
  { id: 'B', label: 'پشت (لبه‌ی طول)', short: 'پشت', side: 'bottom' },
  { id: 'L', label: 'کنار چپ (لبه‌ی عرض)', short: 'کنار چپ', side: 'left' },
  { id: 'R', label: 'کنار راست (لبه‌ی عرض)', short: 'کنار راست', side: 'right' },
]
export const MAX_BAND_EDGES = EDGE_SIDES.length

// پیش‌فرض هر نوع ورق: نما دور تا دور؛ بدنه، صفحه، پاخور و تاج فقط لبه‌ی جلو (یک لبه‌ی طول)؛ پشت بدون نوار.
// این مقدار برای هر قطعه ذخیره می‌شود (part.edges) و از «ریز قطعات» سه‌بعدی یا «پروژه و قطعات» قابل ویرایش است.
export const BAND_EDGES = { facade: 'TBLR', body: 'T', top: 'T', plinth: 'T', crown: 'T', back: '' }

// نگاشت عدد قدیمی (۰..۴) به وجه‌ها. همان قرارداد قبلی است تا متراژ نوار و مبلغ فاکتور عوض نشود:
// ۱ = یک لبه‌ی طول، ۲ = دو لبه‌ی طول، ۳ = دو طول + یک عرض، ۴ = دور تا دور.
export const LEGACY_EDGES = { 0: '', 1: 'T', 2: 'TB', 3: 'TBR', 4: 'TBLR' }

export function defaultEdges(material) {
  return BAND_EDGES[material] ?? ''
}

// وجه نوار را به شکل استاندارد «رشته‌ی مرتب TBLR» برمی‌گرداند.
// عدد (نسخه‌ی قبلی)، رشته (نسخه‌ی جدید) و آبجکت {top,bottom,left,right} را می‌پذیرد.
// خالی (null/undefined) یعنی «پیش‌فرض همان نوع ورق»؛ رشته‌ی خالی یعنی «بدون نوار».
export function canonicalEdges(value, material = 'body') {
  if (value === undefined || value === null) return defaultEdges(material)
  if (typeof value === 'number') {
    const n = Math.max(0, Math.min(MAX_BAND_EDGES, Math.round(value)))
    return LEGACY_EDGES[n] || ''
  }
  if (typeof value === 'string') {
    const chars = new Set(value.toUpperCase().split(''))
    return EDGE_SIDES.filter((s) => chars.has(s.id)).map((s) => s.id).join('')
  }
  if (typeof value === 'object') {
    const flags = { T: value.T ?? value.top, B: value.B ?? value.bottom, L: value.L ?? value.left, R: value.R ?? value.right }
    return EDGE_SIDES.filter((s) => Boolean(flags[s.id])).map((s) => s.id).join('')
  }
  return ''
}

// تعداد وجه نوار (۰ تا ۴)
export function edgeCount(value, material) {
  return canonicalEdges(value, material).length
}

// یک وجه را روشن/خاموش می‌کند و رشته‌ی مرتب برمی‌گرداند
export function toggleEdge(value, side, material = 'body') {
  const set = new Set(canonicalEdges(value, material).split('').filter(Boolean))
  if (set.has(side)) set.delete(side)
  else set.add(side)
  return EDGE_SIDES.filter((s) => set.has(s.id)).map((s) => s.id).join('')
}

// متن خوانا برای چاپ و جدول: «جلو»، «جلو و پشت»، «جلو + کنار چپ» یا «دور تا دور»
export function edgeLabel(value, material) {
  const edges = canonicalEdges(value, material)
  if (!edges) return 'بدون نوار'
  if (edges === 'TBLR') return 'دور تا دور'
  if (edges === 'TB') return 'جلو و پشت'
  return EDGE_SIDES.filter((s) => edges.includes(s.id)).map((s) => s.short).join(' + ')
}

// متراژ نوار هر قطعه: هر لبه‌ی طول به اندازه‌ی طول و هر لبه‌ی عرض به اندازه‌ی عرض
export function bandMeters(value, length, width, material) {
  const edges = canonicalEdges(value, material)
  if (!edges) return 0
  const L = Math.max(0, Number(length) || 0)
  const W = Math.max(0, Number(width) || 0)
  let mm = 0
  if (edges.includes('T')) mm += L
  if (edges.includes('B')) mm += L
  if (edges.includes('L')) mm += W
  if (edges.includes('R')) mm += W
  return round2(mm / 1000)
}

// تعداد لبه و متراژ نوار یک قطعه؛ مقدار ذخیره‌شده روی قطعه اولویت دارد
function bandInfo(material, length, width, edges) {
  const canonical = canonicalEdges(edges, material)
  return { edges: canonical, edgeCount: canonical.length, meters: bandMeters(canonical, length, width) }
}

// جهت‌گیری یک قطعه روی ورق.
// ورق بدون رگه: هر جهتی که جا شود (چرخش آزاد).
// ورق طرح‌دار: جهت را رگه تعیین می‌کند؛ رگه‌ی قطعه باید هم‌راستای رگه‌ی ورق قرار بگیرد.
// رگه‌ی «آزاد» روی ورق طرح‌دار چرخانده نمی‌شود (همان طول روی طول ورق).
function orient(length, width, usableL, usableW, sheet, partGrain, preferSwap = false) {
  const fits = (w, h) => w <= usableL && h <= usableW
  // swap یعنی قطعه ۹۰ درجه چرخیده روی ورق می‌نشیند؛ شکل کمانی هم باید بچرخد
  if (!sheet.patterned) {
    // ترتیب امتحان جهت‌ها: حالت عادی «طول روی طول ورق»، حالت بهینه «عرض روی طول ورق»
    const order = preferSwap
      ? [
          [width, length],
          [length, width],
        ]
      : [
          [length, width],
          [width, length],
        ]
    for (const [w, h] of order) {
      if (fits(w, h)) return { w, h, swap: w === width && h === length && length !== width }
    }
    return null
  }
  const grainAlongWidth = sheet.grain === 'width'
  let w = length
  let h = width
  if (partGrain === 'length') {
    // طول قطعه هم‌راستای رگه‌ی ورق
    if (grainAlongWidth) {
      w = width
      h = length
    }
  } else if (partGrain === 'width') {
    // عرض قطعه هم‌راستای رگه‌ی ورق
    if (!grainAlongWidth) {
      w = width
      h = length
    }
  }
  if (!fits(w, h)) return null
  return { w, h, swap: w === width && h === length && length !== width }
}

// جهت‌های ممکن یک قطعه روی ورق: برای ورق ساده هر دو جهت (اگر جا شوند) و برای ورق طرح‌دار
// فقط جهتی که رگه را رعایت می‌کند. خروجی بدون تکرار است.
function orientationsFor(it, usableL, usableW, sheet) {
  const list = []
  const add = (o) => {
    if (!o) return
    if (!list.some((x) => x.w === o.w && x.h === o.h)) list.push(o)
  }
  add(orient(it.length, it.width, usableL, usableW, sheet, it.grain, false))
  add(orient(it.length, it.width, usableL, usableW, sheet, it.grain, true))
  return list
}

// ترتیب قطعه‌ها پیش از چیدن؛ هر ترتیب یک راهبرد متفاوت است و همه‌شان امتحان می‌شوند
const SORT_ORDERS = {
  // بلندترین ارتفاع اول (قفسه‌های منظم‌تر)
  height: (a, b) => b.h - a.h || b.w - a.w,
  // پهن‌ترین اول
  width: (a, b) => b.w - a.w || b.h - a.h,
  // بزرگ‌ترین مساحت اول
  area: (a, b) => b.w * b.h - a.w * a.h || b.h - a.h || b.w - a.w,
  // بلندترین ضلع اول
  long: (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
}

export const NEST_ORDERS = Object.keys(SORT_ORDERS)

// جست‌وجوی قفسه‌ی مناسب برای قطعه با جهت مشخص؛ fit = 'first' اولین جای مناسب و
// fit = 'best' تنگ‌ترین جای مناسب (کمترین فضای خالی ارتفاع، بعد کمترین فضای خالی عرض).
function findShelf(sheets, o, usableL, minStrip, fit) {
  let best = null
  for (const current of sheets) {
    for (const shelf of current.shelves) {
      if (o.h > shelf.h + 1e-6) continue
      const end = shelf.nextX + o.w
      if (end > usableL + 1e-6) continue
      if (!stripOk(usableL - end, minStrip)) continue
      const cand = { sheet: current, shelf, slackH: shelf.h - o.h, slackW: usableL - end }
      if (!best) {
        best = cand
        if (fit !== 'best') return best
        continue
      }
      if (
        cand.slackH < best.slackH - 1e-6 ||
        (Math.abs(cand.slackH - best.slackH) <= 1e-6 && cand.slackW < best.slackW - 1e-6)
      ) {
        best = cand
      }
    }
  }
  return best
}

// فاصله‌ی ناحیه‌ی قابل برش از هر لبه‌ی ورق: حاشیه‌ی ضایعات + یک عرض برش برای «برش تریم» اول.
// بدون این عرض برش، تیغه‌ی تریم از خودِ قطعه کم می‌کرد.
export function trimOffset(sheet) {
  return Math.max(0, Number(sheet && sheet.wasteMargin) || 0) + Math.max(0, Number(sheet && sheet.kerf) || 0)
}

// باقی‌مانده‌ای که بعد از گذاشتن قطعه در نوار می‌ماند، یا صفر است یا باید به اندازه‌ی
// «حداقل عرض نوار قابل برش» باشد؛ وگرنه یک نوار باریک بی‌مصرف (و خطرناک برای گیره‌ی اره) می‌ماند.
function stripOk(remainder, minStrip) {
  return remainder <= 1e-6 || remainder >= minStrip - 1e-6
}

// چیدن قطعات یک نوع ورق با روش قفسه‌ای (shelf) گیلوتینی: هر قفسه یک نوار افقی است،
// بلندترین قطعه‌های قفسه ارتفاع آن را تعیین می‌کند و بین قطعه‌ها فاصله‌ی kerf می‌ماند.
// گزینه‌ها: preferSwap (اولویت جهت ۹۰° چرخیده)، sortBy (ترتیب قطعه‌ها)،
// fit ('first'|'best' انتخاب قفسه) و auto (انتخاب جهت هر قطعه هنگام چیدن).
// همین مدل گیلوتینی است که ترتیب برش کارگاه و باقی‌مانده‌ها بر اساس آن ساخته می‌شوند.
function nestMaterial(material, items, sheet, options = {}) {
  const { preferSwap = false, sortBy = 'height', fit = 'first', auto = false } = options
  const { length: sheetLength, width: sheetWidth, kerf } = sheet
  const trim = trimOffset(sheet)
  const usableL = sheetLength - 2 * trim
  const usableW = sheetWidth - 2 * trim
  const minStrip = Math.max(0, Number(sheet.minStrip) || 0)
  const offcutMin = Math.max(0, Number(sheet.offcutMin) || 0)
  const sheets = []
  const oversized = []

  const prepared = []
  items.forEach((it) => {
    // همه‌ی جهت‌های مجاز این قطعه (برای ورق طرح‌دار معمولاً یکی)
    const alts = orientationsFor(it, usableL, usableW, sheet)
    if (alts.length) {
      const primary = preferSwap && alts.length > 1 ? alts[1] : alts[0]
      prepared.push({ ...it, w: primary.w, h: primary.h, swap: primary.swap, alts })
      return
    }
    // دلیل جاماندن: ابعاد بزرگ‌تر از ورق است یا رگه اجازه‌ی چرخش نمی‌دهد
    const fitsFree = (it.length <= usableL && it.width <= usableW) || (it.width <= usableL && it.length <= usableW)
    oversized.push({ ...it, reason: fitsFree && sheet.patterned ? 'grain' : 'size' })
  })
  const compare = SORT_ORDERS[sortBy] || SORT_ORDERS.height
  prepared.sort(compare)

  prepared.forEach((it) => {
    // گزینه‌های جهت این قطعه: در حالت auto هر دو جهت (اگر ممکن باشد) امتحان می‌شود
    const opts = auto ? it.alts : [{ w: it.w, h: it.h, swap: it.swap }]
    let pick = null
    opts.forEach((o) => {
      const hit = findShelf(sheets, o, usableL, minStrip, fit)
      if (!hit) return
      const cand = { sheet: hit.sheet, shelf: hit.shelf, o, slackH: hit.slackH, slackW: hit.slackW }
      if (
        !pick ||
        cand.slackH < pick.slackH - 1e-6 ||
        (Math.abs(cand.slackH - pick.slackH) <= 1e-6 && cand.slackW < pick.slackW - 1e-6)
      ) {
        pick = cand
      }
    })

    let targetSheet
    let shelf
    let chosen
    if (pick) {
      targetSheet = pick.sheet
      shelf = pick.shelf
      chosen = pick.o
    } else {
      // قفسه‌ی جدید: کوتاه‌ترین ارتفاع (در حالت auto) تا ورق کمتری هدر برود
      chosen = [...opts].sort((a, b) => a.h - b.h || b.w - a.w)[0]
      let current = sheets[sheets.length - 1]
      const gap = current && current.shelves.length ? kerf : 0
      if (!current || current.usedH + gap + chosen.h > usableW + 1e-6) {
        current = { shelves: [], placements: [], usedH: 0 }
        sheets.push(current)
      }
      const y = current.usedH + (current.shelves.length ? kerf : 0)
      shelf = { index: current.shelves.length + 1, y, h: chosen.h, nextX: 0, items: [] }
      current.shelves.push(shelf)
      current.usedH = y + chosen.h
      targetSheet = current
    }

    const band = bandInfo(material, it.length, it.width, it.edges)
    const placement = {
      x: trim + shelf.nextX,
      y: trim + shelf.y,
      w: chosen.w,
      h: chosen.h,
      label: it.label,
      moduleName: it.moduleName,
      dims: dimText(it.length, it.width),
      // ابعاد و ورق قطعه پیش از چرخش: برای جور کردن کد قطعه با ردیف‌های لیست برش
      length: it.length,
      width: it.width,
      grain: it.grain || 'none',
      sheetId: it.sheetId || '',
      // قطعه‌ی کمانی: مرز واقعی قطعه برای رسم روی ورق (null یعنی مستطیل ساده)
      arc: it.arc || null,
      outline: it.outline || null,
      holes: it.holes || null,
      grooves: it.grooves || [],
      swap: Boolean(chosen.swap),
      // چرخش قطعه روی ورق و وجه‌های نوار
      rot: chosen.swap ? 90 : 0,
      edges: band.edges,
      edgeCount: band.edgeCount,
      bandMeters: band.meters,
      shelf: shelf.index,
    }
    targetSheet.placements.push(placement)
    shelf.items.push(placement)
    shelf.nextX += chosen.w + kerf
  })

  const sheetArea = (sheetLength * sheetWidth) / 1e6
  const usedArea = prepared.reduce((s, it) => s + (it.w * it.h) / 1e6, 0)

  // ترتیب برش گیلوتین هر ورق: نوارهای افقی از بالا و عرض قطعات هر نوار از چپ.
  // اپراتور اره دقیقاً همین ترتیب را اجرا می‌کند.
  function cutsOf(current) {
    return current.shelves.map((shelf) => ({
      no: shelf.index,
      fromEdge: Math.round(trim + shelf.y),
      height: Math.round(shelf.h),
      widths: shelf.items.map((p) => Math.round(p.w)),
      labels: shelf.items.map((p) => p.label),
      count: shelf.items.length,
    }))
  }

  // باقی‌مانده‌های قابل نگهداری: نوار آزاد انتهای هر قفسه و نوار پایین ورق
  function leftoversOf(current) {
    const out = []
    const last = current.shelves[current.shelves.length - 1]
    const usedBottom = last ? last.y + last.h : 0
    const stripH = usableW - usedBottom
    if (stripH >= offcutMin && usableL >= offcutMin) {
      out.push({ where: 'نوار پایین ورق', length: Math.round(usableL), width: Math.round(stripH) })
    }
    current.shelves.forEach((shelf) => {
      const free = usableL - shelf.nextX
      if (free >= offcutMin && shelf.h >= offcutMin) {
        out.push({ where: `انتهای نوار ${shelf.index}`, length: Math.round(free), width: Math.round(shelf.h) })
      }
    })
    return out
  }

  const result = sheets.map((current, i) => {
    const area = current.placements.reduce((sum, p) => sum + (p.w * p.h) / 1e6, 0)
    return {
      index: i + 1,
      placements: current.placements,
      usedArea: round2(area),
      wastePercent: round2((1 - area / sheetArea) * 100),
      cuts: cutsOf(current),
      leftovers: leftoversOf(current),
    }
  })

  return {
    material,
    label: MATERIAL_LABELS[material] || material,
    sheet,
    trim,
    sheets: result,
    sheetCount: result.length,
    sheetArea: round2(result.length * sheetArea),
    usedArea: round2(usedArea),
    wastePercent: result.length ? round2((1 - usedArea / (result.length * sheetArea)) * 100) : 0,
    partCount: prepared.length,
    oversized,
    cutCount: result.reduce((s, sh) => s + sh.cuts.reduce((c, row) => c + row.count + 1, 0), 0),
    leftoverCount: result.reduce((s, sh) => s + sh.leftovers.length, 0),
  }
}


// جمع نوار لبه به تفکیک گروه (بدنه، نما، صفحه/پاخور/تاج): تعداد لبه، متراژ، نوار انتخاب‌شده و هزینه.
// purchaseMeters متراژ خرید است (متراژ واقعی + درصد ضایعات سر رول و برش)؛ هزینه‌ی فاکتور
// مثل قبل روی متراژ واقعی می‌ماند تا مبلغ‌های قبلی عوض نشوند.
export function bandUsage(nest, edgeBands = [], edgeBandIds = {}, wastePercent = 0) {
  const groups = [
    { key: 'body', label: 'بدنه' },
    { key: 'facade', label: 'نما' },
    { key: 'other', label: 'صفحه، پاخور و تاج' },
  ]
  const padding = Math.max(0, Number(wastePercent) || 0) / 100
  return groups.map((g) => {
    let edges = 0
    let meters = 0
    nest.materials.forEach((m) => {
      if (BAND_GROUPS[m.material] !== g.key) return
      m.sheets.forEach((s) =>
        s.placements.forEach((p) => {
          if (!p.edgeCount) return
          edges += p.edgeCount
          meters += p.bandMeters
        }),
      )
    })
    const band = edgeBands.find((b) => b.id === edgeBandIds[g.key]) || null
    const rounded = round2(meters)
    const purchase = round2(rounded * (1 + padding))
    const price = (band && band.pricePerMeter) || 0
    return {
      ...g,
      edges,
      meters: rounded,
      purchaseMeters: purchase,
      band,
      cost: Math.round(rounded * price),
      purchaseCost: Math.round(purchase * price),
    }
  })
}

// نتیجه‌ی چیدمان یک بار حساب می‌شود و تا وقتی همان آرایه‌ی قطعات و همان sheetMap
// سر جایشان باشند، «لیست برش» و «پیش‌فاکتور» همان نتیجه را می‌بینند (نه دو بار محاسبه).
let nestCache = null

// مقایسه‌ی دو چیدمان: ورق کمتر، بعد ضایعات کمتر، بعد برش کمتر
function betterNest(a, b) {
  if (a.sheetCount !== b.sheetCount) return a.sheetCount < b.sheetCount
  if (Math.abs(a.wastePercent - b.wastePercent) > 0.005) return a.wastePercent < b.wastePercent
  if (a.cutCount !== b.cutCount) return a.cutCount < b.cutCount
  return false
}

// امتحان همه‌ی راهبردهای چیدن برای یک نوع ورق و برگرداندن بهترین نتیجه
function bestNest(material, items, sheet) {
  const candidates = []
  NEST_ORDERS.forEach((sortBy) => {
    candidates.push(nestMaterial(material, items, sheet, { sortBy, fit: 'first' }))
    candidates.push(nestMaterial(material, items, sheet, { sortBy, fit: 'best' }))
    candidates.push(nestMaterial(material, items, sheet, { sortBy, fit: 'first', preferSwap: true }))
    candidates.push(nestMaterial(material, items, sheet, { sortBy, fit: 'best', preferSwap: true }))
    candidates.push(nestMaterial(material, items, sheet, { sortBy, fit: 'first', auto: true }))
    candidates.push(nestMaterial(material, items, sheet, { sortBy, fit: 'best', auto: true }))
  })
  return candidates.reduce((best, cand) => (betterNest(cand, best) ? cand : best))
}

// چیدن همه‌ی قطعات پروژه روی ورق‌ها.
// قطعات به تفکیک «نوع ورق + ورق واقعی» گروه می‌شوند: قطعه‌ی ورق اختصاصی جدا از ورق پیش‌فرض چیده می‌شود.
// sheetMap از buildSheetMap می‌آید: { byMaterial, bySheet }.
export function nestParts(parts, sheetMap) {
  if (nestCache && nestCache.parts === parts && nestCache.sheetMap === sheetMap) return nestCache.result

  const groups = new Map()
  parts.forEach((p) => {
    // پروفیل تزئینی متری ورق نیست و روی ورق چیده نمی‌شود
    if (!MATERIAL_ORDER.includes(p.material)) return
    const fallback = sheetMap.byMaterial[p.material] || sheetMap.byMaterial.body
    const ownSheet = p.sheetId && sheetMap.bySheet[p.sheetId] ? p.sheetId : null
    const sheetId = ownSheet || (fallback && fallback.sheetId) || null
    const key = `${p.material}|${sheetId || ''}`
    if (!groups.has(key)) {
      groups.set(key, { key, material: p.material, sheet: ownSheet ? sheetMap.bySheet[ownSheet] : fallback, items: [] })
    }
    const group = groups.get(key)
    const count = Math.max(1, Math.round(p.quantity || 1))
    for (let i = 0; i < count; i++) {
      group.items.push({
        label: p.partName,
        moduleName: p.moduleName,
        length: p.length,
        width: p.width,
        grain: p.grain || 'none',
        // وجه‌های نوار قطعه؛ خالی یعنی پیش‌فرض همان نوع ورق (BAND_EDGES)
        edges: p.edges,
        arc: p.arc || null,
        notches: p.notches || [],
        // شیار ورق پشت روی همین قطعه (بغل/کف): فاصله از لبه‌ی عقب، عرض و عمق
        grooves: p.grooves || [],
        outline: p.outline || null,
        // ورق اختصاصی قطعه (خالی = ورق پیش‌فرض همان نوع)؛ برای جور کردن کد قطعه در لیست برش
        sheetId: ownSheet || '',
      })
    }
  })

  const materials = MATERIAL_ORDER.flatMap((material) =>
    [...groups.values()]
      .filter((g) => g.material === material)
      .map((g) => {
        // بهترین چیدمان از میان همه‌ی راهبردهای قطعی: چهار ترتیب قطعه × انتخاب قفسه‌ی
        // «اولین جا»/«تنگ‌ترین جا» × جهت عادی/چرخیده/خودکار. معیار برتری: تعداد ورق کمتر،
        // بعد ضایعات کمتر، بعد تعداد برش کمتر (کارگاه ساده‌تر). همه‌ی نتیجه‌ها همان برش
        // گیلوتینی قبلی را دارند، پس ترتیب برش کارگاه قابل اجرا می‌ماند.
        const result = bestNest(material, g.items, g.sheet)
        const sheetName = g.sheet ? g.sheet.name : null
        return {
          ...result,
          key: g.key,
          sheetName,
          label: sheetName ? `${result.label} — ${sheetName}` : result.label,
        }
      }),
  ).filter((m) => m.partCount > 0 || m.oversized.length > 0)


  // کد و شماره‌ی قطعه: پیوسته در هر نوع ورق، به ترتیب ورق و ترتیب چیدن.
  // همین کد روی نقشه‌ی ورق، در جدول‌ها و در لیست چاپی می‌آید.
  const counters = {}
  materials.forEach((m) => {
    const prefix = MATERIAL_CODES[m.material] || 'X'
    m.sheets.forEach((sheet) => {
      sheet.placements.forEach((p) => {
        counters[m.material] = (counters[m.material] || 0) + 1
        p.no = counters[m.material]
        p.code = `${prefix}-${counters[m.material]}`
      })
    })
  })

  const totals = materials.reduce(
    (acc, m) => ({
      sheetCount: acc.sheetCount + m.sheetCount,
      usedArea: acc.usedArea + m.usedArea,
      sheetArea: acc.sheetArea + m.sheetArea,
      partCount: acc.partCount + m.partCount,
      oversized: acc.oversized + m.oversized.length,
      cutCount: acc.cutCount + m.cutCount,
      leftoverCount: acc.leftoverCount + m.leftoverCount,
    }),
    { sheetCount: 0, usedArea: 0, sheetArea: 0, partCount: 0, oversized: 0, cutCount: 0, leftoverCount: 0 },
  )
  totals.usedArea = round2(totals.usedArea)
  totals.sheetArea = round2(totals.sheetArea)
  totals.wastePercent = totals.sheetArea > 0 ? round2((1 - totals.usedArea / totals.sheetArea) * 100) : 0

  const result = { materials, totals }
  nestCache = { parts, sheetMap, result }
  return result
}

// بازبینی خودکار چیدمان: هیچ قطعه‌ای بیرون از ناحیه‌ی قابل برش نباشد، هیچ دو قطعه‌ای به هم
// نزدیک‌تر از kerf نباشد، رگه‌ی ورق رعایت شده باشد و شمار قطعه‌های چیده‌شده با ورودی یکی باشد.
// خروجی آرایه‌ی متن مشکل‌هاست؛ خالی یعنی چیدمان سالم. تست‌ها و اطمینان از درستی از این استفاده می‌کنند.
export function verifyNest(nest) {
  const problems = []
  const eps = 0.001
  ;(nest.materials || []).forEach((m) => {
    const sheet = m.sheet || {}
    const trim = trimOffset(sheet)
    const usableL = (Number(sheet.length) || 0) - 2 * trim
    const usableW = (Number(sheet.width) || 0) - 2 * trim
    const kerf = Math.max(0, Number(sheet.kerf) || 0)
    const grainAlongX = sheet.grain !== 'width'
    let placed = 0
    ;(m.sheets || []).forEach((sh) => {
      const list = sh.placements || []
      placed += list.length
      list.forEach((p) => {
        if (p.x < trim - eps || p.y < trim - eps || p.x + p.w > trim + usableL + eps || p.y + p.h > trim + usableW + eps) {
          problems.push(`قطعه ${p.code || p.label} بیرون از ناحیه‌ی برش است (ورق ${sh.index})`)
        }
        // رگه: طول قطعه باید هم‌راستای رگه‌ی ورق باشد (swap یعنی طول قطعه در راستای عرض ورق)
        if (sheet.patterned && p.grain && p.grain !== 'none') {
          const lengthAlongX = !p.swap
          if (p.grain === 'length' && lengthAlongX !== grainAlongX) problems.push(`رگه‌ی قطعه ${p.code || p.label} با ورق یکی نیست`)
          if (p.grain === 'width' && lengthAlongX === grainAlongX) problems.push(`رگه‌ی قطعه ${p.code || p.label} با ورق یکی نیست`)
        }
      })
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i]
          const b = list[j]
          const gapX = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w))
          const gapY = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h))
          if (gapX < kerf - eps && gapY < kerf - eps) {
            problems.push(`قطعه‌های ${a.code || a.label} و ${b.code || b.label} به هم نزدیک‌تر از kerf هستند (ورق ${sh.index})`)
          }
        }
      }
      const cutParts = (sh.cuts || []).reduce((sum, row) => sum + row.count, 0)
      if (cutParts !== list.length) problems.push(`تعداد برش‌های ورق ${sh.index} با قطعه‌هایش یکی نیست`)
    })
    if (placed !== m.partCount) problems.push(`شمار قطعه‌های چیده‌شده (${placed}) با ورودی (${m.partCount}) یکی نیست`)
  })
  const totals = nest.totals || {}
  if (totals.sheetCount !== undefined) {
    const count = (nest.materials || []).reduce((s, m) => s + (m.sheets || []).length, 0)
    if (count !== totals.sheetCount) problems.push('جمع ورق‌ها با totals یکی نیست')
  }
  return problems
}

// لیست تجمیعی ابعاد: قطعه‌های هم‌اندازه با هم جمع می‌شوند؛
// این همان لیستی است که اپراتور اره می‌خواند (۷۲۰×۶۰۰ — ۴ عدد).
// کلید مشترک ردیف تجمیعی و قطعه‌ی چیده‌شده؛ با همین کلید کد قطعه (B-1، F-3، …) به ردیف می‌رسد.
export function aggregateKey(row) {
  return `${row.material}|${Number(row.length)}|${Number(row.width)}|${row.grain || 'none'}|${canonicalEdges(row.edges, row.material)}|${row.sheetId || ''}|${grooveKey(row.grooves)}`
}

// امضای شیارهای یک قطعه؛ قطعه‌ی شیاردار نباید با قطعه‌ی بدون شیار در لیست تجمیعی یکی شود
export function grooveKey(grooves) {
  return (grooves || [])
    .map((g) => `${Math.round(Number(g.at) || 0)}x${Math.round(Number(g.width) || 0)}x${Math.round(Number(g.depth) || 0)}`)
    .join(',')
}

// کد قطعه‌های چیده‌شده به تفکیک کلید بالا؛ لیست برش با این کدها به برچسب قطعات و نقشه‌ی ورق وصل می‌شود.
export function codesByAggregateKey(nest) {
  const map = new Map()
  ;((nest && nest.materials) || []).forEach((m) =>
    m.sheets.forEach((sheet) =>
      sheet.placements.forEach((p) => {
        const key = aggregateKey({ ...p, material: m.material })
        const list = map.get(key)
        if (list) list.push(p.code)
        else map.set(key, [p.code])
      }),
    ),
  )
  return map
}

export function aggregateParts(parts) {
  const map = new Map()
  ;(parts || []).forEach((p) => {
    if (!p || !(Number(p.length) > 0) || !(Number(p.width) > 0)) return
    const edges = canonicalEdges(p.edges, p.material)
    // قطعه‌ی شیاردار (بغل/کف) با قطعه‌ی هم‌اندازه‌ی بدون شیار یکی جمع نمی‌شود
    const grooves = Array.isArray(p.grooves) ? p.grooves : []
    const key = `${p.material}|${p.length}|${p.width}|${p.grain || 'none'}|${edges}|${p.sheetId || ''}|${grooveKey(grooves)}`
    let row = map.get(key)
    if (!row) {
      row = {
        key,
        material: p.material,
        length: Number(p.length),
        width: Number(p.width),
        grain: p.grain || 'none',
        edges,
        grooves,
        sheetId: p.sheetId || null,
        count: 0,
        modules: new Set(),
        labels: new Set(),
      }
      map.set(key, row)
    }
    row.count += Math.max(1, Math.round(p.quantity || 1))
    if (p.moduleName) row.modules.add(p.moduleName)
    if (p.partName) row.labels.add(p.partName)
  })

  const order = (material) => {
    const i = MATERIAL_ORDER.indexOf(material)
    return i < 0 ? 99 : i
  }
  return [...map.values()]
    .map((row) => {
      const perPiece = bandMeters(row.edges, row.length, row.width)
      return {
        ...row,
        modules: [...row.modules],
        labels: [...row.labels],
        edgeCount: row.edges.length,
        edgeText: edgeLabel(row.edges),
        bandMeters: perPiece,
        bandTotal: round2(perPiece * row.count),
        area: round2((row.length * row.width * row.count) / 1e6),
      }
    })
    .sort((a, b) => order(a.material) - order(b.material) || b.length - a.length || b.width - a.width)
}

