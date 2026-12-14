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
