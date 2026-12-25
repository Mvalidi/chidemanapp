import { isBuiltModule, countertopRuns, EXTRA_PANEL_IDS } from './layout.js'
import { sumAreaByMaterial, profileMeters, doorCncMeters } from './parts.js'
import { profileShapeOf } from './profiles.js'
import { nestParts, bandUsage } from './nesting.js'
import { num } from './format.js'

const round2 = (x) => Math.round(x * 100) / 100

// متراژ پروژه بر حسب متر: طول کابینت‌های زمینی، هوایی، بقیه و جمع، و طول صفحه‌ی کابینتی
export function projectMeters(layout, countertop) {
  // «بدنه اضافه» ورق است ولی بدنه‌ی کابینت نیست؛ در متراژ بدنه‌ها شمرده نمی‌شود
  const built = layout.placements.filter((p) => isBuiltModule(p.moduleId) && !EXTRA_PANEL_IDS.includes(p.moduleId))
  const sum = (list) => list.reduce((s, p) => s + p.width, 0) / 1000
  const base = sum(built.filter((p) => p.moduleId === 'base-cabinet'))
  const wall = sum(built.filter((p) => p.moduleId === 'wall-cabinet'))
  const total = sum(built)
  const top = countertopRuns(layout, countertop).reduce((s, r) => s + r.length, 0) / 1000
  return { base, wall, other: Math.max(0, total - base - wall), total, countertop: top }
}

// ردیف‌های پیش‌فاکتور. نرخ‌ها از تنظیمات پروژه (data.estimate) و انبار می‌آیند.
// ورق بدنه و نما بر اساس تعداد ورق لازم از لیست برش، بقیه بر اساس متر یا متر مربع.
export function estimateRows({
  layout,
  parts,
  sheetMap,
  countertop,
  plinthSheet,
  crownSheet,
  plinthProfile,
  crownProfile,
  hardwareList,
  estimate,
  cnc,
  cncUsage,
  edgeBands,
  edgeBandIds,
}) {
  const meters = projectMeters(layout, countertop)
  const areas = sumAreaByMaterial(parts)
  const profileTotal = profileMeters(parts)
  const nest = nestParts(parts, sheetMap)
  const sheetsOf = (material) => nest.materials.filter((m) => m.material === material).reduce((s, m) => s + m.sheetCount, 0)

  // نوار لبه: برای هر گروهی که متراژ دارد یک ردیف
  const bandRows = bandUsage(nest, edgeBands, edgeBandIds)
    .filter((g) => g.meters > 0)
    .map((g) => ({
      key: `band-${g.key}`,
      label: `نوار لبه ${g.label}`,
      detail: g.band ? `${g.band.name} · ${num(g.band.thickness)} mm · ${g.edges} لبه` : `${g.edges} لبه · نوار انتخاب نشده`,
      quantity: g.meters,
      unit: 'متر',
      unitPrice: g.band ? g.band.pricePerMeter : 0,
    }))

  // قیمت ورق‌ها: مقدار دستی پیش‌فاکتور (عدد مثبت) اولویت دارد و اگر خالی/۰ باشد،
  // قیمت ثبت‌شده‌ی همان ورق در «موجودی انبار» برای ورق‌های همان نوع حساب می‌شود.
  const est = estimate || {}
  // تعداد ورق‌های هر نوع، به تفکیک ورق واقعی (قطعه‌ی ورق اختصاصی جدا شمرده می‌شود)
  const sheetGroups = (material) => nest.materials.filter((m) => m.material === material)
  const inventoryCost = (material) =>
    round2(sheetGroups(material).reduce((s, m) => s + m.sheetCount * ((m.sheet && m.sheet.unitPrice) || 0), 0))
  const manualPrice = (key) => {
    const n = Number(est[key])
    return Number.isFinite(n) && n > 0 ? n : 0
  }
  // auto = قیمت میانگین هر ورق از انبار (برای نمایش پیش‌فرض در فرم)
  const priceOf = (material, manual) => {
    const count = sheetsOf(material)
    const autoTotal = inventoryCost(material)
    const autoUnit = count > 0 ? round2(autoTotal / count) : 0
    if (manual > 0) return { unitPrice: manual, total: null, manual: true, autoUnit, count }
    return { unitPrice: autoUnit, total: autoTotal, manual: false, autoUnit, count }
  }
  const bodyPrice = priceOf('body', manualPrice('bodySheetPrice'))
  const facadePrice = priceOf('facade', manualPrice('facadeSheetPrice'))
  const backPrice = priceOf('back', manualPrice('bodySheetPrice'))
  const priceNote = (p) => (p.manual ? '' : ' · قیمت از موجودی انبار')

  const hardwareTotal = round2(hardwareList.reduce((s, h) => s + h.total, 0))
  // متراژ مسیر منحنی و نرخ‌های CNC/خم از چیدمان و موجودی انبار
  const cncArc = round2((cncUsage && cncUsage.arc) || 0)
  const cncBend = round2((cncUsage && cncUsage.bend) || 0)
  const rates = cnc || { cncPerMeter: 0, bendPerMeter: 0 }

  // پاخور و تاج: اگر پروفیل تزئینی انتخاب شده باشد ردیف متری (طول × قیمت هر متر) می‌آید،
  // وگرنه همان ردیف متر مربعی ورق. تعداد و ترتیب ردیف‌ها یکی است تا جای ردیف‌های CNC عوض نشود.
  const plinthShape = profileShapeOf(plinthProfile, 'plinth')
  const crownShape = profileShapeOf(crownProfile, 'crown')
  const plinthRow = plinthShape
    ? { key: 'plinthProfile', label: plinthShape.name, detail: `پروفیل متری · ${profileTotal.plinth.toFixed(2)} متر طول`, quantity: round2(profileTotal.plinth), unit: 'متر', unitPrice: Number(plinthProfile.pricePerMeter) || 0 }
    : { key: 'plinth', label: plinthSheet.name, detail: `${areas.plinth.toFixed(2)} م²`, quantity: round2(areas.plinth), unit: 'م²', unitPrice: plinthSheet.pricePerSquareMeter }
  const crownRow = crownShape
    ? { key: 'crownProfile', label: crownShape.name, detail: `پروفیل متری · ${profileTotal.crown.toFixed(2)} متر طول`, quantity: round2(profileTotal.crown), unit: 'متر', unitPrice: Number(crownProfile.pricePerMeter) || 0 }
    : { key: 'crown', label: crownSheet.name, detail: `${areas.crown.toFixed(2)} م²`, quantity: round2(areas.crown), unit: 'م²', unitPrice: crownSheet.pricePerSquareMeter }

  const rows = [
    { key: 'body', label: 'ورق بدنه', detail: `${areas.body.toFixed(2)} م²${priceNote(bodyPrice)}`, quantity: bodyPrice.count, unit: 'ورق', unitPrice: bodyPrice.unitPrice, totalOverride: bodyPrice.total },
    { key: 'facade', label: 'ورق نما', detail: `${areas.facade.toFixed(2)} م²${priceNote(facadePrice)}`, quantity: facadePrice.count, unit: 'ورق', unitPrice: facadePrice.unitPrice, totalOverride: facadePrice.total },
    { key: 'back', label: 'ورق پشت', detail: `${areas.back.toFixed(2)} م²${priceNote(backPrice)}`, quantity: backPrice.count, unit: 'ورق', unitPrice: backPrice.unitPrice, totalOverride: backPrice.total },
    { key: 'top', label: countertop.name, detail: `${meters.countertop.toFixed(2)} متر طول`, quantity: round2(meters.countertop), unit: 'متر', unitPrice: countertop.pricePerMeter },
    plinthRow,
    crownRow,
    ...bandRows,
    { key: 'hardware', label: 'یراق‌آلات', detail: `${hardwareList.filter((h) => h.quantity > 0).length} قلم`, quantity: null, unit: 'مجموع', unitPrice: 0, fixed: hardwareTotal },
    { key: 'wage', label: 'دستمزد ساخت', detail: `${meters.total.toFixed(2)} متر طول`, quantity: round2(meters.total), unit: 'متر', unitPrice: estimate.wagePerMeter },
    { key: 'install', label: 'نصب', detail: `${meters.total.toFixed(2)} متر طول`, quantity: round2(meters.total), unit: 'متر', unitPrice: estimate.installPerMeter },
    { key: 'transport', label: 'حمل', detail: '', quantity: 1, unit: 'ثابت', unitPrice: estimate.transport },
  ]

  // ردیف‌های CNC و خم فقط وقتی ماژول خمیده یا کنج گرد وجود داشته باشد
  if (cncArc > 0) {
    rows.splice(5, 0, { key: 'cnc', label: 'کار CNC (مسیر منحنی)', detail: `${cncArc.toFixed(2)} متر مسیر`, quantity: cncArc, unit: 'متر', unitPrice: rates.cncPerMeter })
  }
  if (cncBend > 0) {
    rows.splice(6, 0, { key: 'bend', label: 'خم ورق', detail: `${cncBend.toFixed(2)} متر`, quantity: cncBend, unit: 'متر', unitPrice: rates.bendPerMeter })
  }
  // کار CNC درب‌های سبک کلاسیک (قاب داخلی/عمق داخلی): متر طول مسیر فرز با همان نرخ «هزینه CNC هر متر»
  const doorCnc = doorCncMeters(parts)
  const doorCncRows = []
  if (doorCnc.frameIn > 0) {
    doorCncRows.push({
      key: 'doorCncFrame',
      label: 'کار CNC قاب داخلی درب‌ها',
      detail: `${doorCnc.frameIn.toFixed(2)} متر مسیر فرز · دور تا دور بازشوی داخل قاب (قاب همان حاشیه‌ی دست‌نخورده‌ی درب است؛ ترکه‌ی جدا ندارد)`,
      quantity: doorCnc.frameIn,
      unit: 'متر',
      unitPrice: rates.cncPerMeter,
    })
  }
  if (doorCnc.depthIn > 0) {
    const step = doorCnc.stepover ? `پیش‌روی ${doorCnc.stepover} mm` : 'پیش‌روی هر پاس فرز'
    doorCncRows.push({
      key: 'doorCncDepth',
      label: 'کار CNC عمق داخلی درب‌ها',
      detail: `${doorCnc.depthIn.toFixed(2)} متر مسیر فرز · دور تا دور ناحیه + مساحت خال ÷ ${step} (برای اپراتور: تبدیل مساحت فرز به متر طول)`,
      quantity: doorCnc.depthIn,
      unit: 'متر',
      unitPrice: rates.cncPerMeter,
    })
  }
  if (doorCncRows.length) {
    const at = rows.findIndex((r) => r.key === 'crown')
    rows.splice(at >= 0 ? at + 1 : rows.length, 0, ...doorCncRows)
  }
  // totalOverride = جمع دقیق ردیف (قیمت ورق‌ها ممکن است بین ورق‌های همان نوع متفاوت باشد)
  const priced = rows.map((r) => ({
    ...r,
    total: r.totalOverride != null ? r.totalOverride : r.fixed !== undefined ? r.fixed : round2(r.quantity * r.unitPrice),
  }))
  const subtotal = round2(priced.reduce((s, r) => s + r.total, 0))
  const profit = round2((subtotal * (estimate.profitPercent || 0)) / 100)
  return {
    meters,
    areas,
    // قیمت هر ورق: sheet = مقدار حساب‌شده، auto = قیمت میانگین موجودی انبار، mode = دستی/انبار
    sheetPrices: {
      body: { price: bodyPrice.unitPrice, auto: bodyPrice.autoUnit, mode: bodyPrice.manual ? 'manual' : 'inventory', name: (sheetMap.byMaterial.body || {}).name || null },
      facade: { price: facadePrice.unitPrice, auto: facadePrice.autoUnit, mode: facadePrice.manual ? 'manual' : 'inventory', name: (sheetMap.byMaterial.facade || {}).name || null },
      back: { price: backPrice.unitPrice, auto: backPrice.autoUnit, mode: backPrice.manual ? 'manual' : 'inventory', name: (sheetMap.byMaterial.back || {}).name || null },
    },
    sheets: { body: sheetsOf('body'), facade: sheetsOf('facade'), back: sheetsOf('back') },
    cnc: { arc: cncArc, bend: cncBend },
    rows: priced,
    subtotal,
    profit,
    total: round2(subtotal + profit),
  }
}
