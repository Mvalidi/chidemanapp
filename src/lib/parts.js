import { wallLabel, isBuiltModule, hasBottomPanel, boxPanels, countertopRuns, plinthSheetRuns, crownBands, wallCutRects, leftEdge } from './layout.js'
import { createId } from './storage.js'
import { isCabinetModule, isBaseCabinet, isDrainer, cabinetPartRows, cabinetPieces } from './cabinet.js'
import { frontLength, cornerPiece, curveInfo } from './curve.js'
import { DEFAULT_GAPS, DEFAULT_TIES } from './storage.js'

// ضخامت پیش‌فرض ورق بدنه (mm) وقتی ورق بدنه انتخاب نشده باشد
export const DEFAULT_BODY_THICKNESS = 18

// نام انواع ورق؛ در لیست قطعات، لیست برش و پیش‌فاکتور یکسان است
export const MATERIAL_LABELS = {
  body: 'بدنه',
  facade: 'نما',
  back: 'پشت',
  top: 'صفحه‌ی کابینتی',
  plinth: 'ورق پاخور',
  crown: 'ورق تاج',
}

// قطعات هر ماژول ساخته‌شده از روی چیدمان. قاعده‌ها همان قاعده‌ی نمای سه‌بعدی است:
// - دو بغل کامل‌ارتفاع؛ کف و سقف «بین» بغل‌ها (کابینت زمینی سقف ندارد، باکس یخچال کف ندارد)
// - پشت «بین» کف و سقف و داخل بدنه
// - کابینت‌ها: قطعات داخلی و درب/کشو طبقات از cabinet.js
// - کابینت زمینی: دو قید بالای بدنه (لبه‌ی جلو و لبه‌ی انتهایی) برای اتصال بدنه‌های مجاور
// - بقیه‌ی ماژول‌ها با جلو: یک درب روی کل جلو
export function generateParts(layout, t, countertop, plinthSheet, crownSheet, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES) {
  const parts = []

  layout.placements.forEach((pm) => {
    if (!isBuiltModule(pm.moduleId)) return
    const { height, width, depth } = pm
    // پنل‌های بدنه: باکس ظرفشویی/لباسشویی بین دو کابینت بغل و سقف نمی‌خواهد
    const panels = boxPanels(layout, pm)
    const topInset = panels.top ? 1 : 0
    const base = { id: createId(), moduleName: pm.name, sourceId: pm.id }
    // ورق هر قطعه: ورق اختصاصی همان ماژول؛ خالی یعنی ورق پیش‌فرض پروژه
    const sheetOf = (material) => ({ body: pm.bodySheetId, facade: pm.facadeSheetId, back: pm.backSheetId })[material] || null
    // کنج گرد: خود یونیت ساده است و فقط بیرون هر بغل یک تکه‌ی خم اضافه می‌شود
    const corner = cornerPiece(pm, t)
    const row = (partName, length, w, quantity, material = 'body', arc = false, extra = {}) =>
      parts.push({
        ...base,
        id: createId(),
        partName,
        length,
        width: w,
        quantity,
        material,
        sheetId: sheetOf(material),
        grain: 'none',
        arc: null,
        ...extra,
      })

    // هر پنل اصلی با هندسه‌ی دیوارهای جلوآمده به قطعات قابل‌ساخت تقسیم می‌شود.
    const baseLeft = leftEdge(pm, layout.walls[pm.wall])
    const panelRows = (partName, u0, u1, w0, w1, material = 'body', extra = {}) => {
      const cuts = wallCutRects(layout, pm.wall, baseLeft + u0, baseLeft + u1, w0, w1)
      const ranges = cuts.length ? cuts : [{ u0: baseLeft + u0, u1: baseLeft + u1, w0, w1 }]
      ranges.forEach((cut) => row(partName, cut.u1 - cut.u0, cut.w1 - cut.w0, 1, material, false, extra))
    }
    // بغل‌ها در صفحه‌ی برش، ارتفاع × عمق هستند؛ برش مانع فقط عمق/بازه‌ی محل را کم می‌کند.
    const depthPanelRows = (partName, u0, u1, depth, material = 'body', extra = {}) => {
      const cuts = wallCutRects(layout, pm.wall, baseLeft + u0, baseLeft + u1, 0, depth)
      const ranges = cuts.length ? cuts : [{ u0: baseLeft + u0, u1: baseLeft + u1, w0: 0, w1: depth }]
      ranges.forEach((cut) => row(partName, height, cut.w1 - cut.w0, 1, material, false, extra))
    }
    const backPanelRows = (partName, u0, u1, panelHeight, panelDepth, material = 'back', extra = {}) => {
      const cuts = wallCutRects(layout, pm.wall, baseLeft + u0, baseLeft + u1, 0, panelDepth)
      const ranges = cuts.length ? cuts : [{ u0: baseLeft + u0, u1: baseLeft + u1, w0: 0, w1: panelDepth }]
      ranges.forEach((cut) => row(partName, cut.u1 - cut.u0, panelHeight, 1, material, false, extra))
    }

    // دو بغل جدا نوشته می‌شوند (یکی چپ، یکی راست) تا در جدول ریز قطعات هر قطعه ردیف خودش را داشته باشد
    // باکس بین دو کابینت بغل ندارد؛ بغل‌ها همان کابینت‌های همسایه‌اند
    if (panels.sides) {
      depthPanelRows('بغل سمت چپ', 0, t, depth)
      depthPanelRows('بغل سمت راست', width - t, width, depth)
    }
    // کنج گرد: تکه‌ی صاف ۸۰ میلی‌متری روی بغل + تکه‌ی کمان ۹۰ درجه و نوار بیرونی تا دیوار؛
    // اتصالشان فارسی‌بر ۴۵ درجه است و نوار لبه نمی‌خورند.
    if (corner) {
      // دو تکه جدا که با برش فارسی‌بر ۴۵ درجه به هم می‌چسبند
      corner.sides.forEach((side) => {
        const s = side === 'left' ? 'چپ' : 'راست'
        row(`کنج گرد صاف سمت ${s}`, Math.round(corner.flapLen), height, 1, 'body', false, { edges: 0 })
        row(`کنج گرد کمان (R${Math.round(corner.radius)}) سمت ${s}`, Math.round(corner.arcLegLen), height, 1, 'body', false, { edges: 0 })
      })
    }
    // کف کلی: آب‌چکان (در پایین‌ترین طبقه) کف ندارد؛ همان قاعده‌ی نمای سه‌بعدی
    const cab = isCabinetModule(pm.moduleId) ? cabinetPieces(pm, t, gaps) : null
    const hasBottom = cab ? cab.bottomInset > 0 : hasBottomPanel(pm.moduleId)
    // طول کف و سقف روی لبه‌ی جلو: برای ماژول خمیده طول کمان جلو، برای بقیه عرض داخلی یونیت
    // (بدون بغل، کف و سقف تمام‌عرض می‌شوند)
    if (hasBottom) panelRows('کف', t, width - t, 0, depth)
    if (topInset) panelRows('سقف', t, width - t, 0, depth)
    if (pm.hasBack) backPanelRows('پشت', t, width - t, height - t - topInset * t, t)

    // قید: نوار بین دو بغل، طول = عرض داخلی یونیت، برای جبران پشت ۳ میلی:
    // - کابینت زمینی: ۲ عدد در لبه‌ی بالای بدنه (یکی لبه‌ی جلو، یکی لبه‌ی انتهایی)
    // - آب‌چکان (طبقه‌ی کابینت هوایی که کفش حذف می‌شود): ۱ عدد در سقف همان طبقه، چسبیده به لبه‌ی جلویی،
    //   تا لولا و کپسولی روی قید نصب شوند
    // ماژول خمیده فعلاً قید نمی‌گیرد (هندسه‌ی نوار در آن با بدنه یکی نیست)؛ کنج گرد مثل یونیت ساده است.
    if (ties && ties.enabled !== false && !curveInfo(pm).on) {
      const tieWidth = Math.min(Math.max(1, Number(ties.width) || DEFAULT_TIES.width), depth)
      const tieLen = Math.max(1, width - 2 * t)
      // نوار قید نوار لبه نمی‌خورد: edges = 0 (جلو و عقب در یک ردیف با تعداد ۲ می‌آیند)
      if (isBaseCabinet(pm)) row('قید', tieLen, tieWidth, 2, 'body', false, { edges: 0 })
      const drainers = (cab ? cab.floors : []).filter(isDrainer).length
      if (drainers > 0) row('قید آب‌چکان', tieLen, tieWidth, drainers, 'body', false, { edges: 0 })
    }

    if (isCabinetModule(pm.moduleId)) {
      cabinetPartRows(pm, t, gaps, (pc) => wallCutRects(layout, pm.wall, baseLeft + pc.u[0], baseLeft + pc.u[1], pc.w[0], pc.w[1])).forEach((r) => row(r.partName, r.length, r.width, r.quantity, r.material))
    } else if (pm.hasFront) {
      row('درب', height, Math.max(1, frontLength(pm, 0, width)), 1, 'facade', true)
    }
  })

  // تاج: نوار بالای کابینت‌های هوایی هر دیوار (طول × ارتفاع تاج)
  if (crownSheet) {
    crownBands(layout).forEach((b) => {
      const label = wallLabel(layout, b.wall)
      parts.push({
        id: createId(),
        moduleName: 'کابینت هوایی',
        sourceId: null,
        partName: `${crownSheet.name} (دیوار ${label})`,
        length: Math.max(1, b.length),
        width: b.height,
        quantity: 1,
        material: 'crown',
        grain: 'none',
      })
    })
  }

  // ورق پاخور: فضای خالی زیر هر دیوار با کابینت زمینی، با همان ابعاد نمای سه‌بعدی
  plinthSheetRuns(layout, plinthSheet).forEach((r) => {
    const label = wallLabel(layout, r.wall)
    parts.push({
      id: createId(),
      moduleName: 'کابینت زمینی',
      sourceId: null,
      partName: `${plinthSheet.name} (دیوار ${label}${r.piece ? ` · قطعه ${r.piece}` : ''})`,
      length: r.length,
      width: r.height,
      quantity: 1,
      material: 'plinth',
      grain: 'none',
    })
  })

  // صفحه‌ی کابینتی: یک قطعه برای هر دیواری که کابینت زمینی دارد
  countertopRuns(layout, countertop).forEach((r) => {
    const label = wallLabel(layout, r.wall)
    parts.push({
      id: createId(),
      moduleName: 'کابینت زمینی',
      sourceId: null,
      partName: `${countertop.name} (دیوار ${label}${r.pieces > 1 ? ` · قطعه ${r.piece}` : ''})`,
      length: r.length,
      width: r.depth,
      quantity: 1,
      material: 'top',
      grain: 'none',
    })
  })

  return parts
}

// همگام‌سازی لیست قطعات پروژه با چیدمان فعلی (هنگام هر تغییر چیدمان):
// - ردیف‌های تولیدشده از چیدمان با ابعاد تازه ساخته می‌شوند (بغل‌ها جدا، کنج گرد و …)
// - تنظیمات دستی هر قطعه (رگه، وجه نوار، نوع ورق و ورق اختصاصی) با تطبیق «ماژول + نام قطعه» منتقل
//   و شناسه‌ی قبلی حفظ می‌شود؛ اگر چند ردیف هم‌نام باشند به ترتیب به هم نسبت داده می‌شوند.
// - ردیف‌هایی که خود کاربر دستی اضافه کرده است (بدون منبع چیدمان) دست‌نخورده می‌مانند.
export function mergeParts(prevParts, nextParts) {
  const keyOf = (p) => `${p.sourceId || ''}|${p.partName}`
  const queue = new Map()
  ;(Array.isArray(prevParts) ? prevParts : []).forEach((p) => {
    const k = keyOf(p)
    if (!queue.has(k)) queue.set(k, [])
    queue.get(k).push(p)
  })
  const merged = nextParts.map((p) => {
    const list = queue.get(keyOf(p))
    const old = list && list.length ? list.shift() : null
    if (!old) return p
    return {
      ...p,
      id: old.id,
      grain: old.grain === undefined ? p.grain : old.grain,
      edges: old.edges === undefined ? p.edges : old.edges,
      material: old.material || p.material,
      sheetId: old.sheetId === undefined ? p.sheetId : old.sheetId,
    }
  })
  ;(Array.isArray(prevParts) ? prevParts : []).forEach((p) => {
    if (p.sourceId === undefined) merged.push(p)
  })
  return merged
}

// مجموع مساحت (متر مربع) به تفکیک نوع ورق
export function sumAreaByMaterial(parts) {
  const totals = { body: 0, facade: 0, back: 0, top: 0, plinth: 0, crown: 0 }
  parts.forEach((p) => {
    totals[p.material] += (p.length * p.width * p.quantity) / 1e6
  })
  return totals
}
