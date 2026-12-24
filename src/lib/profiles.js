// پروفیل‌های تزئینی خطی (فاز ۱ سبک کلاسیک): کاتالوگ مقطع‌های آماده برای تاج و پاخور.
// هر پروفیل یک چندضلعی بسته در مختصات نرمال [w, v] است:
// - w از ۰ (صفحه‌ی پشت/مرجع پروفیل) تا ۱ (بیشترین پیش‌آمدگی به سمت اتاق)
// - v از ۰ (پایین نوار) تا ۱ (بالای نوار)
// اندازه‌ی واقعی از «ارتفاع نوار» همان جا (ارتفاع تاج/پاخور چیدمان) گرفته می‌شود:
// ارتفاع = height و عمق پیش‌آمدگی = height × ratio. پس کاربر ارتفاع تاج/پاخور را مثل قبل
// در طراحی چیدمان تعیین می‌کند و این‌جا فقط «مدل» پروفیل را انتخاب می‌کند.
import { DEFAULT_DOOR_FRAME } from './classicDoor.js'

export const PROFILE_SHAPES = [
  // ---------- تاج (بالای کابینت هوایی) ----------
  // پایین باریک و چسبیده به جلوی کابینت، هرچه بالا می‌رود پیش‌آمدگی بیشتر تا لبه‌ی بالایی
  {
    id: 'crown-classic',
    kind: 'crown',
    name: 'تاج کلاسیک (کمانی)',
    ratio: 0.65,
    points: [[0, 0], [0.2, 0], [0.28, 0.14], [0.56, 0.42], [0.82, 0.68], [0.94, 0.86], [1, 0.9], [1, 1], [0, 1]],
  },
  {
    id: 'crown-step',
    kind: 'crown',
    name: 'تاج پله‌ای (رومی)',
    ratio: 0.55,
    points: [[0, 0], [0.18, 0], [0.18, 0.22], [0.42, 0.22], [0.42, 0.5], [0.72, 0.5], [0.72, 0.78], [1, 0.78], [1, 1], [0, 1]],
  },
  {
    id: 'crown-simple',
    kind: 'crown',
    name: 'تاج ساده (پخ‌دار)',
    ratio: 0.4,
    points: [[0, 0], [0.25, 0], [0.25, 0.1], [1, 0.82], [1, 1], [0, 1]],
  },
  // ---------- پاخور (زیر کابینت زمینی، جلوی عقب‌نشینی پاخور) ----------
  // پایین پهن (بیشترین پیش‌آمدگی روی کف) و هرچه بالا می‌رود باریک‌تر تا زیر کابینت
  {
    id: 'plinth-classic',
    kind: 'plinth',
    name: 'پاخور کلاسیک (کمانی)',
    ratio: 0.32,
    points: [[0, 0], [1, 0], [1, 0.16], [0.86, 0.3], [0.56, 0.56], [0.3, 0.78], [0.12, 0.94], [0, 1]],
  },
  {
    id: 'plinth-step',
    kind: 'plinth',
    name: 'پاخور پله‌ای',
    ratio: 0.32,
    points: [[0, 0], [1, 0], [1, 0.3], [0.7, 0.3], [0.7, 0.6], [0.42, 0.6], [0.42, 0.85], [0.16, 0.85], [0.16, 1], [0, 1]],
  },
  {
    id: 'plinth-simple',
    kind: 'plinth',
    name: 'پاخور ساده (پخ‌دار)',
    ratio: 0.18,
    points: [[0, 0], [1, 0], [1, 0.14], [0.14, 1], [0, 1]],
  },
]

// پروفیل با شناسه‌ی داده‌شده (یا null اگر ناشناخته باشد)
export function profileShape(id) {
  return PROFILE_SHAPES.find((s) => s.id === id) || null
}

// پروفیل انتخاب‌شده‌ی پروژه اگر معتبر و هم‌نوع (crown/plinth) باشد؛ وگرنه null یعنی «ورق ساده»
export function profileShapeOf(profile, kind = null) {
  const shape = profileShape(profile && profile.shapeId)
  if (!shape) return null
  if (kind && shape.kind !== kind) return null
  return shape
}

// مقطع نهایی به میلی‌متر برای ارتفاع داده‌شده. maxDepth سقف پیش‌آمدگی است
// (پاخور بیشتر از عقب‌نشینی پاخور جلو نمی‌زند تا از جلوی کابینت بیرون نزند).
export function profileOutline(shape, height, maxDepth = Infinity) {
  const h = Math.max(1, Number(height) || 0)
  const raw = Math.max(1, h * shape.ratio)
  const cap = Number(maxDepth) > 0 ? Number(maxDepth) : Infinity
  const depth = Math.max(1, Math.round(Math.min(raw, cap)))
  return {
    height: h,
    depth,
    points: shape.points.map(([w, v]) => [Math.round(w * depth * 100) / 100, Math.round(v * h * 100) / 100]),
  }
}

// ---------- سبک پروژه ----------
// سبک روی خود پروژه است و دو حالت دارد:
// - «مدرن»: ورق ساده‌ی تاج/پاخور و درب/جلوی کشوی صاف (رفتار قبلی، پیش‌فرض)
// - «کلاسیک»: همه‌ی تغییرات فاز ۱ و ۲ — پروفیل تزئینی خطی تاج و پاخور + درب و جلوی کشوی قابدار (فیلد)
// تنظیمات انبار (data.crownProfile/data.plinthProfile/data.classicStyle) فقط پیش‌فرض کلاسیک را تعیین می‌کند؛
// پس یک کارگاه می‌تواند هم‌زمان یک پروژه‌ی مدرن و یک پروژه‌ی کلاسیک داشته باشد.
export const PROJECT_STYLES = [
  { id: 'modern', label: 'مدرن (ورق ساده و درب صاف)' },
  { id: 'classic', label: 'کلاسیک (پروفیل تزئینی و درب قابدار)' },
]

// سبک معتبر پروژه؛ هر مقدار ناشناخته/خالی (و مقدار قدیمی simple) = مدرن
export function styleOf(project) {
  return project && project.style === 'classic' ? 'classic' : 'modern'
}

// مدل پیش‌فرض هر نوع (اولین مقطع همان نوع در کاتالوگ)
export function defaultShapeId(kind) {
  const shape = PROFILE_SHAPES.find((s) => s.kind === kind)
  return shape ? shape.id : ''
}

// تنظیمات مؤثر سبک کلاسیک برای یک پروژه (تولید قطعات، سه‌بعدی، پیش‌فاکتور):
// - سبک مدرن → پروفیل‌ها null و doorFrame صفر (ورق ساده‌ی تاج/پاخور و درب صاف)
// - سبک کلاسیک → مدل و قیمت پیش‌فرض انبار (اگر مدل ذخیره‌شده خالی/ناشناخته/غیرهم‌نوع بود، مدل پیش‌فرض
//   همان نوع) + عرض قاب درب قابدار (فاز ۲)
export function styleConfigFor(project, data) {
  if (styleOf(project) !== 'classic') return { crownProfile: null, plinthProfile: null, doorFrame: 0 }
  const of = (kind, saved) => {
    const src = saved && typeof saved === 'object' ? saved : {}
    const valid = profileShapeOf(src, kind)
    return { ...src, shapeId: valid ? valid.id : defaultShapeId(kind) }
  }
  const raw = Math.round(Number(data && data.classicStyle && data.classicStyle.doorFrame))
  return {
    crownProfile: of('crown', data && data.crownProfile),
    plinthProfile: of('plinth', data && data.plinthProfile),
    // عرض قاب درب قابدار (mm)؛ صفر یا نامعتبر = پیش‌فرض
    doorFrame: Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_DOOR_FRAME,
  }
}

// نام مدل پروفیل انتخاب‌شده (برای نمایش در سرصفحه‌ی پروژه و تنظیمات)
export function profileName(profile, kind = null) {
  const shape = profileShapeOf(profile, kind)
  return shape ? shape.name : ''
}
