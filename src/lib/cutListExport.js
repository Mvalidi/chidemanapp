import { MATERIAL_LABELS } from './parts.js'
import { edgeLabel } from './nesting.js'
import { grainLabel } from './sheets.js'

// خروجی CSV برای اکسل فارسی: BOM + جداکننده‌ی «;» تا ستون‌ها درست باز شوند.
const SEP = ';'

function cell(value) {
  const text = value === undefined || value === null ? '' : String(value)
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(rows) {
  return `\uFEFF${rows.map((row) => row.map(cell).join(SEP)).join('\r\n')}`
}

const grooveText = (grooves) =>
  (grooves || []).map((g) => `${Math.round(Number(g.width) || 0)}×${Math.round(Number(g.depth) || 0)} در ${Math.round(Number(g.at) || 0)}mm از لبه`).join(' | ')

// لیست تجمیعی ابعاد: همان چیزی که اپراتور اره می‌خواند
export function aggregateCsvRows(aggregated) {
  const rows = [
    ['ردیف', 'نوع ورق', 'کد قطعه‌ها', 'طول (mm)', 'عرض (mm)', 'تعداد', 'مساحت (m2)', 'نوار', 'متر نوار هر قطعه', 'جمع متر نوار', 'رگه', 'شیار', 'قطعه‌ها', 'ماژول‌ها'],
  ]
  aggregated.forEach((r, i) => {
    rows.push([
      i + 1,
      MATERIAL_LABELS[r.material] || r.material,
      (r.codes || []).join(' | '),
      r.length,
      r.width,
      r.count,
      r.area.toFixed(3),
      r.edgeText,
      r.bandMeters.toFixed(2),
      r.bandTotal.toFixed(2),
      grainLabel(r.grain),
      grooveText(r.grooves),
      r.labels.join(' | '),
      r.modules.join(' | '),
    ])
  })
  return rows
}

// جزئیات قرارگیری هر قطعه روی ورق (کد قطعه برای تطبیق با نقشه و برچسب)
export function detailCsvRows(nest) {
  const rows = [
    ['نوع ورق', 'ورق', 'کد قطعه', 'قطعه', 'ماژول', 'طول (mm)', 'عرض (mm)', 'چرخش', 'نوار', 'متر نوار', 'شیار', 'X (mm)', 'Y (mm)'],
  ]
  nest.materials.forEach((m) => {
    m.sheets.forEach((sheet) => {
      sheet.placements.forEach((p) => {
        rows.push([
          m.label,
          sheet.index,
          p.code || '',
          p.label,
          p.moduleName || '',
          Math.round(p.w),
          Math.round(p.h),
          p.rot ? `${p.rot}°` : '—',
          edgeLabel(p.edges),
          p.bandMeters ? p.bandMeters.toFixed(2) : '0',
          grooveText(p.grooves),
          Math.round(p.x),
          Math.round(p.y),
        ])
      })
    })
  })
  return rows
}

// ترتیب برش گیلوتین: نوارهای افقی از بالا و عرض قطعات هر نوار از چپ
export function cutSequenceCsvRows(nest) {
  const rows = [['نوع ورق', 'ورق', 'نوار', 'فاصله از لبه‌ی بالا (mm)', 'ارتفاع نوار (mm)', 'عرض قطعات (mm)', 'تعداد قطعه']]
  nest.materials.forEach((m) => {
    m.sheets.forEach((sheet) => {
      sheet.cuts.forEach((cut) => {
        rows.push([m.label, sheet.index, cut.no, cut.fromEdge, cut.height, cut.widths.join(' + '), cut.count])
      })
    })
  })
  return rows
}

// برگ کنترل کارگاه: خلاصه‌ی اعداد لیست برش + پرچم‌های «کنترل سریع» + فهرست موارد نیازمند بررسی.
// ورودی: { projectName, customerName, date, nest, flags, flagged, oversized, hardwareList }
// flagged = خروجی flaggedRows(review, parts)؛ oversized = خروجی review.oversized
export function controlSummaryCsvRows({
  projectName = '',
  customerName = '',
  date = '',
  nest,
  flags = [],
  flagged = [],
  oversized = [],
  hardwareList = [],
}) {
  const rows = [
    ['برگ کنترل لیست برش'],
    ['پروژه', projectName || '—', 'مشتری', customerName || '—', 'تاریخ', date || ''],
    [],
    ['نوع ورق', 'تعداد قطعه', 'تعداد ورق', 'مساحت قطعات (m2)', 'مساحت ورق (m2)', 'ضایعات ٪'],
  ]
  ;((nest && nest.materials) || []).forEach((m) =>
    rows.push([m.label, m.partCount, m.sheetCount, m.usedArea.toFixed(2), m.sheetArea.toFixed(2), m.wastePercent.toFixed(1)]),
  )
  const totals = (nest && nest.totals) || {}
  rows.push([
    'جمع',
    totals.partCount || 0,
    totals.sheetCount || 0,
    (totals.usedArea || 0).toFixed(2),
    (totals.sheetArea || 0).toFixed(2),
    (totals.wastePercent || 0).toFixed(1),
  ])
  rows.push([])
  rows.push(['کنترل', 'تعداد', 'توضیح'])
  if (!flags.length) rows.push(['بدون مورد', 0, 'لیست با چیدمان و ورق‌ها هم‌خوان است'])
  flags.forEach((f) =>
    rows.push([f.label, f.count, f.names && f.names.length ? f.names.join(' | ') : f.hint || '']),
  )
  if (hardwareList.length) {
    rows.push([])
    rows.push(['یراق', 'تعداد', 'واحد'])
    hardwareList.forEach((h) => rows.push([h.name, h.quantity, h.unit]))
  }
  rows.push([])
  rows.push(['#', 'ماژول', 'قطعه', 'طول (mm)', 'عرض (mm)', 'تعداد', 'نوع ورق', 'علت'])
  let index = 0
  flagged.forEach((r) => {
    index += 1
    const p = r.part
    rows.push([
      index,
      p.moduleName || '',
      p.partName || '',
      p.length,
      p.width,
      p.quantity,
      MATERIAL_LABELS[p.material] || p.material,
      r.flagLabel || '',
    ])
  })
  oversized.forEach((o) => {
    index += 1
    rows.push([index, o.moduleName || '', o.label || '', o.length, o.width, 1, o.materialLabel || '', o.reason || ''])
  })
  return rows
}

// باقی‌مانده‌های قابل نگهداری هر ورق
export function leftoversCsvRows(nest) {
  const rows = [['نوع ورق', 'ورق', 'محل', 'طول (mm)', 'عرض (mm)']]
  nest.materials.forEach((m) => {
    m.sheets.forEach((sheet) => {
      sheet.leftovers.forEach((o) => {
        rows.push([m.label, sheet.index, o.where, o.length, o.width])
      })
    })
  })
  return rows
}
