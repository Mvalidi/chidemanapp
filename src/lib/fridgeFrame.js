// قاب نمای «باکس یخچال با قاب»: فریم سه‌طرفه‌ی MDF جلوی باکس یخچال — چپ + بالا + راست —
// با فارسی‌بر ۴۵ درجه در دو گوشه‌ی بالا. همه‌ی اعداد از ابعاد خود باکس و پروفیل قاب حساب می‌شوند:
// - عرض نوار قاب (`width`، پیش‌فرض ۵۰) دو بخش دارد: `overlap` (۳۴ = ضخامت مهار ۱۶ + ضخامت ورق
//   بدنه ۱۸) که داخل کادر باکس است و لبه‌ی داخلی‌اش دقیقاً روی لبه‌ی داخلی مهارهای داخلی می‌نشیند،
//   و `protrusion` (۱۶) که بیرون کادر باکس می‌ماند (width = overlap + protrusion).
// - کادر بیرونی فریم: عرض = عرض باکس + ۲×بیرون‌زدگی، ارتفاع = ارتفاع باکس + بیرون‌زدگی
//   (پایین قاب هم‌تراز کف باکس است؛ قاب ضلع پایین ندارد). برگشت بیرونی به ضخامت قاب هم‌تراز همین
//   بیرون‌زدگی است و روی وجه بیرونی ورق بغل/سقف می‌نشیند (برای پیش‌فرض: ۱۶ = بیرون‌زدگی).
// - فارسی‌بر ۴۵°: در گوشه‌ی بالا-چپ و بالا-راست، خط برش از گوشه‌ی بیرونی فریم تا گوشه‌ی داخلی
//   آن کشیده می‌شود؛ پای این برش برابر عرض نوار قاب است (miterLeg).
// - طول برش هر قطعه روی لبه‌ی بلندتر (لبه‌ی بیرونی) اندازه‌گیری می‌شود.
import { DEFAULT_FRAME_PROFILE, frameProfileOf } from './storage.js'

export const FRIDGE_FRAME_TITLE = 'قاب یخچال'
export const FRIDGE_FRAME_MITER = 45

// هندسه‌ی قاب بر اساس ابعاد باکس یخچال (عرض و ارتفاع) و پروفیل قاب
export function fridgeFrameGeometry(boxWidth, boxHeight, profile = DEFAULT_FRAME_PROFILE) {
  const p = frameProfileOf(profile)
  const W = Math.max(0, Number(boxWidth) || 0)
  const H = Math.max(0, Number(boxHeight) || 0)
  const outerWidth = W + 2 * p.protrusion
  const outerHeight = H + p.protrusion
  return {
    ...p,
    boxWidth: W,
    boxHeight: H,
    band: p.width,
    outerWidth,
    outerHeight,
    // طول لبه‌ی داخلی هر ضلع (کوتاه‌تر از لبه‌ی بیرونی به اندازه‌ی عرض نوار)
    innerWidth: Math.max(0, outerWidth - 2 * p.width),
    innerHeight: Math.max(0, outerHeight - p.width),
    miter: FRIDGE_FRAME_MITER,
    miterLeg: p.width,
  }
}

// مقطع سه قطعه‌ی قاب در صفحه‌ی (طول روی دیوار، ارتفاع) — همان شکلی که در سه‌بعدی اکسترود
// می‌شود تا هر ضلع یک حجم بسته با وجه فارسی‌بر واقعی باشد. مختصات نسبت به گوشه‌ی پایین-چپ
// باکس است (u روی طول باکس، v از کف باکس):
// - ضلع چپ: از کف تا گوشه‌ی بیرونیِ بالا؛ سرِ بالا ۴۵° از (u = overlap، v = top − band) تا (u = −protrusion، v = top)
// - ضلع بالا: نوار افقی که دو سرش ۴۵° از گوشه‌ی بیرونی تا گوشه‌ی داخلی بریده شده (لبه‌ی بالا بلندتر از لبه‌ی پایین)
// - ضلع راست: قرینه‌ی ضلع چپ
// در گوشه‌ی بالا-چپ، لبه‌ی فارسی‌بر ضلع چپ و ضلع بالا دقیقاً روی هم می‌نشینند (خط ۴۵° مشترک) و
// همین‌طور در گوشه‌ی بالا-راست؛ پس قاب بسته و یکپارچه است.
export function fridgeFrameOutlines(boxWidth, boxHeight, profile = DEFAULT_FRAME_PROFILE) {
  const g = fridgeFrameGeometry(boxWidth, boxHeight, profile)
  const W = g.boxWidth
  const H = g.boxHeight
  const b = g.band
  const pr = g.protrusion
  const top = H + pr
  const left = [
    [-pr, 0],
    [-pr + b, 0],
    [-pr + b, top - b],
    [-pr, top],
  ]
  const right = [
    [W - g.overlap, 0],
    [W + pr, 0],
    [W + pr, top],
    [W - g.overlap, top - b],
  ]
  const rail = [
    [-pr, top],
    [-pr + b, top - b],
    [W + pr - b, top - b],
    [W + pr, top],
  ]
  return { ...g, top, polygons: { left, top: rail, right } }
}

// طول برگشتِ ضلع بالا از جلوی باکس به سمت عقب: ۱۰ سانتی‌متر (۱۰۰ میلی‌متر)
export const FRIDGE_FRAME_BACK_TOP = 100

// عمق بیرون‌زدگی مهار داخلی و برگشت‌های قاب از لبه‌ی جلوی باکس: ۵۰ میلی‌متر
export const FRIDGE_FRAME_CLEAT_OUT = 50
// اورلب مهار داخلی روی بدنه‌ی باکس: ۱۰۰ میلی‌متر
export const FRIDGE_FRAME_CLEAT_OVERLAP = 100

// برگشتِ پشت قاب (برای بسته‌شدن قاب از پشت): هر ضلع یک نوار به ضخامت قاب از لبه‌ی بیرونی است
// که با همان فارسی‌بر ۴۵° به سمت عقب ادامه پیدا می‌کند. رویه‌ی قاب ۵۰ میلی‌متر جلوی لبه‌ی جلوی
// باکس و روی سرِ تکه‌های مهار داخلی می‌نشیند، پس پشتِ رویه می‌شود front = depth + ۵۰:
// - دو ضلع چپ و راست: از دیوار (w=0) تا پشتِ رویه (front)؛ روی وجه بیرونی ورق بغل باکس
// - ضلع بالا: فقط ۱۰ سانتی‌متر آخر جلوی باکس (front−100 تا front)؛ روی سقف باکس
// خروجی: polygons در صفحه‌ی (طول، ارتفاع) + بازه‌ی عمق هر ضلع و بازه‌ی عمق رویه برای اکسترود سه‌بعدی
export function fridgeFrameReturns(boxWidth, boxHeight, boxDepth, profile = DEFAULT_FRAME_PROFILE) {
  const g = fridgeFrameOutlines(boxWidth, boxHeight, profile)
  const thk = g.thickness
  const top = g.top
  const pr = g.protrusion
  const W = g.boxWidth
  const D = Math.max(0, Number(boxDepth) || 0)
  const front = D + FRIDGE_FRAME_CLEAT_OUT
  const topDepth = Math.min(FRIDGE_FRAME_BACK_TOP, front)
  const polygons = {
    left: [
      [-pr, 0],
      [-pr + thk, 0],
      [-pr + thk, top - thk],
      [-pr, top],
    ],
    right: [
      [W + pr - thk, 0],
      [W + pr, 0],
      [W + pr, top],
      [W + pr - thk, top - thk],
    ],
    top: [
      [-pr, top],
      [-pr + thk, top - thk],
      [W + pr - thk, top - thk],
      [W + pr, top],
    ],
  }
  return {
    ...g,
    depth: D,
    topReturnDepth: topDepth,
    band: { from: front, to: front + thk },
    returns: [
      { side: 'left', polygon: polygons.left, from: 0, to: front },
      { side: 'right', polygon: polygons.right, from: 0, to: front },
      { side: 'top', polygon: polygons.top, from: Math.max(0, front - topDepth), to: front },
    ],
  }
}

// تکه‌های مهار داخلی قاب: سه نوار هم‌ضخامت قاب (MDF) که از داخل باکس خالی روی وجه داخلی بغل چپ،
// سقف و بغل راست می‌چسبند — موازی و اورلب با بدنه‌ی باکس — و قاب را از چپ، راست و بالا مهار می‌کنند:
// - عمق هر تکه همیشه ۱۰۰ اورلب داخل باکس (روی بدنه) + ۵۰ بیرون از لبه‌ی جلوی باکس = ۱۵۰ میلی‌متر
//   است (مستقل از پروفیل نوار رویه)؛ سرِ جلویی‌شان ۵۰ میلی‌متر از جلوی باکس بیرون می‌زند و رویه‌ی
//   قاب روی همان سرِ جلویی فیکس می‌شود، پس لبه‌ی داخلی رویه هم‌تراز لبه‌ی داخلی مهارها می‌افتد.
// - گوشه‌های بالا مثل خود قاب فارسی‌بر ۴۵° دارند (خط برش از گوشه‌ی بیرونی تا گوشه‌ی داخلی).
// - با برگشت بیرونی و رویه‌ی قاب، مقطع U دور لبه‌ی جلوی ورق بغل/سقف ساخته می‌شود.
// پارامتر panelThickness ضخامت ورق بدنه‌ی باکس است (پیش‌فرض ۱۸) چون تکه‌ها به وجه داخلی همان ورق می‌چسبند.
export const FRIDGE_FRAME_CLEAT_TITLE = 'مهار داخلی'

export function fridgeFrameCleats(boxWidth, boxHeight, boxDepth, profile = DEFAULT_FRAME_PROFILE, panelThickness = 18) {
  const g = fridgeFrameOutlines(boxWidth, boxHeight, profile)
  const thk = g.thickness
  const W = g.boxWidth
  const H = g.boxHeight
  const D = Math.max(0, Number(boxDepth) || 0)
  const t = Math.max(0, Number(panelThickness) || 0)
  const from = Math.max(0, D - FRIDGE_FRAME_CLEAT_OVERLAP)
  const to = D + FRIDGE_FRAME_CLEAT_OUT
  const width = to - from
  const empty = { ...g, depth: D, panelThickness: t, cleatDepth: { from, to }, cleats: [], pieces: [] }
  if (!(thk > 1) || !(width > 1) || !(t > 0)) return empty
  if (!(W - 2 * t - 2 * thk > 1) || !(H - t - 2 * thk > 1)) return empty
  // مختصات (u, v) نسبت به گوشه‌ی پایین-چپ باکس؛ لبه‌ی بیرونی (چسبیده به ورق بدنه) بلندتر است
  const polygons = {
    left: [
      [t, 0],
      [t + thk, 0],
      [t + thk, H - t - thk],
      [t, H - t],
    ],
    top: [
      [t, H - t],
      [t + thk, H - t - thk],
      [W - t - thk, H - t - thk],
      [W - t, H - t],
    ],
    right: [
      [W - t - thk, 0],
      [W - t, 0],
      [W - t, H - t],
      [W - t - thk, H - t - thk],
    ],
  }
  const cleats = ['left', 'top', 'right'].map((side) => ({ side, polygon: polygons[side], from, to }))
  const name = (what) =>
    `${FRIDGE_FRAME_TITLE} — ${FRIDGE_FRAME_CLEAT_TITLE} ${what} · Miter ${FRIDGE_FRAME_MITER}° · MDF ${thk}mm`
  const stile = (side, what) => ({
    key: `cleat-${side}`,
    side,
    partName: name(what),
    length: Math.round(H - t),
    width: Math.round(width),
    quantity: 1,
    miter: FRIDGE_FRAME_MITER,
    miterAt: Math.round(H - t - thk),
    miterSides: ['top'],
  })
  const pieces = [
    stile('left', 'چپ'),
    {
      key: 'cleat-top',
      side: 'top',
      partName: name('بالا').replace('° ·', '° دو سر ·'),
      length: Math.round(W - 2 * t),
      width: Math.round(width),
      quantity: 1,
      miter: FRIDGE_FRAME_MITER,
      miterAt: Math.round(thk),
      miterSides: ['left', 'right'],
    },
    stile('right', 'راست'),
  ]
  return { ...g, depth: D, panelThickness: t, cleatDepth: { from, to }, cleats, pieces }
}

// سه قطعه‌ی قاب به ترتیب تولید و لیست برش: ضلع چپ، ضلع بالا، ضلع راست.
// length/width همان ابعاد برش روی ورق است؛ miterAt محل شروع برش ۴۵° از سرِ قطعه (mm) است:
// - دو ضلع عمودی: فقط سرِ بالا فارسی‌بر است (miterAt = outerHeight − band)
// - ضلع بالا: هر دو سر فارسی‌بر است (miterAt = band از هر سر)
export function fridgeFramePieces(boxWidth, boxHeight, profile = DEFAULT_FRAME_PROFILE) {
  const g = fridgeFrameGeometry(boxWidth, boxHeight, profile)
  if (!(g.band > 1) || !(g.outerWidth > 1) || !(g.outerHeight > 1)) return []
  if (!(g.innerWidth > 1) || !(g.innerHeight > 1)) return []
  const name = (what) => `${FRIDGE_FRAME_TITLE} — ضلع ${what} · Miter ${FRIDGE_FRAME_MITER}° · MDF ${g.thickness}mm`
  const stile = (side, what) => ({
    key: `frame-${side}`,
    side,
    partName: name(what),
    length: Math.round(g.outerHeight),
    width: Math.round(g.band),
    quantity: 1,
    miter: FRIDGE_FRAME_MITER,
    miterAt: Math.round(g.outerHeight - g.miterLeg),
    miterSides: ['top'],
  })
  return [
    stile('left', 'چپ'),
    {
      key: 'frame-top',
      side: 'top',
      partName: `${FRIDGE_FRAME_TITLE} — ضلع بالا · Miter ${FRIDGE_FRAME_MITER}° دو سر · MDF ${g.thickness}mm`,
      length: Math.round(g.outerWidth),
      width: Math.round(g.band),
      quantity: 1,
      miter: FRIDGE_FRAME_MITER,
      miterAt: Math.round(g.miterLeg),
      miterSides: ['left', 'right'],
    },
    stile('right', 'راست'),
  ]
}
