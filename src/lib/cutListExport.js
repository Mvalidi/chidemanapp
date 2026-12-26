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

// ---------- خروجی DXF برای CNC ----------
// چیدمان ورق‌ها به‌صورت DXF نسخه‌ی ۱۲ (ASCII، میلی‌متر): هر ورق یک مستطیل، هر قطعه یک POLYLINE بسته
// (مرز واقعی قطعه‌های کمانی/چرخیده)، حفره‌ها و شیارها هم POLYLINE، و کد + ابعاد قطعه با TEXT.
// لایه‌ها: SHEET (کادر ورق)، TRIM (ناحیه‌ی قابل برش)، PART (قطعه)، HOLE (حفره‌ی سینک/گاز)،
// GROOVE (شیار پشت)، TEXT (برچسب‌ها). متن‌ها فقط ASCII هستند تا در همه‌ی نرم‌افزارهای CAM درست باز شوند.

const dxfNum = (v) => String(Math.round(Number(v) * 100) / 100)
const dxfText = (value) => String(value === undefined || value === null ? '' : value).replace(/[^\x20-\x7e]/g, '?')

function rectPoints(x, y, w, h) {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
}

// POLYLINE بسته‌ی R12 (سازگار با همه‌ی نرم‌افزارهای برش/CNC)
function dxfPolyline(layer, points) {
  const out = ['0', 'POLYLINE', '8', layer, '66', '1', '70', '1']
  points.forEach(([x, y]) => out.push('0', 'VERTEX', '8', layer, '10', dxfNum(x), '20', dxfNum(y)))
  out.push('0', 'SEQEND', '8', layer)
  return out
}

function dxfLabel(layer, x, y, height, text) {
  return ['0', 'TEXT', '8', layer, '10', dxfNum(x), '20', dxfNum(y), '40', dxfNum(height), '1', dxfText(text)]
}

// مثل نقشه‌ی ورق در لیست برش: قطعه‌ی کمانی مرز واقعی دارد و اگر ۹۰ درجه چرخیده باشد مرز هم می‌چرخد
function placementOutline(p) {
  const outline = p.outline || (p.arc && Array.isArray(p.arc.outline) ? p.arc.outline : null)
  if (outline && outline.length >= 3) {
    return outline.map(([x, y]) => (p.swap ? [p.width - y, x] : [x, y])).map(([x, y]) => [p.x + x, p.y + y])
  }
  return rectPoints(p.x, p.y, p.w, p.h)
}

function placementHoles(p) {
  return (Array.isArray(p.holes) ? p.holes : []).map((h) => {
    const pts = [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]].map(([x, y]) => (p.swap ? [p.width - y, x] : [x, y]))
    const xs = pts.map((q) => q[0])
    const ys = pts.map((q) => q[1])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return { x: p.x + minX, y: p.y + minY, w: Math.max(1, Math.max(...xs) - minX), h: Math.max(1, Math.max(...ys) - minY) }
  })
}

function placementGrooves(p) {
  return (Array.isArray(p.grooves) ? p.grooves : []).map((g) => {
    const at = Number(g.at) || 0
    const width = Math.max(1, Number(g.width) || 0)
    const len = Math.max(1, Number(p.length) || 0)
    const pts = [[0, at], [len, at], [len, at + width], [0, at + width]].map(([x, y]) => (p.swap ? [p.width - y, x] : [x, y]))
    const xs = pts.map((q) => q[0])
    const ys = pts.map((q) => q[1])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return { x: p.x + minX, y: p.y + minY, w: Math.max(1, Math.max(...xs) - minX), h: Math.max(1, Math.max(...ys) - minY) }
  })
}

// خروجی: رشته‌ی DXF کامل؛ ورق‌ها کنار هم با فاصله‌ی ۲۰۰ میلی‌متر چیده می‌شوند و بالای هر ورق
// شناسه‌ی آن (SHEET body-1 2100x2800) نوشته می‌شود.
export function nestDxf(nest, { projectName = '' } = {}) {
  const GAP = 200
  const body = []
  let offsetX = 0
  let maxY = 0
  let sheetCount = 0
  ;((nest && nest.materials) || []).forEach((m) => {
    const size = m.sheet || {}
    const L = Number(size.length) || 0
    const W = Number(size.width) || 0
    if (!(L > 0 && W > 0)) return
    const trim = Math.max(0, Number(m.trim) || 0)
    m.sheets.forEach((sheet) => {
      sheetCount += 1
      body.push(...dxfPolyline('SHEET', rectPoints(offsetX, 0, L, W)))
      if (trim > 0) body.push(...dxfPolyline('TRIM', rectPoints(offsetX + trim, trim, L - 2 * trim, W - 2 * trim)))
      body.push(...dxfLabel('TEXT', offsetX, W + 60, 70, `SHEET ${m.material}-${sheet.index} ${Math.round(L)}x${Math.round(W)}`))
      sheet.placements.forEach((p) => {
        body.push(...dxfPolyline('PART', placementOutline(p).map(([x, y]) => [x + offsetX, y])))
        placementHoles(p).forEach((h) => body.push(...dxfPolyline('HOLE', rectPoints(h.x + offsetX, h.y, h.w, h.h))))
        placementGrooves(p).forEach((g) => body.push(...dxfPolyline('GROOVE', rectPoints(g.x + offsetX, g.y, g.w, g.h))))
        const height = Math.max(8, Math.min(30, Math.min(p.w, p.h) / 6))
        const label = `${p.code || ''} ${Math.round(p.length)}x${Math.round(p.width)}`.trim()
        body.push(...dxfLabel('TEXT', p.x + offsetX + Math.min(p.w * 0.08, 24), p.y + p.h / 2 - height / 2, height, label))
      })
      offsetX += L + GAP
      maxY = Math.max(maxY, W)
    })
  })
  const header = [
    '0', 'SECTION', '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1009',
    '9', '$EXTMIN', '10', '0', '20', '0', '30', '0',
    '9', '$EXTMAX', '10', dxfNum(Math.max(0, offsetX - GAP)), '20', dxfNum(maxY), '30', '0',
    '0', 'ENDSEC',
    '0', 'SECTION', '2', 'ENTITIES',
  ]
  const note = projectName ? `PROJECT ${dxfText(projectName)}` : ''
  if (note) body.push(...dxfLabel('TEXT', 0, -120, 70, note))
  return [...header, ...body, '0', 'ENDSEC', '0', 'EOF', ''].join('\r\n')
}
