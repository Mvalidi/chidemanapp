import { wallLabel, isBuiltModule, hasBottomPanel, hasBackSheet, hasFridgeFrame, boxPanels, countertopRuns, plinthSheetRuns, plinthProfileRuns, crownBands, wallCutRects, columnNotches, leftEdge, allFillers, actualBottom, TOWER_BOX_IDS, EXTRA_PANEL_IDS } from './layout.js'
import { createId } from './storage.js'
import { isCabinetModule, isBaseCabinet, isDrainer, cabinetPartRows, cabinetPieces, handleFit } from './cabinet.js'
import { frontLength, cornerPiece, curveInfo } from './curve.js'
import { fridgeFramePieces, fridgeFrameCleats } from './fridgeFrame.js'
import { DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, backGrooveOf } from './storage.js'
import { profileShapeOf, profileOutline } from './profiles.js'
import { doorDecorRows } from './classicDoor.js'

// ضخامت پیش‌فرض ورق بدنه (mm) وقتی ورق بدنه انتخاب نشده باشد
export const DEFAULT_BODY_THICKNESS = 18

function uOutline(length, width, notches = []) {
  const notch = notches[0]
  if (!notch) return null
  const a = Math.max(0, Math.min(length, notch.from))
  const b = Math.max(a, Math.min(length, notch.to))
  const d = Math.max(0, Math.min(width, notch.depthTo))
  if (!(b > a) || !(d > 0) || !(d < width)) return null
  return [[0, 0], [a, 0], [a, d], [b, d], [b, 0], [length, 0], [length, width], [0, width]]
}

function localNotches(layout, wall, base, u0, u1, w0, w1, v0, v1) {
  return columnNotches(layout, wall, base + u0, base + u1, w0, w1, v0, v1).map((notch) => ({
    ...notch,
    from: notch.from - (base + u0),
    to: notch.to - (base + u0),
    depthFrom: notch.depthFrom - w0,
    depthTo: notch.depthTo - w0,
  }))
}

// نام انواع ورق؛ در لیست قطعات، لیست برش و پیش‌فاکتور یکسان است
export const MATERIAL_LABELS = {
  body: 'بدنه',
  facade: 'نما',
  back: 'پشت',
  top: 'صفحه‌ی کابینتی',
  plinth: 'ورق پاخور',
  crown: 'ورق تاج',
  // پروفیل تزئینی خطی (تاج/پاخور کلاسیک): متری فروخته می‌شود، ورق نیست و در چیدمان ورق نمی‌آید
  profile: 'پروفیل تزئینی',
}

// ---------- قطعه‌های تازه‌ی هندسه‌ی دستی (اسکچ‌آپ) ----------
// هندسه‌ی دستی هر یونیت همه‌ی قطعه‌هایش را دارد. قطعه‌های اصلی همان ردیف‌های پارامتریک بالا هستند و
// نباید دوباره در لیست برش بیایند؛ ولی اگر کاربر در اسکچ‌آپ قطعه‌ی تازه‌ای به یونیت اضافه کند (که
// هم‌نام یا هم‌ابعاد هیچ ردیف پارامتریکی نیست) باید مثل بقیه‌ی قطعه‌ها در لیست برش، ریز قطعات
// یونیت، برچسب‌ها و پیش‌فاکتور ردیف داشته باشد.
const PIECE_TIE_NAMES = new Set([
  'قید جلو',
  'قید عقب بالا',
  'قید عقب پایین',
  'قید میانی جلو',
  'قید میانی عقب',
  'قید بالا جلو',
  'قید بالا عقب',
])

// نام قطعه‌ی خروجی اسکچ‌آپ و نام ردیف پارامتریک یکی نیستند (مثلاً «بغل چپ» و «بغل سمت چپ»)؛
// شماره‌ی انتهایی هم که برای یکتا کردن نام‌های تکراری اضافه می‌شود در مقایسه نادیده گرفته می‌شود.
function customPieceNameKey(name) {
  let s = String(name || '').trim()
  if (!s) return ''
  s = s.replace(/\s+[۰-۹0-9]+$/, '')
  if (s === 'بغل چپ') return 'بغل سمت چپ'
  if (s === 'بغل راست') return 'بغل سمت راست'
  // در سه‌بعدی جلوی ماژول‌های غیرکابینتی «نما» است و در لیست برش «درب»
  if (s === 'نما') return 'درب'
  if (PIECE_TIE_NAMES.has(s) || s.startsWith('قید')) return 'قید'
  // قاب یخچال در سه‌بعدی سه قطعه است (چپ/بالا/راست) ولی در لیست برش هر ضلع با مهار داخلی‌اش
  // جدا می‌آید؛ برای جور شدن نام‌ها هر دو را یک خانواده می‌گیریم.
  if (s.startsWith('قاب یخچال')) return 'قاب یخچال'
  // کنج گرد: در سه‌بعدی یک قطعه‌ی «گوشه‌ی گرد» است و در لیست برش «کنج گرد صاف/کمان»
  if (s === 'گوشه‌ی گرد' || s.startsWith('کنج گرد')) return 'کنج گرد'
  return s
}

// ابعاد ورق از جعبه‌ی محیطی قطعه (مختصات محلی u,v,w به میلی‌متر): دو ضلع بزرگ طول و عرض و
// ضلع کوچک ضخامت است.
function pieceBoardBox(piece) {
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  ;(Array.isArray(piece && piece.meshes) ? piece.meshes : []).forEach((m) => {
    const v = Array.isArray(m && m.vertices) ? m.vertices : []
    for (let i = 0; i + 2 < v.length; i += 3) {
      for (let a = 0; a < 3; a++) {
        const val = Number(v[i + a])
        if (!Number.isFinite(val)) continue
        if (val < min[a]) min[a] = val
        if (val > max[a]) max[a] = val
      }
    }
  })
  if (!Number.isFinite(min[0]) || !Number.isFinite(min[1]) || !Number.isFinite(min[2])) return null
  const ext = [max[0] - min[0], max[1] - min[1], max[2] - min[2]].sort((a, b) => b - a)
  if (ext[0] < 2 || ext[1] < 2) return null
  return { length: Math.round(ext[0]), width: Math.round(ext[1]), thickness: Math.round(ext[2]) }
}

// قطعات هر ماژول ساخته‌شده از روی چیدمان. قاعده‌ها همان قاعده‌ی نمای سه‌بعدی است:
// - دو بغل کامل‌ارتفاع؛ کف و سقف «بین» بغل‌ها (کابینت زمینی سقف ندارد، باکس یخچال کف ندارد)
// - پشت «بین» کف و سقف و داخل بدنه
// - کابینت‌ها: قطعات داخلی و درب/کشو طبقات از cabinet.js
// - کابینت زمینی: دو قید بالای بدنه (لبه‌ی جلو و لبه‌ی انتهایی) برای اتصال بدنه‌های مجاور
// - بقیه‌ی ماژول‌ها با جلو: یک درب روی کل جلو
// - «باکس یخچال با قاب»: همان قطعات باکس یخچال + سه قطعه‌ی «قاب یخچال» (چپ، بالا، راست) با فارسی‌بر ۴۵°
export function generateParts(layout, t, countertop, plinthSheet, crownSheet, gaps = DEFAULT_GAPS, ties = DEFAULT_TIES, backGroove = DEFAULT_BACK_GROOVE, handleProfile = DEFAULT_HANDLE_PROFILE, frameProfile = DEFAULT_FRAME_PROFILE, crownProfile = null, plinthProfile = null, doorDecor = null) {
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

    // «بدنه اضافه»: یک تکه ورق ایستاده ۱۶mm هم‌جهت بغل یونیت؛ طول = ارتفاع، عرض = عمق،
    // ضخامت ثابت ۱۶ (مثل بغل یونیت، بدون بغل/کف/سقف/پشت/درب/قید).
    if (EXTRA_PANEL_IDS.includes(pm.moduleId)) {
      row('بدنه اضافه', height, depth, 1, 'body')
      return
    }

    // هر پنل اصلی با هندسه‌ی دیوارهای جلوآمده به قطعات قابل‌ساخت تقسیم می‌شود.
    const baseLeft = leftEdge(pm, layout.walls[pm.wall])
    const notchInfo = (u0, u1, w0, w1, v0 = actualBottom(pm, layout), v1 = v0 + height) => {
      const notches = localNotches(layout, pm.wall, baseLeft, u0, u1, w0, w1, v0, v1)
      return notches.length ? { notches } : {}
    }
    // شیار ورق پشت: روی بغل چپ، بغل راست و کف (سقف شیار ندارد).
    // پنل باید جای کافی داشته باشد: شیار + ورق پشت باید داخل عمق بماند و عمق شیار کمتر از ضخامت پنل باشد.
    const groove = backGrooveOf(backGroove)
    // ماژول‌هایی که ورق پشت ندارند (باکس یخچال، باکس‌های فر/ظرفشویی/لباسشویی) شیار هم نمی‌خورند
    const grooveOn = groove.enabled && hasBackSheet(pm.moduleId, pm) && panels.sides !== false && groove.inset + groove.width < depth - 1 && groove.depth < t - 1
    // `at` = فاصله‌ی شیار از لبه‌ی عقبِ همین تکه (بعد از کم‌کردن برش دیوار)
    const grooveOf = (at) => (grooveOn && at >= 0 ? { grooves: [{ at: Math.round(at), width: groove.width, depth: groove.depth }] } : {})
    const panelRows = (partName, u0, u1, w0, w1, material = 'body', extra = {}) => {
      const bottom = actualBottom(pm, layout)
      const panelBottom = partName === 'سقف' ? bottom + height - t : bottom
      const panelTop = partName === 'کف' || partName === 'سقف' ? panelBottom + t : bottom + height
      const cuts = wallCutRects(layout, pm.wall, baseLeft + u0, baseLeft + u1, w0, w1, { v0: panelBottom, v1: panelTop, ignoreColumns: true })
      const ranges = cuts.length ? cuts : [{ u0: baseLeft + u0, u1: baseLeft + u1, w0, w1 }]
      ranges.forEach((cut) => {
        const info = notchInfo(u0, u1, w0, w1, panelBottom, panelTop)
        const outline = ['کف', 'سقف'].includes(partName) ? uOutline(cut.u1 - cut.u0, cut.w1 - cut.w0, info.notches) : null
        row(partName, cut.u1 - cut.u0, cut.w1 - cut.w0, 1, material, false, { ...extra, ...info, ...(outline ? { outline } : {}) })
      })
    }
    // بغل‌ها در صفحه‌ی برش، ارتفاع × عمق هستند؛ برش مانع فقط عمق/بازه‌ی محل را کم می‌کند.
    // شیار ورق پشت روی بغل‌ها هم هست: ۲۰mm از لبه‌ی عقب، به عمق ۸mm در ضخامت بغل.
    // from = فاصله‌ی لبه‌ی جلوی نوار از دیوار (برای نوار جلوی بغل باکس‌های بین دو ماژول)
    // v0/len = کف و طول قطعه روی دیوار (ماژول باکس فر بغل‌ها روی کف می‌نشینند: از v0 = کف + ضخامت کف)
    const depthPanelRows = (partName, u0, u1, depth, material = 'body', extra = {}, from = 0, v0 = actualBottom(pm, layout), len = height) => {
      const cuts = wallCutRects(layout, pm.wall, baseLeft + u0, baseLeft + u1, from, from + depth, { v0, v1: v0 + len, ignoreColumns: true })
      const ranges = cuts.length ? cuts : [{ u0: baseLeft + u0, u1: baseLeft + u1, w0: from, w1: from + depth }]
      ranges.forEach((cut) => row(partName, len, cut.w1 - cut.w0, 1, material, false, { ...extra, ...grooveOf(groove.inset - cut.w0), ...notchInfo(u0, u1, from, from + depth) }))
    }
    const backPanelRows = (partName, u0, u1, panelHeight, panelDepth, material = 'back', extra = {}) => {
      const cuts = wallCutRects(layout, pm.wall, baseLeft + u0, baseLeft + u1, 0, panelDepth, { v0: actualBottom(pm, layout), v1: actualBottom(pm, layout) + panelHeight, ignoreColumns: true })
      const ranges = cuts.length ? cuts : [{ u0: baseLeft + u0, u1: baseLeft + u1, w0: 0, w1: panelDepth }]
      ranges.forEach((cut) => row(partName, cut.u1 - cut.u0, panelHeight, 1, material, false, { ...extra, ...notchInfo(u0, u1, 0, panelDepth) }))
    }

    // دو بغل جدا نوشته می‌شوند (یکی چپ، یکی راست) تا در جدول ریز قطعات هر قطعه ردیف خودش را داشته باشد.
    // باکس ظرفشویی/لباسشویی بین دو ماژول: به‌جای بغل کامل، نوار جلوی بغل با عمق ۸۰ و ضخامت ۱۶
    // ماژول باکس فر: کف تمام‌عرض است و بغل‌ها روی کف می‌نشینند (طول قطعه = ارتفاع ماژول − ضخامت کف)
    const tower = TOWER_BOX_IDS.includes(pm.moduleId)
    const sideThk = Number(panels.sideThickness) || t
    const sideDepth = Math.min(depth, Number(panels.sideDepth) || depth)
    const sideBottom = actualBottom(pm, layout) + (tower ? t : 0)
    const sideLen = Math.max(1, height - (tower ? t : 0))
    if (panels.sides) {
      depthPanelRows('بغل سمت چپ', 0, sideThk, sideDepth, 'body', {}, depth - sideDepth, sideBottom, sideLen)
      depthPanelRows('بغل سمت راست', width - sideThk, width, sideDepth, 'body', {}, depth - sideDepth, sideBottom, sideLen)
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
    const cab = isCabinetModule(pm.moduleId) ? cabinetPieces(pm, t, gaps, handleProfile) : null
    // دستگیره‌ی مخفی کابینت زمینی: نوار L داخل بالاترین ۵۰ میلی‌متر بدنه می‌نشیند، پس سقف به اندازه‌ی
    // ضخامت نوار و بیرون‌زدگی‌اش عقب می‌رود (وگرنه پروفیل با سقف و قید جلو تداخل می‌کند).
    const handle = handleFit(pm, handleProfile)
    const topDepth = handle.baseRecess ? Math.max(1, depth - handle.projection - handle.thickness) : depth
    const hasBottom = cab ? cab.bottomInset > 0 : hasBottomPanel(pm.moduleId)
    // طول کف و سقف روی لبه‌ی جلو: برای ماژول خمیده طول کمان جلو، برای بقیه عرض داخلی یونیت
    // (بدون بغل، کف و سقف تمام‌عرض می‌شوند). ماژول باکس فر: کف تمام‌عرض و بغل‌ها روی آن.
    if (hasBottom) {
      if (tower) panelRows('کف', 0, width, 0, depth, 'body', {})
      else panelRows('کف', t, width - t, 0, depth, 'body', grooveOn ? grooveOf(groove.inset) : {})
    }
    if (topInset) panelRows('سقف', t, width - t, 0, topDepth)
    // ورق پشت داخل شیار بغل‌ها و کف می‌نشیند، پس به اندازه‌ی عمق شیار بزرگ‌تر بریده می‌شود
    const backSidePad = grooveOn && panels.sides ? groove.depth : 0
    const backBottomPad = grooveOn && hasBottom ? groove.depth : 0
    if (pm.hasBack) backPanelRows('پشت', t - backSidePad, width - t + backSidePad, height - t - topInset * t + backBottomPad, t)

    // قاب نمای «باکس یخچال با قاب»: فریم سه‌طرفه‌ی MDF جلوی باکس (چپ + بالا + راست) با فارسی‌بر ۴۵°.
    // طول و عرض و محل فارسی‌بر از ابعاد همین باکس و پروفیل قاب حساب می‌شود؛ ورق نما و بدون نوار لبه.
    if (hasFridgeFrame(pm.moduleId)) {
      fridgeFramePieces(width, height, frameProfile).forEach((fr) => {
        row(fr.partName, fr.length, fr.width, fr.quantity, 'facade', false, { edges: 0, miter: fr.miter, miterAt: fr.miterAt })
      })
      // تکه‌های مهار داخلی قاب: سه نوار روی وجه داخلی بغل‌ها و سقف با ۱۰۰ اورلب + ۵۰ بیرون از لبه‌ی
      // جلوی باکس؛ گوشه‌های بالا فارسی‌بر ۴۵° مثل خود قاب
      fridgeFrameCleats(width, height, depth, frameProfile, t).pieces.forEach((fr) => {
        row(fr.partName, fr.length, fr.width, fr.quantity, 'facade', false, { edges: 0, miter: fr.miter, miterAt: fr.miterAt })
      })
    }

    // قید: نوار بین دو بغل، طول = عرض داخلی یونیت، برای جبران پشت ۳ میلی:
    // - کابینت زمینی: ۳ عدد؛ یکی در لبه‌ی جلوی بالا و دو تا در لبه‌ی پشتی (بالا و پایین)
    // - آب‌چکان (طبقه‌ی کابینت هوایی که کفش حذف می‌شود): ۱ عدد در سقف همان طبقه، چسبیده به لبه‌ی جلویی،
    //   تا لولا و کپسولی روی قید نصب شوند
    // ماژول خمیده فعلاً قید نمی‌گیرد (هندسه‌ی نوار در آن با بدنه یکی نیست)؛ کنج گرد مثل یونیت ساده است.
    if (ties && ties.enabled !== false && !curveInfo(pm).on) {
      const tieWidth = Math.min(Math.max(1, Number(ties.width) || DEFAULT_TIES.width), depth)
      const tieLen = Math.max(1, width - 2 * t)
      // نوار قید نوار لبه نمی‌خورد: edges = 0 (جلو و عقب‌ها در یک ردیف با تعداد ۳ می‌آیند)
      if (isBaseCabinet(pm)) row('قید', tieLen, tieWidth, 3, 'body', false, { edges: 0 })
      // ماژول باکس فر روی کابینت زمینی: دو قید بالا (جلو و عقب)؛ ماژول دوطبقه دو قید میانی هم دارد
      // که کف طبقه‌ی بالا (زیر ماکروویو) است
      if (pm.moduleId === 'oven-microwave-box') {
        row('قید میانی (کف طبقه‌ی بالا)', tieLen, tieWidth, 2, 'body', false, { edges: 0 })
        row('قید بالا (جلو و عقب)', tieLen, tieWidth, 2, 'body', false, { edges: 0 })
      } else if (pm.moduleId === 'oven-tower-box') {
        row('قید بالا (جلو و عقب)', tieLen, tieWidth, 2, 'body', false, { edges: 0 })
      }
      const drainers = (cab ? cab.floors : []).filter(isDrainer).length
      if (drainers > 0) row('قید آب‌چکان', tieLen, tieWidth, drainers, 'body', false, { edges: 0 })
    }

    if (isCabinetModule(pm.moduleId)) {
      cabinetPartRows(
        pm,
        t,
        gaps,
        (pc) => wallCutRects(layout, pm.wall, baseLeft + pc.u[0], baseLeft + pc.u[1], pc.w[0], pc.w[1], { ignoreColumns: true }),
        (pc) => localNotches(layout, pm.wall, baseLeft, pc.u[0], pc.u[1], pc.w[0], pc.w[1], pc.v[0], pc.v[1]),
        handleProfile,
        doorDecor,
      ).forEach((r) => {
        const { partName, length, width, quantity, material, ...extra } = r
        row(partName, length, width, quantity, material, false, { ...extra, outline: uOutline(length, width, r.notches) })
      })
      // پروفیل دستگیره‌ی مخفی کابینت زمینی: دو نوار MDF (عمودی ۵۰ و برگشت افقی ۲۰) بین دو بغل،
      // همان قطعاتی که در سه‌بعدی به شکل یک منشور L دیده می‌شوند. ورق بدنه، نوار لبه نمی‌خورد.
      if (handle.baseRecess && height > handle.baseHeight + 2 * t && depth > handle.projection + handle.thickness + 40) {
        const stripLen = Math.max(1, Math.round(frontLength(pm, t, width - t)))
        row('دستگیره مخفی L (نوار عمودی)', stripLen, handle.baseHeight, 1, 'body', false, { edges: 0 })
        row('دستگیره مخفی L (برگشت افقی)', stripLen, handle.projection, 1, 'body', false, { edges: 0 })
      }
    } else if (pm.hasFront) {
      const doorSpan = Math.max(1, frontLength(pm, 0, width))
      // دکور درب سبک کلاسیک (قاب داخلی/خارجی، عمق داخلی، پنل برجسته) — بدون دکور: همان ردیف درب صاف
      doorDecorRows('درب', doorSpan, height, doorDecor).forEach((r) => {
        const { partName, length, width: w, quantity, ...extra } = r
        row(partName, length, w, quantity, 'facade', false, extra)
      })
    }
  })

  // قطعه‌های تازه‌ی هندسه‌ی دستی: هر قطعه‌ی خروجی اسکچ‌آپ که با ردیف‌های پارامتریک همین یونیت
  // (اول با نام و alias، بعد با ابعاد ورق) جور نشود، قطعه‌ی جدیدی است که کاربر در اسکچ‌آپ
  // اضافه کرده و ردیف برش خودش را می‌گیرد.
  layout.placements.forEach((pm) => {
    const pieces = pm && pm.customGeometry && Array.isArray(pm.customGeometry.pieces) ? pm.customGeometry.pieces : null
    if (!pieces || !pieces.length) return
    const slots = []
    parts.forEach((r) => {
      if (r.sourceId !== pm.id) return
      const qty = Math.max(1, Math.round(Number(r.quantity) || 1))
      for (let i = 0; i < qty; i++) {
        slots.push({
          key: customPieceNameKey(r.partName),
          length: Number(r.length) || 0,
          width: Number(r.width) || 0,
          used: false,
        })
      }
    })
    // یونیتی که هیچ ردیف پارامتریکی ندارد (لوازم خانگی مثل هود، فر، سینک) قطعه‌ی برشی ندارد
    if (!slots.length) return
    const near = (a, b) => Math.abs(a - b) <= 2
    pieces.forEach((pc) => {
      const name = String((pc && pc.name) || '').trim() || 'قطعه‌ی اضافه'
      // بدنه/نمای لوازم خانگی داخل باکس‌ها (پیشوند «نام لوازم · ») قطعه‌ی ورق/برش نیست
      if (name.includes(' · ')) return
      // پنل کنج کور عمداً در لیست برش نمی‌آید (فقط در سه‌بعدی و هاشور دوبعدی دیده می‌شود)
      if (name === 'پنل کنج کور') return
      const key = customPieceNameKey(name)
      let slot = slots.find((s) => !s.used && s.key === key)
      const box = pieceBoardBox(pc)
      if (!slot && box) {
        const big = Math.max(box.length, box.width)
        const small = Math.min(box.length, box.width)
        slot = slots.find(
          (s) => !s.used && near(Math.max(s.length, s.width), big) && near(Math.min(s.length, s.width), small),
        )
      }
      if (slot) {
        slot.used = true
        return
      }
      if (!box) return
      const material = /درب|جلوی کشو|نما|کنج کور/.test(name) ? 'facade' : /پشت/.test(name) ? 'back' : 'body'
      const sheetId = { body: pm.bodySheetId, facade: pm.facadeSheetId, back: pm.backSheetId }[material] || null
      parts.push({
        id: createId(),
        moduleName: pm.name,
        sourceId: pm.id,
        partName: name,
        length: box.length,
        width: box.width,
        quantity: 1,
        material,
        sheetId,
        grain: 'none',
      })
    })
  })

  // تاج: بالای کابینت‌های هوایی هر دیوار — پروفیل تزئینی متری (سبک کلاسیک) یا ورق تاج ساده (طول × ارتفاع تاج)
  const crownShape = profileShapeOf(crownProfile, 'crown')
  if (crownShape) {
    crownBands(layout).forEach((b) => {
      const label = wallLabel(layout, b.wall)
      const outline = profileOutline(crownShape, b.height)
      parts.push({
        id: createId(),
        moduleName: 'کابینت هوایی',
        sourceId: null,
        partName: `${crownShape.name} (دیوار ${label})`,
        // طول کل نوار پروفیل (mm)؛ همان مبنای متراژ در پیش‌فاکتور
        length: Math.max(1, Math.round(b.length)),
        width: outline.depth,
        quantity: 1,
        material: 'profile',
        profileKind: 'crown',
        grain: 'none',
      })
    })
  } else if (crownSheet) {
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

  // پاخور: فضای خالی زیر هر دیوار با کابینت زمینی — پروفیل تزئینی متری یا ورق پاخور ساده
  const plinthShape = profileShapeOf(plinthProfile, 'plinth')
  if (plinthShape) {
    plinthProfileRuns(layout).forEach((r) => {
      const label = wallLabel(layout, r.wall)
      const outline = profileOutline(plinthShape, r.height, r.maxDepth)
      parts.push({
        id: createId(),
        moduleName: 'کابینت زمینی',
        sourceId: null,
        partName: `${plinthShape.name} (دیوار ${label}${r.piece ? ` · قطعه ${r.piece}` : ''})`,
        length: Math.round(r.length),
        width: outline.depth,
        quantity: 1,
        material: 'profile',
        profileKind: 'plinth',
        grain: 'none',
      })
    })
  } else {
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
  }

  // صفحه‌ی کابینتی: یک قطعه برای هر دیواری که کابینت زمینی دارد
  countertopRuns(layout, countertop, { ignoreColumns: true }).forEach((r) => {
    const label = wallLabel(layout, r.wall)
    // برش سینک/گاز در مختصات همان قطعه (x روی طول، y روی عمق) تا روی ورق و در ریزقطعات دیده شود
    const holes = (r.holes || []).map((h) => ({
      name: h.name,
      moduleId: h.moduleId,
      x0: h.u0 - r.left,
      x1: h.u1 - r.left,
      y0: h.w0 - (r.depthFrom || 0),
      y1: h.w1 - (r.depthFrom || 0),
    }))
    // دوربرش ستون هم به مختصات قطعه درمی‌آید تا در «نمای برش صفحه» کنار برش سینک/گاز رسم شود
    const localNotches = columnNotches(layout, r.wall, r.left, r.left + r.length, r.depthFrom || 0, (r.depthFrom || 0) + r.depth, r.elevation, r.elevation + r.thickness).map((n) => ({
      ...n,
      from: n.from - r.left,
      to: n.to - r.left,
      depthFrom: n.depthFrom - (r.depthFrom || 0),
      depthTo: n.depthTo - (r.depthFrom || 0),
    }))
    // فهرست یک‌جای برش‌های صفحه برای نمای خام (۲بعدی) در بخش قطعات
    const cuts = [
      ...holes.map((h) => ({ kind: 'hole', name: h.name, x0: h.x0, x1: h.x1, y0: h.y0, y1: h.y1 })),
      ...localNotches.map((n) => ({ kind: 'notch', name: 'ستون', x0: n.from, x1: n.to, y0: n.depthFrom, y1: n.depthTo })),
    ]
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
      ...(holes.length ? { holes } : {}),
      ...(cuts.length ? { cuts } : {}),
      notches: localNotches,
      outline: uOutline(r.length, r.depth, localNotches),
    })
  })

  // پرکن و پنل برگشتی شکاف کنج (هم‌جنس ورق نما، در لیست برش جدا می‌آیند)
  allFillers(layout).forEach((r) => {
    const label = wallLabel(layout, r.wall)
    parts.push({
      id: createId(),
      moduleName: 'پرکن کنج',
      sourceId: null,
      partName: `پرکن (دیوار ${label}، کنار ${r.neighbourName || 'ماژول مجاور'})`,
      length: Math.round(r.height),
      width: Math.round(r.length),
      quantity: 1,
      material: 'facade',
      grain: 'none',
    })
    if (r.returnDepth > 1) {
      parts.push({
        id: createId(),
        moduleName: 'پرکن کنج',
        sourceId: null,
        partName: `پنل برگشتی (دیوار ${label}، کنار ${r.neighbourName || 'ماژول مجاور'})`,
        length: Math.round(r.height),
        width: Math.round(r.returnDepth),
        quantity: 1,
        material: 'facade',
        grain: 'none',
      })
    }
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
  // ردیف قبلی هم‌ابعاد اولویت دارد؛ اگر نسخه‌ی قبلی قطعه را چندتکه کرده بود، تنظیمات دستی
  // روی همان قطعه‌ی کامل می‌نشیند و ردیف‌های اضافی حذف می‌شوند.
  const sameSize = (a, b) =>
    Math.round(Number(a.length) || 0) === Math.round(Number(b.length) || 0) &&
    Math.round(Number(a.width) || 0) === Math.round(Number(b.width) || 0)
  const takeOld = (list, next) => {
    if (!list || !list.length) return null
    const index = list.findIndex((old) => sameSize(old, next))
    if (index >= 0) return list.splice(index, 1)[0]
    return list.shift()
  }
  const merged = nextParts.map((p) => {
    const old = takeOld(queue.get(keyOf(p)), p)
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

// مجموع مساحت (متر مربع) به تفکیک نوع ورق.
// پروفیل تزئینی متری است و ورق نیست، پس در مساحت ورق‌ها شمرده نمی‌شود.
export function sumAreaByMaterial(parts) {
  const totals = { body: 0, facade: 0, back: 0, top: 0, plinth: 0, crown: 0 }
  parts.forEach((p) => {
    if (totals[p.material] === undefined) return
    totals[p.material] += (p.length * p.width * p.quantity) / 1e6
  })
  return totals
}

// مجموع طول پروفیل‌های تزئینی (متر) به تفکیک تاج و پاخور؛ مبنای ردیف متری پیش‌فاکتور
export function profileMeters(parts) {
  const out = { crown: 0, plinth: 0 }
  ;(parts || []).forEach((p) => {
    if (!p || p.material !== 'profile') return
    const kind = p.profileKind === 'plinth' ? 'plinth' : 'crown'
    out[kind] += ((Number(p.length) || 0) * Math.max(1, Math.round(Number(p.quantity) || 1))) / 1000
  })
  return out
}

// متر طول مسیر فرز CNC درب‌های دکوردار (قاب داخلی/عمق داخلی) از ردیف‌های دارای cnc؛
// مبنای ردیف متری «کار CNC درب‌ها» در پیش‌فاکتور. stepover برای توضیح ردیف لازم است.
export function doorCncMeters(parts) {
  const out = { frameIn: 0, depthIn: 0, stepover: 0 }
  ;(parts || []).forEach((p) => {
    if (!p || !p.cncMode || !(Number(p.cnc) > 0)) return
    const qty = Math.max(1, Math.round(Number(p.quantity) || 1))
    if (p.cncMode === 'frame-in') out.frameIn += Number(p.cnc) * qty
    else if (p.cncMode === 'depth-in') {
      out.depthIn += Number(p.cnc) * qty
      if (p.cncStepover) out.stepover = p.cncStepover
    }
  })
  out.frameIn = Math.round(out.frameIn * 100) / 100
  out.depthIn = Math.round(out.depthIn * 100) / 100
  return out
}
