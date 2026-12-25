// دکور درب در سبک کلاسیک — پنج حالت (همه در «سبک کلاسیک» پروژه فعال می‌شوند):
// 1) بدون دکور: درب تخت یک‌تکه (مثل سبک مدرن)
// 2) قاب داخلی (CNC): یک تکه؛ CNC دور تا دور داخل را به عرض قاب و عمق دلخواه پایین می‌برد؛
//    قاب همان حاشیه‌ی دست‌نخورده‌ی خودِ درب است (ترکه‌ی جدا ندارد)
// 3) قاب خارجی (روکار): درب تخت یک‌تکه + ۴ ترکه‌ی قاب که روی سطح جلوی درب نصب می‌شود و جلو می‌زند
//    (به اندازه‌ی ضخامت ترکه)؛ اتصال ساده (عمودی تا آخر، افقی بینشان) یا فارسی‌بر ۴۵° دو سر
// 4) عمق داخلی (CNC، بدون قاب): یک تکه؛ وسط درب به اندازه‌ی حاشیه‌ی افقی/عمودی و عمق دلخواه پایین می‌رود
// 5) عمق خارجی (پنل برجسته): درب تخت یک‌تکه + یک پنل روی سطح جلو با حاشیه‌ی افقی/عمودی و ضخامت دلخواه
// ناحیه‌ی عمق همیشه وسط درب است؛ کاربر فقط حاشیه‌ی افقی (چپ/راست) و عمودی (بالا/پایین) را می‌دهد.
// قاب خارجی هم با همین فاصله‌ها از لبه‌های درب روی سطح جلو می‌نشیند (بازشوی وسط هم‌سطح خودِ درب است).
// در حالت‌های CNC لیست برش فقط یک ردیف درب کامل دارد و کار فرز به شکل «متر طول مسیر» در پیش‌فاکتور می‌آید:
// - قاب داخلی: دور تا دور بازشوی داخل قاب
// - عمق داخلی: دور تا دور ناحیه + مساحت ÷ پیشروی هر پاس فرز (تبدیل مساحت خال به متر طول)
// حالت‌های روکار/برجسته ردیف جدا هم می‌گیرند (قاب یا پنل برجسته) و نوار لبه‌ی چهار طرف می‌خورند.

export const MIN_DOOR_FIELD = 40 // کوچک‌ترین بازشوی قابل قبول ناحیه‌ی داخل قاب/پنل (mm)
export const FRAME_MITER = 45 // درجه‌ی فارسی‌بر قاب روکار

// پنج حالت دکور درب؛ ترتیب همین فهرست در فهرست انتخاب تنظیمات است
export const DOOR_DECORS = [
  { id: 'none', label: 'بدون دکور (درب صاف)' },
  { id: 'frame-in', label: 'قاب داخلی (CNC)' },
  { id: 'frame-out', label: 'قاب خارجی (روکار)' },
  { id: 'depth-in', label: 'عمق داخلی (CNC بدون قاب)' },
  { id: 'depth-out', label: 'عمق خارجی (پنل برجسته)' },
]

// اتصال ترکه‌های قاب روکار
export const FRAME_JOINS = [
  { id: 'butt', label: 'ساده (عمودی تا آخر، افقی بینشان)' },
  { id: 'miter', label: 'فارسی‌بر ۴۵° دو سر' },
]

// پیش‌فرض‌ها؛ تنظیمات هر پروژه در project.classic ذخیره و در فرم ساخت پروژه / نوار «سبک پروژه» قابل تغییرند
export const DEFAULT_DOOR_DECOR = {
  mode: 'frame-in', // حالت دکور درب
  frame: 60, // عرض قاب داخلی/خارجی (mm)
  join: 'butt', // اتصال قاب روکار: ساده یا فارسی‌بر
  depth: 8, // عمق فرز CNC (mm) — قاب داخلی/عمق داخلی
  marginX: 60, // حاشیه‌ی افقی ناحیه‌ی عمق از لبه‌ی چپ و راست (mm)
  marginY: 60, // حاشیه‌ی عمودی ناحیه‌ی عمق از لبه‌ی بالا و پایین (mm)
  thickness: 8, // ضخامت قاب روکار/پنل برجسته = برآمدگی روی درب (mm)
  stepover: 10, // پیشروی هر پاس فرز (mm) برای تبدیل مساحت خال به متر طول
}
// نام قدیمی (فاز ۲ اولیه)؛ عرض قاب
export const DEFAULT_DOOR_FRAME = DEFAULT_DOOR_DECOR.frame

// مقدار امن تنظیمات دکور درب: خالی/نامعتبر → پیش‌فرض، خارج از بازه → هم‌مرز
export function doorDecorOf(saved) {
  const s = saved && typeof saved === 'object' ? saved : {}
  const int = (v, min, max, fallback) => {
    if (v === '' || v === null || v === undefined) return fallback
    const n = Math.round(Number(v))
    if (!Number.isFinite(n)) return fallback
    return Math.max(min, Math.min(max, n))
  }
  // کلیدهای ذخیره‌سازی انبار (doorDecor/doorFrame/...) یا خروجی نرمال‌شده‌ی همین تابع (mode/frame/...)
  const pick = (a, b) => (a === undefined || a === null || a === '' ? b : a)
  const mode = pick(s.doorDecor, s.mode)
  const join = pick(s.frameJoin, s.join)
  return {
    mode: DOOR_DECORS.some((d) => d.id === mode) ? mode : DEFAULT_DOOR_DECOR.mode,
    frame: int(pick(s.doorFrame, s.frame), 20, 200, DEFAULT_DOOR_DECOR.frame),
    join: FRAME_JOINS.some((j) => j.id === join) ? join : DEFAULT_DOOR_DECOR.join,
    depth: int(pick(s.cncDepth, s.depth), 1, 16, DEFAULT_DOOR_DECOR.depth),
    marginX: int(s.marginX, 0, 500, DEFAULT_DOOR_DECOR.marginX),
    marginY: int(s.marginY, 0, 500, DEFAULT_DOOR_DECOR.marginY),
    thickness: int(pick(s.panelThickness, s.thickness), 1, 50, DEFAULT_DOOR_DECOR.thickness),
    stepover: int(pick(s.cncStepover, s.stepover), 2, 40, DEFAULT_DOOR_DECOR.stepover),
  }
}

// نقشه‌ی دکور یک درب؛ span = عرض درب (افقی) و rise = ارتفاع درب.
// خروجی null یعنی دکور اعمال نمی‌شود (درب صاف) — حالت «بدون دکور» یا ابعادِ خیلی کوچک برای بازشو.
export function doorDecorParts(span, rise, decor) {
  // decor = null یعنی بدون دکور (سبک مدرن یا «بدون دکور»)، نه پیش‌فرض
  if (!decor) return null
  const d = doorDecorOf(decor)
  const W = Math.round(Number(span) || 0)
  const H = Math.round(Number(rise) || 0)
  if (d.mode === 'none' || !(W > 1) || !(H > 1)) return null

  if (d.mode === 'frame-in' || d.mode === 'depth-in') {
    const mx = d.mode === 'frame-in' ? d.frame : d.marginX
    const my = d.mode === 'frame-in' ? d.frame : d.marginY
    const inner = { width: W - 2 * mx, height: H - 2 * my }
    if (!(inner.width >= MIN_DOOR_FIELD && inner.height >= MIN_DOOR_FIELD)) return null
    const perimeter = 2 * (inner.width + inner.height)
    // قاب داخلی: مسیر فرز دور تا دور بازشو؛ عمق داخلی: همان + مساحت خال ÷ پیشروی هر پاس
    const cncMeters = d.mode === 'frame-in' ? perimeter / 1000 : (perimeter + (inner.width * inner.height) / d.stepover) / 1000
    return {
      mode: d.mode,
      frame: d.mode === 'frame-in' ? d.frame : 0,
      depth: d.depth,
      marginX: mx,
      marginY: my,
      inner,
      stepover: d.stepover,
      cncMeters: Math.round(cncMeters * 100) / 100,
    }
  }

  if (d.mode === 'frame-out') {
    // قاب روکار با فاصله از لبه‌های درب روی سطح جلو می‌نشیند (مثل پنل برجسته‌ی عمق خارجی):
    // بیرونی قاب = درب منهای فاصله‌های افقی/عمودی؛ بازشوی داخل قاب = بیرونی منهای ۲×عرض قاب
    const outer = { width: W - 2 * d.marginX, height: H - 2 * d.marginY }
    const inner = { width: outer.width - 2 * d.frame, height: outer.height - 2 * d.frame }
    if (!(inner.width >= MIN_DOOR_FIELD && inner.height >= MIN_DOOR_FIELD)) return null
    const miter = d.join === 'miter'
    // فارسی‌بر دو سر: طول برش روی لبه‌ی بلندتر (بیرونی) اندازه گرفته می‌شود؛ برش از فاصله‌ی
    // عرض قاب از هر سر شروع می‌شود (مثل قرارداد قاب یخچال)
    const cut = miter ? { miter: FRAME_MITER, miterAt: d.frame, miterSides: ['top', 'bottom'] } : {}
    return {
      mode: 'frame-out',
      frame: d.frame,
      join: d.join,
      thickness: d.thickness,
      marginX: d.marginX,
      marginY: d.marginY,
      outer,
      inner,
      // ترکه‌ی عمودی: طول = ارتفاع بیرونی قاب؛ افقی: ساده = بین دو ترکه‌ی عمودی، فارسی‌بر = کل عرض بیرونی قاب
      stile: { length: outer.height, width: d.frame, quantity: 2, ...cut },
      rail: { length: miter ? outer.width : inner.width, width: d.frame, quantity: 2, ...cut },
    }
  }

  // عمق خارجی: پنل برجسته‌ی روی درب
  const inner = { width: W - 2 * d.marginX, height: H - 2 * d.marginY }
  if (!(inner.width >= MIN_DOOR_FIELD && inner.height >= MIN_DOOR_FIELD)) return null
  return {
    mode: 'depth-out',
    marginX: d.marginX,
    marginY: d.marginY,
    thickness: d.thickness,
    inner,
    panel: { length: inner.width, width: inner.height, quantity: 1 },
  }
}

// ردیف‌های لیست برش یک درب با دکور انتخاب‌شده؛ label = نام پایه‌ی درب (مثلاً «درب لولا افقی»).
// همیشه ردیف خود درب (کامل، عرض × ارتفاع) هست؛ حالت‌های CNC فقط اطلاعات فرز (cnc/cncMode/cncDepth)
// روی همان ردیف می‌گذارند و حالت‌های روکار/برجسته یک یا دو ردیف جدا (قاب یا پنل برجسته) اضافه می‌کنند.
export function doorDecorRows(label, span, rise, decor) {
  const W = Math.max(1, Math.round(Number(span) || 0))
  const H = Math.max(1, Math.round(Number(rise) || 0))
  const door = { partName: label, length: W, width: H, quantity: 1 }
  const d = doorDecorParts(span, rise, decor)
  if (!d) return [door]

  if (d.mode === 'frame-in' || d.mode === 'depth-in') {
    return [
      {
        ...door,
        cnc: d.cncMeters, // متر طول مسیر فرز هر درب (مبنای ردیف متری پیش‌فاکتور)
        cncMode: d.mode,
        cncDepth: d.depth,
        ...(d.mode === 'depth-in' ? { cncStepover: d.stepover } : {}),
      },
    ]
  }

  if (d.mode === 'frame-out') {
    const miter = d.join === 'miter'
    const suffix = miter ? ' · فارسی‌بر ۴۵°' : ''
    return [
      door,
      { partName: `${label} · قاب روکار عمودی${suffix}`, ...d.stile, thickness: d.thickness },
      { partName: `${label} · قاب روکار افقی${suffix}`, ...d.rail, thickness: d.thickness },
    ]
  }

  // عمق خارجی: پنل برجسته؛ نوار لبه چهار طرف (پیش‌فرض ورق نما)
  return [door, { partName: `${label} · پنل برجسته`, ...d.panel, edges: 'TBLR', thickness: d.thickness }]
}

// متن یک‌خطی وضعیت دکور درب برای نوار «سبک پروژه» و کارت تنظیمات
export function doorDecorText(decor) {
  const d = doorDecorOf(decor)
  if (d.mode === 'frame-in') return `قاب داخلی (CNC) — قاب ${d.frame} mm، عمق فرز ${d.depth} mm`
  if (d.mode === 'frame-out') return `قاب خارجی (روکار) — قاب ${d.frame} mm، فاصله از لبه ${d.marginX}/${d.marginY} mm، ${d.join === 'miter' ? 'فارسی‌بر ۴۵°' : 'اتصال ساده'}، ضخامت ${d.thickness} mm`
  if (d.mode === 'depth-in') return `عمق داخلی (CNC) — حاشیه‌ی افقی ${d.marginX} mm و عمودی ${d.marginY} mm، عمق فرز ${d.depth} mm`
  if (d.mode === 'depth-out') return `پنل برجسته — حاشیه‌ی افقی ${d.marginX} mm و عمودی ${d.marginY} mm، ضخامت ${d.thickness} mm`
  return 'بدون دکور (درب صاف)'
}

