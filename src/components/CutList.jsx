import { useMemo, useState } from 'react'
import { nestParts, aggregateParts, aggregateKey, codesByAggregateKey, bandUsage, MATERIAL_ORDER, edgeLabel, trimOffset } from '../lib/nesting.js'
import { MATERIAL_LABELS } from '../lib/parts.js'
import { DEFAULT_SHEET_COLOR, grainLabel } from '../lib/sheets.js'
import { num, dimText, todayStamp, todayText, dateTimeText } from '../lib/format.js'
import { aggregateCsvRows, controlSummaryCsvRows, cutSequenceCsvRows, detailCsvRows, leftoversCsvRows, nestDxf, toCsv } from '../lib/cutListExport.js'
import { flaggedRows, reviewParts } from '../lib/review.js'
import ReviewCard from './ReviewCard.jsx'
import Icon from './Icon.jsx'

const COLORS = {
  body: { fill: '#bfdbfe', stroke: '#1e40af' },
  facade: { fill: '#fde68a', stroke: '#92400e' },
  back: { fill: '#e9d5ff', stroke: '#6b21a8' },
  top: { fill: '#d6d3d1', stroke: '#44403c' },
  plinth: { fill: '#cbd5e1', stroke: '#334155' },
  crown: { fill: '#fecdd3', stroke: '#9f1239' },
}

// مرز واقعی قطعه روی ورق. قطعه‌ی کمانی با همان کمان رسم می‌شود؛
// اگر قطعه ۹۰ درجه چرخیده روی ورق نشسته باشد، مرز هم با آن می‌چرخد.
function outlineOf(p) {
  const outline = p.outline || (p.arc && Array.isArray(p.arc.outline) ? p.arc.outline : null)
  if (!outline || outline.length < 3) return null
  const pts = outline.map(([x, y]) => (p.swap ? [p.width - y, x] : [x, y]))
  return pts.map(([x, y]) => `${p.x + x},${p.y + y}`).join(' ')
}

// برش‌های داخلی قطعه (جای سینک/گاز) روی ورق. مثل مرز قطعه، اگر قطعه ۹۰ درجه چرخیده باشد
// مختصات برش هم با آن می‌چرخد.
function holesOf(p) {
  const holes = Array.isArray(p.holes) ? p.holes : []
  return holes.map((h, index) => {
    const x0 = Number(h.x0) || 0
    const x1 = Number(h.x1) || 0
    const y0 = Number(h.y0) || 0
    const y1 = Number(h.y1) || 0
    const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => (p.swap ? [p.width - y, x] : [x, y]))
    const xs = pts.map((q) => q[0])
    const ys = pts.map((q) => q[1])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return {
      key: `${h.moduleId || 'hole'}-${index}`,
      name: h.name || 'سینک/گاز',
      x: p.x + minX,
      y: p.y + minY,
      w: Math.max(1, Math.max(...xs) - minX),
      h: Math.max(1, Math.max(...ys) - minY),
    }
  })
}

// شیار ورق پشت روی قطعه (بغل/کف): نوار موازی لبه‌ی عقب در فاصله‌ی at با عرض width.
// مثل برش‌ها، اگر قطعه ۹۰ درجه چرخیده باشد مختصات شیار هم می‌چرخد.
function groovesOf(p) {
  const grooves = Array.isArray(p.grooves) ? p.grooves : []
  return grooves.map((g, index) => {
    const at = Number(g.at) || 0
    const width = Math.max(1, Number(g.width) || 0)
    const len = Math.max(1, Number(p.length) || 0)
    const pts = [[0, at], [len, at], [len, at + width], [0, at + width]].map(([x, y]) => (p.swap ? [p.width - y, x] : [x, y]))
    const xs = pts.map((q) => q[0])
    const ys = pts.map((q) => q[1])
    const minX = Math.min(...xs)
    const minY = Math.min(...ys)
    return {
      key: `groove-${index}`,
      at,
      width,
      depth: Number(g.depth) || 0,
      x: p.x + minX,
      y: p.y + minY,
      w: Math.max(1, Math.max(...xs) - minX),
      h: Math.max(1, Math.max(...ys) - minY),
    }
  })
}

// لبه‌های نواردار قطعه روی نقشه‌ی ورق. اگر قطعه ۹۰ درجه چرخیده باشد (swap)، همان چرخش
// روی وجه‌ها هم اعمال می‌شود: جلو→لبه‌ی راست، پشت→چپ، چپ→بالا، راست→پایین.
function bandLinesOf(p) {
  const edges = p.edges || ''
  if (!edges) return []
  const t = 10 // ضخامت نمایشی نوار (میلی‌متر روی ورق)
  const pos = p.swap
    ? { T: 'right', B: 'left', L: 'top', R: 'bottom' }
    : { T: 'top', B: 'bottom', L: 'left', R: 'right' }
  const lines = []
  edges.split('').forEach((side) => {
    if (pos[side] === 'top') lines.push({ x1: p.x, y1: p.y + t / 2, x2: p.x + p.w, y2: p.y + t / 2 })
    else if (pos[side] === 'bottom') lines.push({ x1: p.x, y1: p.y + p.h - t / 2, x2: p.x + p.w, y2: p.y + p.h - t / 2 })
    else if (pos[side] === 'left') lines.push({ x1: p.x + t / 2, y1: p.y, x2: p.x + t / 2, y2: p.y + p.h })
    else lines.push({ x1: p.x + p.w - t / 2, y1: p.y, x2: p.x + p.w - t / 2, y2: p.y + p.h })
  })
  return lines
}

// خطوط برش هر ورق: بین قطعه‌های هم‌نوار (برش عمودی) و بالای هر نوار (برش افقی)
function seamsOf(sheet, size) {
  const kerf = Math.max(0, Number(size.kerf) || 0)
  const groups = new Map()
  sheet.placements.forEach((p) => {
    const key = Math.round(p.y)
    const list = groups.get(key) || []
    list.push(p)
    groups.set(key, list)
  })
  const lines = []
  groups.forEach((list, y) => {
    const sorted = [...list].sort((a, b) => a.x - b.x)
    sorted.forEach((p, i) => {
      if (i === sorted.length - 1) return
      const x = p.x + p.w + kerf / 2
      lines.push({ x1: x, y1: y, x2: x, y2: y + p.h })
    })
    lines.push({ x1: 0, y1: y - kerf / 2, x2: size.length, y2: y - kerf / 2 })
  })
  return lines
}

// اندازه و خطوط نوشته‌ی نام قطعه روی نقشه‌ی ورق. تا وقتی نام (و ابعاد) با اندازه‌ی
// خوانا جا شود نوشته می‌شود؛ قطعه‌ی خیلی کوچک نوشته ندارد و نامش با نگه‌داشتن ماوس
// (تولتیپ خود SVG) نشان داده می‌شود.
function labelLayoutOf(p) {
  const name = String(p.label || '').trim()
  if (!name) return null
  const arcText = p.arc ? `کمان R${num(p.arc.radius)} · ${num(p.arc.angle)}°` : ''
  const lines = arcText ? [name, p.dims, arcText] : [name, p.dims]
  // پهنای تقریبی هر حرف فارسی حدود ۰٫۶ اندازه‌ی قلم است
  const maxChars = Math.max(...lines.map((t) => String(t).length))
  const byWidth = (p.w - 44) / Math.max(1, maxChars * 0.6)
  const byHeight = (p.h - 36) / (lines.length * 1.32)
  const fontSize = Math.min(60, byWidth, byHeight)
  if (fontSize < 19) return null
  return { lines, fontSize }
}

// یک ورق با قطعات چیده‌شده، شماره‌ی قطعه، خطوط برش و نوار مقیاس.
// مختصات همان میلی‌متر واقعی است؛ حاشیه‌ی ۷۰ میلی‌متری فقط برای نوار مقیاس است.
function SheetSvg({ sheet, size, material, activeCodes = null, onPickPiece = null }) {
  const color = COLORS[material] || COLORS.body
  // هایلایت دوطرفه: کدهای انتخاب‌شده در جدول، روی نقشه پررنگ می‌شوند و بقیه کم‌رنگ
  const hasActive = Boolean(activeCodes && activeCodes.size > 0)
  const trim = trimOffset(size)
  const innerW = Math.max(0, size.length - 2 * trim)
  const innerH = Math.max(0, size.width - 2 * trim)
  // حاشیه‌ی بوم نقشه: جای نوار مقیاس و متن آن
  const margin = 120
  const seams = seamsOf(sheet, size)
  return (
    <svg
      viewBox={`${-margin} ${-margin} ${size.length + margin * 2} ${size.width + margin * 2}`}
      role="img"
      aria-label={`ورق شماره ${sheet.index}`}
    >
      <rect className="sheet-bg" x={0} y={0} width={size.length} height={size.width} fill="#0b1220" stroke="#94a3b8" strokeWidth={8} />
      <rect
        className="sheet-trim"
        x={trim}
        y={trim}
        width={innerW}
        height={innerH}
        fill="none"
        stroke="#475569"
        strokeWidth={4}
        strokeDasharray="24 16"
      />
      {seams.map((l, i) => (
        <line key={`seam-${i}`} className="cut-line" x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#0ea5e9" strokeWidth={3} strokeDasharray="18 12" strokeOpacity={0.55} />
      ))}
      {sheet.placements.map((p, i) => {
        const pts = outlineOf(p)
        const holes = holesOf(p)
        const grooves = groovesOf(p)
        const badge = Math.max(26, Math.min(46, Math.min(p.w, p.h) / 5))
        const active = hasActive && activeCodes.has(p.code)
        const dimmed = hasActive && !active
        const pieceStroke = active ? '#0b1220' : color.stroke
        const labelLayout = labelLayoutOf(p)
        // متن تولتیپ با نگه‌داشتن ماوس روی هر قطعه (برای قطعه‌های کوچک که نوشته ندارند)
        const tip = [p.code, p.label, p.dims, p.moduleName ? `ماژول: ${p.moduleName}` : '', p.rot ? 'چرخیده ۹۰°' : '']
          .filter(Boolean)
          .join(' · ')
        return (
          <g
            key={i}
            opacity={dimmed ? 0.3 : 1}
            className={onPickPiece ? 'piece-click' : undefined}
            onClick={onPickPiece ? () => onPickPiece(p.code || '') : undefined}
          >
            <title>{tip}</title>
            {pts ? (
              <polygon
                className="piece"
                points={pts}
                fill={color.fill}
                stroke={pieceStroke}
                strokeWidth={active ? 11 : 4}
                strokeLinejoin="round"
              />
            ) : (
              <rect
                className="piece"
                x={p.x}
                y={p.y}
                width={p.w}
                height={p.h}
                fill={color.fill}
                stroke={pieceStroke}
                strokeWidth={active ? 11 : 4}
              />
            )}
            {holes.map((h) => (
              <rect
                key={h.key}
                x={h.x}
                y={h.y}
                width={h.w}
                height={h.h}
                fill="none"
                stroke="#dc2626"
                strokeWidth={4}
                strokeDasharray="16 10"
              >
                <title>{`برش ${h.name}: ${Math.round(h.w)}×${Math.round(h.h)} mm`}</title>
              </rect>
            ))}
            {grooves.map((g) => (
              <rect
                key={g.key}
                x={g.x}
                y={g.y}
                width={g.w}
                height={g.h}
                fill="none"
                stroke="#0284c7"
                strokeWidth={4}
                strokeDasharray="10 8"
              >
                <title>{`شیار ورق پشت: عرض ${Math.round(g.width)} × عمق ${Math.round(g.depth)} mm، ${Math.round(g.at)} mm از لبه‌ی عقب`}</title>
              </rect>
            ))}
            {labelLayout && (
              <text
                className="piece-label"
                x={p.x + p.w / 2}
                y={p.y + p.h / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={labelLayout.fontSize}
                fill="#0f172a"
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                {labelLayout.lines.map((line, li) => (
                  <tspan
                    key={li}
                    x={p.x + p.w / 2}
                    dy={li === 0 ? `${-0.5 * (labelLayout.lines.length - 1)}em` : '1.2em'}
                  >
                    {line}
                  </tspan>
                ))}
              </text>
            )}
            {bandLinesOf(p).map((l, k) => (
              <line
                key={`band-${k}`}
                className="band-mark"
                x1={l.x1}
                y1={l.y1}
                x2={l.x2}
                y2={l.y2}
                strokeWidth={10}
              />
            ))}
            <g>
              <circle className="piece-badge" cx={p.x + badge + 6} cy={p.y + badge + 6} r={badge} fill="#0f172a" stroke="#f8fafc" strokeWidth={5} />
              <text
                className="piece-badge-text"
                x={p.x + badge + 6}
                y={p.y + badge + 6}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={badge * 1.05}
                fontWeight="700"
                fill="#f8fafc"
                fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
              >
                {p.no ?? ''}
              </text>
            </g>
          </g>
        )
      })}
      {/* نوار مقیاس ۵۰۰ میلی‌متری: در چاپ با آن مقیاس نقشه را کنترل می‌کنند */}
      <g className="scale-bar" stroke="#e2e8f0" strokeWidth={10}>
        <line x1={0} y1={size.width + 44} x2={500} y2={size.width + 44} />
        <line x1={0} y1={size.width + 18} x2={0} y2={size.width + 70} />
        <line x1={250} y1={size.width + 26} x2={250} y2={size.width + 62} />
        <line x1={500} y1={size.width + 18} x2={500} y2={size.width + 70} />
      </g>
      <text
        className="scale-bar-text"
        x={520}
        y={size.width + 44}
        dominantBaseline="middle"
        fontSize={78}
        fill="#e2e8f0"
        fontFamily="Vazirmatn Variable, Tahoma, sans-serif"
      >
        ۵۰۰ میلی‌متر
      </text>
    </svg>
  )
}


export default function CutList({
  parts,
  cutRules,
  sheetMap,
  inventory,
  sheetIds,
  onSheetChange,
  onRegenerate,
  edgeBands = [],
  edgeBandIds = {},
  onEdgeBandChange,
  hardwareList = [],
  cutListLock = null,
  onLockCutList,
  onUnlockCutList,
  onDeductSheets,
  sheetsDeductedAt = null,
  projectName = '',
  customerName = '',
  layout = null,
  freshParts = [],
}) {
  const [message, setMessage] = useState('')
  const [showDetails, setShowDetails] = useState(false)
  // پرچم فعال «کنترل سریع» و کدهای انتخاب‌شده برای هایلایت دوطرفه‌ی جدول ↔ نقشه‌ی ورق
  const [activeFlag, setActiveFlag] = useState('')
  const [pick, setPick] = useState({ codes: [] })
  // تاریخ یک بار هنگام باز شدن بخش حساب می‌شود (برای نام فایل و سرصفحه‌ی چاپ)
  const [stamp] = useState(() => todayStamp())
  const [printedAt] = useState(() => todayText())

  const nest = nestParts(parts, sheetMap)
  // لیست تجمیعی ابعاد همان قطعه‌های پروژه است (نه نتیجه‌ی چیدمان) تا با «پروژه و قطعات» یکی باشد
  const aggregated = useMemo(() => aggregateParts(parts), [parts])
  // کد هر قطعه (همان کد برچسب و نقشه‌ی ورق) روی ردیف هم‌اندازه‌اش می‌نشیند
  const aggregatedWithCodes = useMemo(() => {
    const codes = codesByAggregateKey(nest)
    return aggregated.map((r) => ({ ...r, codes: codes.get(aggregateKey(r)) || [] }))
  }, [aggregated, nest])
  // کنترل سریع مشترک با «پروژه و قطعات» + هایلایت دوطرفه‌ی کد قطعه بین جدول‌ها و نقشه‌ی ورق‌ها
  const review = useMemo(() => reviewParts(parts, { freshParts, layout, sheetMap, nest }), [parts, freshParts, layout, sheetMap, nest])
  const flagged = useMemo(() => flaggedRows(review, parts), [review, parts])
  const activeFlagObj = activeFlag ? review.flags.find((f) => f.id === activeFlag) : null
  const activeCodes = useMemo(() => new Set(pick.codes || []), [pick])
  const isRowActive = (r) => (r.codes || []).some((code) => activeCodes.has(code))
  function toggleRow(r) {
    if (!(r.codes || []).length) return
    setPick(isRowActive(r) ? { codes: [] } : { codes: r.codes })
  }
  function pickCode(code) {
    if (!code) return
    setPick(pick.codes && pick.codes.length === 1 && pick.codes[0] === code ? { codes: [] } : { codes: [code] })
  }
  const bandStats = bandUsage(nest, edgeBands, edgeBandIds, cutRules.bandWastePercent)
  const bandTotal = {
    edges: bandStats.reduce((s, r) => s + r.edges, 0),
    meters: Math.round(bandStats.reduce((s, r) => s + r.meters, 0) * 100) / 100,
    purchase: Math.round(bandStats.reduce((s, r) => s + r.purchaseMeters, 0) * 100) / 100,
    cost: bandStats.reduce((s, r) => s + r.cost, 0),
    purchaseCost: bandStats.reduce((s, r) => s + r.purchaseCost, 0),
  }

  // نیاز ورق‌ها در برابر موجودی انبار هر ورق (همان ورق‌هایی که در «ورق هر نوع» انتخاب شده‌اند)
  const sheetNeeds = (() => {
    const map = new Map()
    nest.materials.forEach((m) => {
      const info = m.sheet
      if (!info || !info.sheetId || m.sheetCount <= 0) return
      const row = map.get(info.sheetId) || {
        sheetId: info.sheetId,
        name: info.name || 'ورق',
        count: 0,
        length: info.length,
        width: info.width,
      }
      row.count += m.sheetCount
      map.set(info.sheetId, row)
    })
    return [...map.values()].map((row) => {
      const stock = (inventory || []).find((s) => s.id === row.sheetId)
      const available = Math.max(0, Number(stock && stock.quantity) || 0)
      return { ...row, available, lack: Math.max(0, row.count - available) }
    })
  })()
  const totalLack = sheetNeeds.reduce((s, r) => s + r.lack, 0)

  // اثر انگشت لیست برای تشخیص «بعد از قفل تغییر کرده»
  const signature = `${nest.totals.partCount}|${nest.totals.sheetCount}|${nest.totals.usedArea.toFixed(2)}`
  const lockStale = Boolean(cutListLock && cutListLock.signature && cutListLock.signature !== signature)

  function downloadText(name, text, type, note) {
    const blob = new Blob([text], { type })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
    setMessage(note || `فایل ${name} ساخته شد.`)
  }

  function downloadCsv(name, rows) {
    downloadText(name, toCsv(rows), 'text/csv;charset=utf-8')
  }

  // خروجی DXF چیدمان ورق‌ها برای CNC (هر ورق با قطعه‌ها، حفره‌ها، شیارها و کد قطعه)
  function downloadDxf() {
    downloadText(`cutlist-${stamp}.dxf`, nestDxf(nest, { projectName }), 'application/dxf', 'فایل DXF چیدمان ورق‌ها برای CNC ساخته شد.')
  }

  function regenerate() {
    if (cutListLock) return setMessage('لیست قفل است؛ برای تولید مجدد، اول قفل را باز کنید.')
    if (!window.confirm('لیست قطعات با چیدمان فعلی بازتولید شود؟ ویرایش‌های دستی از بین می‌روند.')) return
    onRegenerate()
    setMessage('لیست قطعات از چیدمان بازتولید شد.')
  }

  function toggleLock() {
    if (cutListLock) {
      if (!window.confirm('قفل لیست برش باز شود؟ نسخه‌ی چاپی قبلی دیگر معتبر نیست.')) return
      onUnlockCutList()
      setMessage('قفل لیست برش باز شد.')
      return
    }
    onLockCutList(signature)
    setMessage('لیست برش قفل شد؛ اعداد چاپی همین نسخه‌اند و تولید مجدد بسته می‌شود.')
  }

  function deductSheets() {
    if (!onDeductSheets) return
    const rows = sheetNeeds.filter((r) => r.count > 0)
    if (!rows.length) return setMessage('ورقی برای کسر از انبار نیست.')
    const total = rows.reduce((s, r) => s + r.count, 0)
    if (!window.confirm(`${total} ورق از موجودی انبار کسر شود؟`)) return
    onDeductSheets(rows.map((r) => ({ sheetId: r.sheetId, count: r.count })))
    setMessage(`${total} ورق از موجودی انبار کسر شد.`)
  }

  return (
    <section>
      {/* سرصفحه‌ی چاپ: فقط روی کاغذ دیده می‌شود */}
      <div className="print-only print-head">
        <h2>لیست برش کارگاه</h2>
        <p>
          پروژه: {projectName || '—'} · مشتری: {customerName || '—'} · تاریخ: {printedAt}
          {cutListLock ? ` · نسخه‌ی ${num(cutListLock.version)} (قفل‌شده)` : ''}
        </p>
        <p>
          عرض برش {num(cutRules.kerf)} میلی‌متر · حاشیه‌ی ضایعات هر لبه {num(cutRules.wasteMargin)} میلی‌متر ·{' '}
          {num(nest.totals.sheetCount)} ورق · {num(nest.totals.partCount)} قطعه · ضایعات {nest.totals.wastePercent.toFixed(1)}٪
        </p>
      </div>

      {/* برگ کنترل کارگاه: فقط روی کاغذ، بالای لیست؛ کارگاه/آنالیست بعد از کنترل تیک می‌زند */}
      <div className="print-only print-check">
        <h3>برگ کنترل کارگاه</h3>
        <table className="control-table">
          <tbody>
            <tr>
              <th>☐ تعداد ورق‌ها</th>
              <td>
                {num(nest.totals.sheetCount)} ورق ({nest.materials.map((m) => `${m.label} ${num(m.sheetCount)}`).join(' · ')})
              </td>
            </tr>
            <tr>
              <th>☐ تعداد قطعات</th>
              <td>{num(nest.totals.partCount)} قطعه</td>
            </tr>
            <tr>
              <th>☐ ضایعات</th>
              <td>
                {nest.totals.wastePercent.toFixed(1)}٪ · مساحت قطعات {nest.totals.usedArea.toFixed(2)} از{' '}
                {nest.totals.sheetArea.toFixed(2)} m²
              </td>
            </tr>
            <tr>
              <th>☐ نوار لبه</th>
              <td>
                {bandTotal.meters.toFixed(2)} متر واقعی · {bandTotal.purchase.toFixed(2)} متر خرید · {num(bandTotal.edges)} لبه
              </td>
            </tr>
            <tr>
              <th>☐ قطعات جا نشده</th>
              <td>{num(nest.totals.oversized)}</td>
            </tr>
            <tr>
              <th>☐ موارد کنترل سریع</th>
              <td>
                {review.flags.length ? review.flags.map((f) => `${f.label}: ${num(f.count)}`).join(' · ') : 'بدون مورد'}
              </td>
            </tr>
          </tbody>
        </table>
        <div className="print-sign">کنترل‌شده توسط: ...................... &nbsp;&nbsp;&nbsp; تاریخ: ...................</div>
      </div>

      <h2 className="no-print">لیست برش کارگاه</h2>
      <p className="hint no-print">
        عرض برش {num(cutRules.kerf)} میلی‌متر · حاشیه‌ی ضایعات هر لبه {num(cutRules.wasteMargin)} میلی‌متر. شماره‌ی هر قطعه
        روی نقشه‌ی ورق، در جدول‌ها و در نسخه‌ی چاپی یکی است؛ بر اساس همان شماره برچسب بزنید. مساحت قطعه‌های کمانی به صورت
        «مستطیل دور قطعه» حساب می‌شود.
      </p>

      <div className="actions no-print">
        <button type="button" className="primary" onClick={() => window.print()}>
          <Icon name="print" size={15} />
          چاپ لیست برش
        </button>
        <button type="button" onClick={() => downloadCsv(`cutlist-${stamp}.csv`, aggregateCsvRows(aggregatedWithCodes))}>
          <Icon name="download" size={15} />
          خروجی CSV ابعاد
        </button>
        <button type="button" onClick={() => downloadCsv(`cutlist-detail-${stamp}.csv`, detailCsvRows(nest))}>
          <Icon name="download" size={15} />
          خروجی CSV جزئیات
        </button>
        <button type="button" onClick={() => downloadCsv(`cutlist-cuts-${stamp}.csv`, cutSequenceCsvRows(nest))}>
          <Icon name="download" size={15} />
          خروجی CSV ترتیب برش
        </button>
        <button type="button" onClick={() => downloadCsv(`cutlist-leftovers-${stamp}.csv`, leftoversCsvRows(nest))}>
          <Icon name="download" size={15} />
          خروجی CSV باقی‌مانده‌ها
        </button>
        <button type="button" onClick={downloadDxf}>
          <Icon name="download" size={15} />
          خروجی DXF برای CNC
        </button>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `cutlist-control-${stamp}.csv`,
              controlSummaryCsvRows({
                projectName,
                customerName,
                date: printedAt,
                nest,
                flags: review.flags,
                flagged,
                oversized: review.oversized,
                hardwareList,
              }),
            )
          }
        >
          <Icon name="download" size={15} />
          خروجی CSV برگ کنترل
        </button>
        <button type="button" onClick={regenerate} disabled={Boolean(cutListLock)}>
          <Icon name="refresh" size={15} />
          تولید مجدد لیست از چیدمان
        </button>
        <button type="button" onClick={toggleLock} className={cutListLock ? '' : 'primary'}>
          <Icon name={cutListLock ? 'unlock' : 'lock'} size={15} />
          {cutListLock ? 'باز کردن قفل لیست' : 'قفل لیست برش'}
        </button>
      </div>
      {message && <p className="success no-print">{message}</p>}

      <ReviewCard totals={review.totals} flags={review.flags} active={activeFlag} onPick={setActiveFlag}>
        {activeFlagObj && activeFlag === 'oversized' && (
          <div className="table-wrap review-detail">
            <table className="review-list">
              <thead>
                <tr>
                  <th>ماژول</th>
                  <th>قطعه</th>
                  <th>ابعاد (mm)</th>
                  <th>نوع ورق</th>
                  <th>علت</th>
                </tr>
              </thead>
              <tbody>
                {review.oversized.map((o, i) => (
                  <tr key={`${o.label}-${i}`}>
                    <td>{o.moduleName || '—'}</td>
                    <td>{o.label}</td>
                    <td>{dimText(o.length, o.width)}</td>
                    <td>{o.materialLabel}</td>
                    <td>{o.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {activeFlagObj && activeFlag === 'module-missing-parts' && (
          <p className="hint review-detail">ماژول‌های بدون ردیف: {(activeFlagObj.names || []).join('، ') || '—'}</p>
        )}
        {activeFlagObj && activeFlag !== 'oversized' && activeFlag !== 'module-missing-parts' && (
          <div className="table-wrap review-detail">
            <table className="review-list">
              <thead>
                <tr>
                  <th>ماژول</th>
                  <th>قطعه</th>
                  <th>طول (mm)</th>
                  <th>عرض (mm)</th>
                  <th>تعداد</th>
                  <th>نوع ورق</th>
                  <th>علت</th>
                </tr>
              </thead>
              <tbody>
                {flagged
                  .filter((r) => r.flagId === activeFlag)
                  .map((r) => (
                    <tr key={`${r.part.id}-${r.flagId}`}>
                      <td>{r.part.moduleName || '—'}</td>
                      <td>{r.part.partName}</td>
                      <td>{num(r.part.length)}</td>
                      <td>{num(r.part.width)}</td>
                      <td>{num(r.part.quantity)}</td>
                      <td>{MATERIAL_LABELS[r.part.material]}</td>
                      <td>{r.flagLabel}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </ReviewCard>

      {cutListLock && (
        <div className="card lock-line">
          <strong>لیست برش قفل شده است</strong>
          <span>
            نسخه‌ی {num(cutListLock.version)} · {dateTimeText(cutListLock.lockedAt)} ·{' '}
            {num(nest.totals.partCount)} قطعه · {num(nest.totals.sheetCount)} ورق
          </span>
          {lockStale && (
            <span className="error">
              ⚠ اعداد این لیست بعد از قفل عوض شده‌اند (چیدمان یا قطعه‌ها تغییر کرده). برای کارگاه از نسخه‌ی چاپی
              قفل‌شده استفاده کنید، یا قفل را باز و نسخه‌ی تازه صادر کنید.
            </span>
          )}
        </div>
      )}

      <h3 className="no-print">ورق هر نوع</h3>
      <div className="card form-grid no-print">
        {MATERIAL_ORDER.map((material) => {
          const sheet = inventory.find((s) => s.id === (sheetIds || {})[material])
          return (
            <label key={material}>
              {MATERIAL_LABELS[material]}
              <select value={(sheetIds || {})[material] || ''} onChange={(e) => onSheetChange(material, e.target.value)}>
                <option value="">قوانین برش (بدون رگه)</option>
                {inventory.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {dimText(s.length, s.width)} · {num(s.thickness)} mm
                  </option>
                ))}
              </select>
              {sheet ? (
                <span className="hint sheet-line">
                  <span className="sheet-color" style={{ background: sheet.color || DEFAULT_SHEET_COLOR }} />
                  {sheet.patterned ? `طرح‌دار · رگه ${grainLabel(sheet.grain)}` : 'ساده'}
                  {Number(sheet.quantity) > 0 ? ` · موجودی ${num(sheet.quantity)}` : ' · موجودی صفر'}
                </span>
              ) : (
                <span className="hint sheet-line">
                  {dimText(cutRules.sheetLength, cutRules.sheetWidth)} · بدون رگه
                </span>
              )}
            </label>
          )
        })}
      </div>

      {parts.length === 0 ? (
        <p className="hint empty-state">
          <Icon name="ruler" size={22} />
          لیست قطعات خالی است. اول در بخش «پروژه و قطعات» لیست را از چیدمان تولید کنید یا قطعه اضافه کنید.
        </p>
      ) : (
        <>

          {sheetNeeds.length > 0 && (
            <>
              <h3>ورق‌های انبار برای این پروژه</h3>
              <div className="card table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ورق</th>
                      <th>ابعاد (mm)</th>
                      <th>نیاز (ورق)</th>
                      <th>موجودی انبار</th>
                      <th>کمبود</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheetNeeds.map((row) => (
                      <tr key={row.sheetId}>
                        <td>{row.name}</td>
                        <td>{dimText(row.length, row.width)}</td>
                        <td>{num(row.count)}</td>
                        <td>{num(row.available)}</td>
                        <td className={row.lack > 0 ? 'error' : ''}>{row.lack > 0 ? num(row.lack) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="actions no-print">
                  <button type="button" onClick={deductSheets}>
                    <Icon name="boxes" size={15} />
                    کسر ورق‌ها از موجودی انبار
                  </button>
                  {sheetsDeductedAt && (
                    <span className="hint">آخرین کسر از انبار: {dateTimeText(sheetsDeductedAt)}</span>
                  )}
                </div>
                {totalLack > 0 && (
                  <p className="error">
                    کمبود {num(totalLack)} ورق؛ پیش از برش، ورق را در «موجودی انبار» اضافه کنید یا ورق ارزان‌تری انتخاب کنید.
                  </p>
                )}
              </div>
            </>
          )}

          <h3>خلاصه‌ی ورق‌ها</h3>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>نوع ورق</th>
                  <th>تعداد قطعه</th>
                  <th>تعداد ورق</th>
                  <th>مساحت قطعات (m²)</th>
                  <th>مساحت ورق‌ها (m²)</th>
                  <th>ضایعات</th>
                </tr>
              </thead>
              <tbody>
                {nest.materials.map((m) => (
                  <tr key={m.key}>
                    <td>{m.label}</td>
                    <td>{num(m.partCount)}</td>
                    <td>{num(m.sheetCount)}</td>
                    <td>{m.usedArea.toFixed(2)}</td>
                    <td>{m.sheetArea.toFixed(2)}</td>
                    <td>{m.wastePercent.toFixed(1)}٪</td>
                  </tr>
                ))}
                <tr>
                  <td>جمع</td>
                  <td>{num(nest.totals.partCount)}</td>
                  <td>{num(nest.totals.sheetCount)}</td>
                  <td>{nest.totals.usedArea.toFixed(2)}</td>
                  <td>{nest.totals.sheetArea.toFixed(2)}</td>
                  <td>{nest.totals.wastePercent.toFixed(1)}٪</td>
                </tr>
              </tbody>
            </table>
          </div>

          {nest.totals.oversized > 0 && (
            <p className="error">
              {num(nest.totals.oversized)} قطعه در چیدمان نیامد. دلیل هر قطعه پایین‌تر آمده است؛ ابعاد ورق را بزرگ‌تر کنید،
              قطعه را نصف کنید یا رگه‌ی قطعه را تغییر دهید.
            </p>
          )}

          <h3>لیست ابعاد تجمیعی (برای اره)</h3>
          <p className="hint">
            {num(aggregated.length)} اندازه · جمع {num(aggregated.reduce((s, r) => s + r.count, 0))} قطعه · مرتب از بلندترین.
            قطعه‌های هم‌اندازه با هم جمع شده‌اند؛ جزئیات هر قرارگیری روی ورق در انتهای همین صفحه است. روی هر ردیف بزنید
            تا کدهایش در نقشه‌ی ورق‌ها و جدول جزئیات هایلایت شود؛ روی هر قطعه در نقشه هم بزنید تا ردیفش پیدا شود.
          </p>
          {activeCodes.size > 0 && (
            <p className="hint no-print">
              انتخاب‌شده: {[...activeCodes].slice(0, 8).join('، ')}
              {activeCodes.size > 8 ? ` +${num(activeCodes.size - 8)}` : ''} — روی نقشه‌ی ورق‌ها و جدول‌ها هایلایت شد.{' '}
              <button type="button" onClick={() => setPick({ codes: [] })}>پاک کردن انتخاب</button>
            </p>
          )}
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>نوع ورق</th>
                  <th>کد قطعه‌ها</th>
                  <th>طول × عرض (mm)</th>
                  <th>تعداد</th>
                  <th>مساحت (m²)</th>
                  <th>وجه نوار</th>
                  <th>نوار هر قطعه (m)</th>
                  <th>جمع نوار (m)</th>
                  <th>رگه</th>
                  <th>قطعه‌ها</th>
                </tr>
              </thead>
              <tbody>
                {aggregatedWithCodes.map((r, i) => (
                  <tr
                    key={r.key}
                    className={`cutlist-click${isRowActive(r) ? ' cutlist-active' : ''}`}
                    onClick={() => toggleRow(r)}
                  >
                    <td>{num(i + 1)}</td>
                    <td>{MATERIAL_LABELS[r.material]}</td>
                    <td className="code-cell">
                      {r.codes.length ? (
                        <span className="code-list" title={r.codes.join('، ')}>
                          {r.codes.slice(0, 5).join('، ')}
                          {r.codes.length > 5 ? ` +${num(r.codes.length - 5)}` : ''}
                        </span>
                      ) : (
                        <span className="hint">{r.material === 'profile' ? 'متری — بدون کد ورق' : '—'}</span>
                      )}
                    </td>
                    <td>{dimText(r.length, r.width)}</td>
                    <td>{num(r.count)}</td>
                    <td>{r.area.toFixed(3)}</td>
                    <td>{r.edgeText}</td>
                    <td>{r.bandMeters ? r.bandMeters.toFixed(2) : '—'}</td>
                    <td>{r.bandTotal ? r.bandTotal.toFixed(2) : '—'}</td>
                    <td>{grainLabel(r.grain)}</td>
                    <td className="hint">
                      {r.grooves && r.grooves.length > 0 && (
                        <span className="arc-tag">
                          شیار پشت: {r.grooves.map((g) => `${num(g.width)}×${num(g.depth)} در ${num(g.at)}mm از لبه`).join('، ')}
                        </span>
                      )}
                      {[...r.labels].slice(0, 3).join(' · ')}
                      {r.labels.length > 3 ? ' …' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>نوار لبه</h3>
          <div className="card form-grid no-print">
            {bandStats.map((g) => (
              <label key={g.key}>
                نوار {g.label}
                <select
                  value={edgeBandIds[g.key] || ''}
                  onChange={(e) => onEdgeBandChange && onEdgeBandChange(g.key, e.target.value)}
                >
                  <option value="">بدون نوار</option>
                  {edgeBands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} · {num(b.thickness)} mm · {b.pricePerMeter.toLocaleString('fa-IR')} تومان/متر
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {edgeBands.length === 0 && (
              <p className="hint">
                هنوز نواری در «موجودی انبار» ثبت نشده است. نوار را در بخش «نوار لبه» انبار اضافه کنید تا هزینه هم حساب شود.
              </p>
            )}
            <p className="hint">
              وجه نوار هر قطعه در «پروژه و قطعات» یا «ریز قطعات» سه‌بعدی روی مستطیل قطعه انتخاب می‌شود: بالا «جلو»،
              پایین «پشت» (لبه‌های طول) و چپ/راست «کنار چپ» و «کنار راست» (لبه‌های عرض). پیش‌فرض: درب و کشوی نما دور تا
              دور، بدنه و صفحه و پاخور و تاج لبه‌ی جلو، پشت بدون نوار.
            </p>
          </div>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>گروه</th>
                  <th>نوار</th>
                  <th>تعداد لبه</th>
                  <th>متراژ واقعی (m)</th>
                  <th>متراژ خرید (m)</th>
                  <th>قیمت هر متر</th>
                  <th>هزینه (تومان)</th>
                </tr>
              </thead>
              <tbody>
                {bandStats.map((r) => (
                  <tr key={r.key}>
                    <td>{r.label}</td>
                    <td>{r.band ? `${r.band.name} · ${num(r.band.thickness)} mm` : '—'}</td>
                    <td>{num(r.edges)}</td>
                    <td>{r.meters.toFixed(2)}</td>
                    <td>{r.purchaseMeters.toFixed(2)}</td>
                    <td>{r.band ? r.band.pricePerMeter.toLocaleString('fa-IR') : '—'}</td>
                    <td>{r.cost.toLocaleString('fa-IR')}</td>
                  </tr>
                ))}
                <tr>
                  <td>جمع</td>
                  <td>—</td>
                  <td>{num(bandTotal.edges)}</td>
                  <td>{bandTotal.meters.toFixed(2)}</td>
                  <td>{bandTotal.purchase.toFixed(2)}</td>
                  <td>—</td>
                  <td>{bandTotal.cost.toLocaleString('fa-IR')}</td>
                </tr>
              </tbody>
            </table>
            <p className="hint">
              متراژ خرید با {num(cutRules.bandWastePercent)}٪ ضایعات سر رول و برش حساب شده است؛ هزینه (مثل پیش‌فاکتور) روی
              متراژ واقعی است.
            </p>
          </div>

          {hardwareList.length > 0 && (
            <>
              <h3>یراق‌آلات این پروژه</h3>
              <div className="card table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>قلم</th>
                      <th>واحد</th>
                      <th>تعداد</th>
                      <th>قیمت واحد (تومان)</th>
                      <th>جمع (تومان)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hardwareList.map((h) => (
                      <tr key={h.id}>
                        <td>{h.name}</td>
                        <td>{h.unit}</td>
                        <td>{num(h.quantity)}</td>
                        <td>{h.unitPrice.toLocaleString('fa-IR')}</td>
                        <td>{h.total.toLocaleString('fa-IR')}</td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={4}>جمع یراق‌آلات</td>
                      <td>{hardwareList.reduce((s, h) => s + h.total, 0).toLocaleString('fa-IR')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}

          <h3>نقشه‌ی ورق‌ها</h3>
          {nest.materials.map((m) => (
            <div key={m.key}>
              <h4>
                {m.label} — {num(m.sheetCount)} ورق
              </h4>
              <p className="hint">
                {m.sheet
                  ? `${dimText(m.sheet.length, m.sheet.width)}${m.sheet.patterned ? ` · طرح‌دار با رگه‌ی ${grainLabel(m.sheet.grain)}` : ' · ساده'}`
                  : 'ابعاد قوانین برش'}{' '}
                · {num(m.partCount)} قطعه · مساحت قطعات {m.usedArea.toFixed(2)} از {m.sheetArea.toFixed(2)} متر مربع · ضایعات{' '}
                {m.wastePercent.toFixed(1)}٪{m.trim ? ` · فاصله‌ی ناحیه‌ی برش از هر لبه ${num(m.trim)} mm (حاشیه + برش تریم)` : ''}
              </p>
              {m.oversized.length > 0 && (
                <div className="card table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>قطعه‌ی چیده‌نشده</th>
                        <th>ابعاد (mm)</th>
                        <th>دلیل</th>
                      </tr>
                    </thead>
                    <tbody>
                      {m.oversized.map((o, i) => (
                        <tr key={`${o.label}-${i}`}>
                          <td>{o.label}</td>
                          <td>{dimText(o.length, o.width)}</td>
                          <td>{o.reason === 'grain' ? 'جهت رگه اجازه‌ی چرخش نمی‌دهد' : 'بزرگ‌تر از ورق است'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="sheet-grid">
                {m.sheets.map((sheet) => (
                  <div key={sheet.index} className="sheet-card">
                    <h4>
                      ورق {num(sheet.index)} · {num(sheet.placements.length)} قطعه · ضایعات {sheet.wastePercent.toFixed(1)}٪
                    </h4>
                    <SheetSvg
                      sheet={sheet}
                      size={m.sheet}
                      material={m.material}
                      activeCodes={activeCodes}
                      onPickPiece={pickCode}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
          <p className="hint">
            شماره‌ی هر قطعه روی ورق = شماره‌ی همان قطعه در جدول‌های بالا. خط‌چین آبی مسیر برش است (نوارهای افقی و برش‌های
            عمودی بین قطعه‌ها) و خط قهوه‌ای پرِ روی لبه‌ها همان لبه‌ای است که نوار می‌خورد. نوار مقیاس ۵۰۰ میلی‌متری زیر هر
            ورق، برای کنترل مقیاس چاپ است.
          </p>


          <h3>ترتیب برش (گیلوتین)</h3>
          <p className="hint">
            از بالا به پایین: اول نوار افقی به ارتفاع داده‌شده بریده می‌شود، بعد داخل نوار به عرض‌های نوشته‌شده از سمت چپ
            تقسیم می‌شود. فاصله از لبه‌ی بالا با حاشیه‌ی ضایعات و برش تریم حساب شده است.
          </p>
          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>نوع ورق</th>
                  <th>ورق</th>
                  <th>نوار</th>
                  <th>فاصله از لبه‌ی بالا (mm)</th>
                  <th>ارتفاع نوار (mm)</th>
                  <th>عرض قطعات از چپ (mm)</th>
                  <th>تعداد</th>
                </tr>
              </thead>
              <tbody>
                {nest.materials.flatMap((m) =>
                  m.sheets.flatMap((sheet) =>
                    sheet.cuts.map((cut) => (
                      <tr key={`${m.key}-${sheet.index}-${cut.no}`}>
                        <td>{m.label}</td>
                        <td>{num(sheet.index)}</td>
                        <td>{num(cut.no)}</td>
                        <td>{num(cut.fromEdge)}</td>
                        <td>{num(cut.height)}</td>
                        <td>{cut.widths.map((w) => num(w)).join(' + ')}</td>
                        <td>{num(cut.count)}</td>
                      </tr>
                    )),
                  ),
                )}
              </tbody>
            </table>
          </div>

          <h3>باقی‌مانده‌های قابل استفاده</h3>
          {nest.totals.leftoverCount === 0 ? (
            <p className="hint">
              باقی‌مانده‌ای بزرگ‌تر از {num(cutRules.offcutMin)} میلی‌متر نمانده است. برای دیدن نوارهای باریک‌تر، «حداقل
              ابعاد باقی‌مانده» را در «قوانین برش» کم کنید.
            </p>
          ) : (
            <div className="card table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>نوع ورق</th>
                    <th>ورق</th>
                    <th>محل</th>
                    <th>طول (mm)</th>
                    <th>عرض (mm)</th>
                  </tr>
                </thead>
                <tbody>
                  {nest.materials.flatMap((m) =>
                    m.sheets.flatMap((sheet) =>
                      sheet.leftovers.map((o, i) => (
                        <tr key={`${m.key}-${sheet.index}-left-${i}`}>
                          <td>{m.label}</td>
                          <td>{num(sheet.index)}</td>
                          <td>{o.where}</td>
                          <td>{num(o.length)}</td>
                          <td>{num(o.width)}</td>
                        </tr>
                      )),
                    ),
                  )}
                </tbody>
              </table>
              <p className="hint">این نوارها را دور نریزید؛ برای بدنه‌های کوچک، قید و طبقه‌های بعدی قابل استفاده‌اند.</p>
            </div>
          )}


          <details className="card" open={showDetails} onToggle={(e) => setShowDetails(e.currentTarget.open)}>
            <summary>جزئیات قرارگیری هر قطعه روی ورق ({num(nest.totals.partCount)} ردیف)</summary>
            <p className="hint">
              مختصات X و Y از گوشه‌ی بالا-چپ ورق است (همان مختصات نقشه، شامل حاشیه‌ی ضایعات). چرخش ۹۰ درجه یعنی قطعه
              چرخیده روی ورق نشسته است.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>کد</th>
                    <th>ورق</th>
                    <th>قطعه</th>
                    <th>ماژول</th>
                    <th>ابعاد (mm)</th>
                    <th>X (mm)</th>
                    <th>Y (mm)</th>
                    <th>چرخش</th>
                    <th>وجه نوار</th>
                    <th>نوار (m)</th>
                  </tr>
                </thead>
                <tbody>
                  {nest.materials.flatMap((m) =>
                    m.sheets.flatMap((s) =>
                      s.placements.map((p, i) => (
                        <tr
                          key={`${m.key}-${s.index}-${i}`}
                          className={`cutlist-click${activeCodes.has(p.code) ? ' cutlist-active' : ''}`}
                          onClick={() => pickCode(p.code || '')}
                        >
                          <td>{p.code || '—'}</td>
                          <td>
                            {num(s.index)} · {m.label}
                          </td>
                          <td>{p.label}</td>
                          <td>{p.moduleName || '—'}</td>
                          <td>{p.dims}</td>
                          <td>{Math.round(p.x)}</td>
                          <td>{Math.round(p.y)}</td>
                          <td>{p.rot ? `${p.rot}°` : '—'}</td>
                          <td>{edgeLabel(p.edges)}</td>
                          <td>{p.bandMeters ? p.bandMeters.toFixed(2) : '—'}</td>
                        </tr>
                      )),
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}

