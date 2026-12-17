// کنترل سریع پروژه و قطعات: پرچم‌هایی که آنالیست/مسئول تولید قبل از برش نگاه می‌کند.
// مشترک بین «پروژه و قطعات» و «لیست برش کارگاه»؛ فقط می‌خواند و هیچ‌چیز را تغییر نمی‌دهد.
import { canonicalEdges, grooveKey, bandMeters } from './nesting.js'
import { sumAreaByMaterial, MATERIAL_LABELS } from './parts.js'
import { isBuiltModule } from './layout.js'

// پرچم‌های کنترل: id، برچسب، توضیح، شدت (error = جلوی برش را می‌گیرد، warn = باید دیده شود، info = اطلاع)
export const REVIEW_FLAGS = [
  {
    id: 'oversized',
    label: 'جا نشد روی ورق',
    severity: 'error',
    hint: 'این قطعه‌ها در چیدمان هیچ ورقی جا نشدند؛ ابعاد ورق را بزرگ‌تر کنید، قطعه را نصف کنید یا رگه‌ی قطعه را عوض کنید.',
  },
  {
    id: 'module-missing-parts',
    label: 'ماژول بدون قطعه',
    severity: 'warn',
    hint: 'این ماژول‌ها در چیدمان هستند ولی هیچ ردیفی در لیست قطعات ندارند؛ یا ردیف‌ها دستی حذف شده‌اند یا لیست از چیدمان بازتولید نشده است.',
  },
  {
    id: 'orphan-part',
    label: 'قطعه‌ی ماژول حذف‌شده',
    severity: 'warn',
    hint: 'ماژول این ردیف دیگر در چیدمان نیست ولی ردیفش در لیست مانده است؛ یا حذفش کنید یا لیست را از چیدمان بازتولید کنید.',
  },
  {
    id: 'no-grain',
    label: 'بدون رگه',
    severity: 'warn',
    hint: 'ورق این قطعه طرح‌دار (رگه‌دار) است ولی رگه‌ی قطعه روی «آزاد» مانده؛ اگر رگه‌اش باید هم‌جهت ورق باشد، طولی یا عرضی کنید.',
  },
  {
    id: 'edited',
    label: 'ویرایش دستی',
    severity: 'info',
    hint: 'رگه، وجه نوار، جنس یا ورق این ردیف با خروجی چیدمان فرق دارد؛ با «بازگشت به چیدمان» به مقدار تولیدشده برمی‌گردد.',
  },
  {
    id: 'manual',
    label: 'افزوده‌ی دستی',
    severity: 'info',
    hint: 'این ردیف از چیدمان نیامده و دستی اضافه (یا کپی) شده است؛ ابعادش را با نقشه تطبیق دهید.',
  },
  {
    id: 'duplicate',
    label: 'ردیف تکراری',
    severity: 'info',
    hint: 'چند ردیف کاملاً یکسان (همان ماژول، همان نام قطعه و همان ابعاد و مشخصات)؛ احتمالاً یک قطعه دوبار شمرده می‌شود.',
  },
  {
    id: 'no-edge',
    label: 'بدون نوار لبه',
    severity: 'info',
    hint: 'قطعه‌ی نما یا صفحه‌ی کابینتی بدون هیچ نوار لبه مانده است (پیش‌فرضشان «دور تا دور» است)؛ اگر باید نوار بخورد، وجه‌هایش را در «پروژه و قطعات» روشن کنید.',
  },
]

export const FLAG_OF = Object.fromEntries(REVIEW_FLAGS.map((f) => [f.id, f]))

// برچسب فارسی فیلدهای تغییرکرده‌ی یک ردیف ویرایش‌شده
export const CHANGE_LABELS = {
  grain: 'رگه',
  edges: 'نوار',
  material: 'جنس',
  sheet: 'ورق',
  quantity: 'تعداد',
}

const sameSize = (a, b) =>
  Math.round(Number(a.length) || 0) === Math.round(Number(b.length) || 0) &&
  Math.round(Number(a.width) || 0) === Math.round(Number(b.width) || 0)

// وضعیت هر ردیف لیست قطعات نسبت به خروجی تازه‌ی چیدمان:
// - generated: دست‌نخورده، عیناً همان چیزی که چیدمان می‌دهد
// - edited: رگه/نوار/جنس/ورق/تعدادش با چیدمان فرق دارد (خروجی تازه در fresh نگه داشته می‌شود)
// - manual: از چیدمان نیامده (ردیف دستی یا کپی)
// تطبیق مثل mergeParts است: ماژول + نام قطعه، و ردیف هم‌ابعاد اولویت دارد.
export function partStates(parts, freshParts) {
  const keyOf = (p) => `${p.sourceId || ''}|${p.partName}`
  const queue = new Map()
  ;(freshParts || []).forEach((p) => {
    const k = keyOf(p)
    if (!queue.has(k)) queue.set(k, [])
    queue.get(k).push(p)
  })
  const takeOld = (list, row) => {
    if (!list || !list.length) return null
    const index = list.findIndex((fresh) => sameSize(fresh, row))
    if (index >= 0) return list.splice(index, 1)[0]
    return list.shift()
  }
  const states = new Map()
  ;(parts || []).forEach((p) => {
    const fresh = takeOld(queue.get(keyOf(p)), p)
    if (!fresh) {
      states.set(p.id, { state: 'manual', changes: [], fresh: null })
      return
    }
    const changes = []
    if ((p.grain || 'none') !== (fresh.grain || 'none')) changes.push('grain')
    if ((p.material || '') !== (fresh.material || '')) changes.push('material')
    if (canonicalEdges(p.edges, p.material) !== canonicalEdges(fresh.edges, fresh.material)) changes.push('edges')
    if ((p.sheetId || null) !== (fresh.sheetId || null)) changes.push('sheet')
    if (Math.max(1, Math.round(Number(p.quantity) || 1)) !== Math.max(1, Math.round(Number(fresh.quantity) || 1))) {
      changes.push('quantity')
    }
    states.set(p.id, changes.length ? { state: 'edited', changes, fresh } : { state: 'generated', changes: [], fresh })
  })
  return states
}

// ردیف تولیدشده‌ی چیدمان با همان شناسه‌ی ردیف فعلی (برای دکمه‌ی «بازگشت به چیدمان»)
export function revertPart(part, fresh) {
  if (!part || !fresh) return part
  return { ...fresh, id: part.id }
}

// پرچم‌های کنترل یک پروژه برای کارت «کنترل سریع»؛ همه‌ی ورودی‌ها اختیاری‌اند و هر چه
// داده شود پرچم‌های بیشتری ساخته می‌شود (چیدمان برای «ماژول بدون قطعه»، ورق‌ها برای «بدون رگه»،
// و چیدمان ورق‌ها/nest برای «جا نشد روی ورق»).
// خروجی: { flags: [{ ...REVIEW_FLAGS, count, partIds, names }], partFlags: Map<partId, flagId[]>, states, totals, oversized }
export function reviewParts(parts = [], options = {}) {
  const { freshParts = null, layout = null, sheetMap = null, nest = null } = options
  const list = Array.isArray(parts) ? parts : []
  const states = freshParts ? partStates(list, freshParts) : null

  const flags = new Map(REVIEW_FLAGS.map((f) => [f.id, { ...f, count: 0, partIds: [], names: [] }]))
  const partFlags = new Map()
  const mark = (part, id) => {
    const flag = flags.get(id)
    if (!flag) return
    flag.count += 1
    flag.partIds.push(part.id)
    const own = partFlags.get(part.id) || []
    own.push(id)
    partFlags.set(part.id, own)
  }

  // قطعه‌هایی که روی هیچ ورقی جا نشدند (از چیدمان ورق‌ها در لیست برش)
  const oversized = nest
    ? (nest.materials || []).flatMap((m) =>
        (m.oversized || []).map((o) => ({
          material: m.material,
          materialLabel: MATERIAL_LABELS[m.material] || m.material,
          label: o.label,
          moduleName: o.moduleName || '',
          length: o.length,
          width: o.width,
          reason: o.reason === 'grain' ? 'رگه روی ورق طرح‌دار جا نمی‌شود' : 'ابعاد بزرگ‌تر از ورق است',
        })),
      )
    : []
  if (oversized.length) flags.get('oversized').count = oversized.length

  // ردیف‌های همسان: کاملاً یکسان (همان ماژول، همان قطعه و همان مشخصات ردیف تجمیعی) —
  // دو ردیف جدا که یک قطعه را دوبار می‌شمرند؛ بغل چپ و راست یک کابینت چون نام قطعه‌شان جداست پرچم نمی‌خورند.
  const sigOf = (p) =>
    `${p.material}|${Number(p.length)}|${Number(p.width)}|${p.grain || 'none'}|${canonicalEdges(p.edges, p.material)}|${p.sheetId || ''}|${grooveKey(p.grooves)}|${p.moduleName || ''}|${p.partName || ''}`
  const buckets = new Map()
  list.forEach((p) => {
    const k = sigOf(p)
    if (!buckets.has(k)) buckets.set(k, [])
    buckets.get(k).push(p)
  })

  // ماژول‌های ساخته‌شده‌ی چیدمان که هیچ ردیفی در لیست قطعات ندارند
  const layoutIds = new Set(layout ? (layout.placements || []).map((p) => p.id) : [])
  ;(layout ? layout.placements || [] : []).forEach((m) => {
    if (!isBuiltModule(m.moduleId)) return
    if (list.some((p) => p.sourceId === m.id)) return
    const flag = flags.get('module-missing-parts')
    flag.count += 1
    if (m.name) flag.names.push(m.name)
  })

  list.forEach((p) => {
    const state = states && states.get(p.id)
    if (state && state.state === 'edited') mark(p, 'edited')
    if (state && state.state === 'manual') mark(p, 'manual')
    if ((buckets.get(sigOf(p)) || []).length > 1) mark(p, 'duplicate')
    // ورق پشت رگه‌بندی نمی‌شود؛ فقط قطعه‌های بدنه/نما/صفحه/پاخور/تاج بررسی می‌شوند
    if (p.material !== 'back' && (p.grain || 'none') === 'none' && sheetMap) {
      const sheet =
        (p.sheetId && sheetMap.bySheet && sheetMap.bySheet[p.sheetId]) ||
        (sheetMap.byMaterial && sheetMap.byMaterial[p.material])
      if (sheet && sheet.patterned) mark(p, 'no-grain')
    }
    // فقط نمای بی‌نوار مشکوک است؛ قید و قطعه‌های بدنه ممکن است عمداً نوار نداشته باشند
    if ((p.material === 'facade' || p.material === 'top') && canonicalEdges(p.edges, p.material).length === 0) {
      mark(p, 'no-edge')
    }
    if (layout && p.sourceId && !layoutIds.has(p.sourceId)) mark(p, 'orphan-part')
  })

  const areaByMaterial = sumAreaByMaterial(list)
  const round2 = (x) => Math.round(x * 100) / 100
  const totals = {
    rows: list.length,
    pieces: list.reduce((s, p) => s + Math.max(1, Math.round(Number(p.quantity) || 1)), 0),
    area: round2(Object.values(areaByMaterial).reduce((s, v) => s + (Number(v) || 0), 0)),
    areaByMaterial,
    band: round2(
      list.reduce(
        (s, p) => s + bandMeters(p.edges, p.length, p.width, p.material) * Math.max(1, Math.round(Number(p.quantity) || 1)),
        0,
      ),
    ),
  }

  return {
    flags: [...flags.values()].filter((f) => f.count > 0),
    partFlags,
    states,
    totals,
    oversized,
  }
}

// ردیف‌های نیازمند بررسی با علت هر کدام (برای جدول «موارد کنترل» و خروجی CSV)
export function flaggedRows(review, parts = []) {
  const byId = new Map((parts || []).map((p) => [p.id, p]))
  const out = []
  ;((review && review.flags) || []).forEach((flag) => {
    if (flag.id === 'oversized' || flag.id === 'module-missing-parts') return
    ;(flag.partIds || []).forEach((id) => {
      const p = byId.get(id)
      if (p) out.push({ flagId: flag.id, flagLabel: flag.label, part: p })
    })
  })
  return out
}
