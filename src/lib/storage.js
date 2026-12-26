// ذخیره‌سازی محلی. در نسخه‌ی exe این لایه به SQLite منتقل می‌شود.
import { DEFAULT_HARDWARE } from './hardwareConfig.js'
import { DEFAULT_LICENSE } from './license.js'
import { doorDecorOf } from './classicDoor.js'

const STORAGE_KEY = 'architect-cabinet:v1'

export const DEFAULT_CUT_RULES = {
  sheetWidth: 1830, // میلی‌متر (۱۸۳ سانتی‌متر)
  sheetLength: 2750, // میلی‌متر (۲۷۵ سانتی‌متر)
  kerf: 3, // عرض برش اره، میلی‌متر
  wasteMargin: 10, // حاشیه‌ی ضایعات هر لبه، میلی‌متر
  // حداقل عرض نواری که می‌شود برید و در گیره‌ی اره گرفت؛ صفر یعنی محدودیتی نیست
  minStrip: 0,
  // حداقل ابعاد باقیمانده‌ای که ارزش نگه‌داشتن دارد (در لیست «باقیمانده‌ها» می‌آید)
  offcutMin: 200,
  // درصد ضایعات نوار لبه برای متراژ خرید (سر رول و برش)
  bandWastePercent: 8,
}

// صفحه‌ی کابینتی: طول آن از کابینت‌های زمینی هر دیوار خودکار محاسبه می‌شود
export const DEFAULT_COUNTERTOP = {
  name: 'صفحه کابینتی',
  thickness: 38, // mm
  depth: 600, // mm، عمق صفحه از دیوار به داخل اتاق
  pricePerMeter: 0, // تومان بر متر طول
  cornerCutMode: 'split', // split: قطعات مستطیلی جدا، trim: حذف حجم داخل دیوار
}

// ورق پاخور: پوشش فضای خالی زیر کابینت زمینی. مساحت آن از طول کابینت و ارتفاع پاخور محاسبه می‌شود.
export const DEFAULT_PLINTH_SHEET = {
  name: 'ورق پاخور',
  thickness: 18, // mm
  pricePerSquareMeter: 0, // تومان بر متر مربع
}

// ورق تاج: نوار بالای کابینت‌های هوایی. مساحت آن از طول کابینت‌های هوایی و ارتفاع تاج محاسبه می‌شود.
export const DEFAULT_CROWN_SHEET = {
  name: 'ورق تاج',
  thickness: 18, // mm
  pricePerSquareMeter: 0, // تومان بر متر مربع
}

// پیش‌فرض پروفیل تزئینی برای پروژه‌های «کلاسیک»: مدل مقطع + قیمت هر متر.
// سبک هر پروژه روی خودش است (project.style در lib/profiles.js)؛ این‌ها فقط پیش‌فرض کلاسیکِ کارگاه‌اند.
// مدل و مقطع از کاتالوگ src/lib/profiles.js می‌آید.
export const DEFAULT_CROWN_PROFILE = {
  shapeId: 'crown-classic', // یکی از PROFILE_SHAPES با kind='crown'
  pricePerMeter: 0, // تومان بر متر (نوار پروفیل، نه متر مربع ورق)
}
export const DEFAULT_PLINTH_PROFILE = {
  shapeId: 'plinth-classic', // یکی از PROFILE_SHAPES با kind='plinth'
  pricePerMeter: 0, // تومان بر متر
}

// تنظیم پروفیل ذخیره‌شده با مقدار امن: مدل خالی/گم‌شده → مدل پیش‌فرض همان نوع
// (داده‌ی فاز ۱ که shapeId خالی داشت با این مهاجرت به مدل پیش‌فرض کلاسیک می‌رسد)، قیمت منفی → ۰.
export function profileSettingOf(saved, fallback = DEFAULT_CROWN_PROFILE) {
  const src = saved && typeof saved === 'object' ? saved : {}
  const merged = { ...fallback, ...src }
  if (!merged.shapeId) merged.shapeId = fallback.shapeId
  merged.pricePerMeter = Math.max(0, Number(merged.pricePerMeter) || 0)
  return merged
}
// سبک کلاسیک — دکور درب (قاب داخلی/خارجی و عمق داخلی/خارجی): تنظیمات پیش‌فرض در انبار.
// در پروژه‌های مدرن اثری ندارد؛ انتخاب «مدرن/کلاسیک» روی خود پروژه است (project.style).
// نرمال‌سازی هر فیلد در doorDecorOf (classicDoor.js) است تا این‌جا و مصرف‌کننده‌ها یکسان باشند.
export const DEFAULT_CLASSIC_STYLE = {
  doorDecor: 'frame-in', // none | frame-in | frame-out | depth-in | depth-out
  doorFrame: 60, // عرض قاب (mm)
  frameJoin: 'butt', // butt | miter — اتصال ترکه‌های قاب روکار
  cncDepth: 8, // عمق فرز CNC (mm)
  marginX: 60, // حاشیه‌ی افقی ناحیه‌ی عمق (mm)
  marginY: 60, // حاشیه‌ی عمودی ناحیه‌ی عمق (mm)
  panelThickness: 8, // ضخامت قاب روکار/پنل برجسته (mm)
  cncStepover: 10, // پیشروی هر پاس فرز (mm)
}

// مقدار امن تنظیمات سبک کلاسیک (همان doorDecorOf، دوباره با کلیدهای ذخیره‌سازی)
export function classicStyleOf(saved) {
  const d = doorDecorOf(saved)
  return {
    doorDecor: d.mode,
    doorFrame: d.frame,
    frameJoin: d.join,
    cncDepth: d.depth,
    marginX: d.marginX,
    marginY: d.marginY,
    panelThickness: d.thickness,
    cncStepover: d.stepover,
  }
}

// نرخ‌های پیش‌فاکتور. قیمت ورق بدنه و نما برای هر ورق کامل است.
// ۰ یعنی «از قیمت موجودی انبار» (ورق انتخاب‌شده‌ی همان نوع)؛ عدد مثبت = قیمت دستی برای همین پروژه.
export const DEFAULT_ESTIMATE = {
  bodySheetPrice: 0, // تومان برای هر ورق بدنه؛ ۰ = قیمت موجودی انبار
  facadeSheetPrice: 0, // تومان برای هر ورق نما؛ ۰ = قیمت موجودی انبار
  wagePerMeter: 0, // دستمزد ساخت، تومان بر متر طول کابینت
  installPerMeter: 0, // نصب، تومان بر متر طول
  transport: 0, // حمل، تومان ثابت
  profitPercent: 0, // درصد سود
}

// هزینه‌ی کار CNC و خم ورق: نرخ هر متر مسیر منحنی (تومان)
export const DEFAULT_CNC = {
  cncPerMeter: 0,
  bendPerMeter: 0,
}

// نوار لبه‌ی موجود در انبار: نام، ضخامت (mm) و قیمت هر متر (تومان)
export const DEFAULT_EDGE_BAND = {
  name: '',
  thickness: 1, // mm
  pricePerMeter: 0, // تومان بر متر
}

// درز استاندارد بین درب‌ها و کشوها (mm). صفر یعنی درب‌ها کامل به هم می‌چسبند.
export const DEFAULT_GAPS = {
  door: 2, // درز بین دو درب و بین لبه‌ی درب و لبه‌ی یونیت
  drawer: 2, // درز بین نماهای کشو
}

// قید: نوار بالای یونیت زمینی برای بستن بدنه‌های مجاور به هم.
// پشت یونیت زمینی ۳ میلی است و پیچ اتصال را نگه نمی‌دارد، پس سه قید (یکی لبه‌ی جلوی بالا و دو
// لبه‌ی پشتی بالا و پایین) بین دو بغل کار می‌شود: طول = عرض داخلی یونیت، عرض و ضخامت از همین تنظیمات.
export const DEFAULT_TIES = {
  enabled: true,
  width: 80, // عرض نوار قید، میلی‌متر
  thickness: 16, // ضخامت قید، میلی‌متر
}

// شیار ورق پشت: ورق ۳ میلی پشت در شیاری به عمق ۸ و عرض ۳ (برابر ضخامت ورق پشت)
// در بغل چپ، بغل راست و کف می‌نشیند؛ شیار ۲۰ میلی از لبه‌ی عقب فاصله دارد و
// ۲۰ میلی عقبِ پنل جای قید پشت است. عرض شیار از ضخامت ورق پشت خوانده می‌شود.
export const DEFAULT_BACK_GROOVE = {
  enabled: true,
  inset: 20, // فاصله‌ی شیار از لبه‌ی عقب پنل (mm)
  depth: 8, // عمق شیار در ضخامت بغل/کف (mm)
  width: 3, // عرض شیار = ضخامت ورق پشت (mm)
}

// دستگیره‌ی مخفی: نوار MDF به شکل L زیر صفحه‌ی کابینت زمینی.
// نوار عمودی به ارتفاع baseHeight داخل بدنه (نه بین بدنه و صفحه) می‌نشیند، برگشت افقی به
// اندازه‌ی projection در پایینش به سمت درب می‌آید و درب‌ها از بالا به اندازه‌ی
// baseDoorReduction کوتاه می‌شوند تا فضای انگشت زیر صفحه باز شود. در کابینت هوایی پروفیل L
// اجرا نمی‌شود و فقط لبه‌ی پایین درب به اندازه‌ی wallDoorReduction پایین‌تر از کف بدنه می‌آید.
export const DEFAULT_HANDLE_PROFILE = {
  baseHeight: 50, // ارتفاع نوار عمودی L زیر صفحه (mm)
  projection: 20, // بیرون‌زدگی برگشت افقی و عمق فضای انگشت (mm)
  baseDoorReduction: 30, // کوتاه‌شدن درب کابینت زمینی از لبه‌ی بالا (mm)
  wallDoorReduction: 20, // پایین‌آمدن لبه‌ی پایین درب کابینت هوایی از کف بدنه (mm)
  thickness: 16, // ضخامت MDF پروفیل (mm)
}

// تنظیم پروفیل دستگیره با مقادیر امن؛ عدد نامعتبر یعنی پیش‌فرض (صفر برای برش درب مجاز است)
export function handleProfileOf(profile) {
  const src = profile || {}
  const pick = (key, min, max) => {
    const n = Math.round(Number(src[key]))
    if (!Number.isFinite(n)) return DEFAULT_HANDLE_PROFILE[key]
    return Math.min(max, Math.max(min, n))
  }
  return {
    baseHeight: pick('baseHeight', 10, 300),
    projection: pick('projection', 1, 300),
    baseDoorReduction: pick('baseDoorReduction', 0, 300),
    wallDoorReduction: pick('wallDoorReduction', 0, 300),
    thickness: pick('thickness', 1, 60),
  }
}

// قاب نمای «باکس یخچال با قاب»: فریم سه‌طرفه‌ی MDF (چپ + بالا + راست) جلوی باکس یخچال با
// فارسی‌بر ۴۵ درجه. رویه‌ی قاب ۵۰ میلی‌متر عرض دارد و لبه‌ی داخلی‌اش دقیقاً روی لبه‌ی داخلی مهارهای
// داخلی می‌نشیند: ۳۴ میلی‌متر آن داخل کادر باکس است (۱۶ سرِ مهار + ۱۸ لبه‌ی ورق بدنه) و
// ۱۶ میلی‌متر بیرون کادر باکس. پس همیشه width = overlap + protrusion.
export const DEFAULT_FRAME_PROFILE = {
  width: 50, // عرض نوار نمای قاب (mm)
  overlap: 34, // بخش داخل کادر باکس = ضخامت مهار (۱۶) + ضخامت ورق بدنه (۱۸) (mm)
  protrusion: 16, // بیرون‌زدگی از کادر باکس، هم‌تراز با برگشت بیرونی قاب (mm)
  thickness: 16, // ضخامت MDF قاب (mm)
}

// پروفیل قاب با مقادیر امن؛ بیرون‌زدگی همیشه از «عرض − اورلب» حساب می‌شود تا هر دو با هم بخوانند
export function frameProfileOf(profile) {
  const src = profile || {}
  // داده‌ی نسخه‌های قبلی (نوار ۱۵۰ = ۱۰۰ اورلب + ۵۰ بیرون، یا تقسیم قدیمی‌تر ۵۰ + ۱۰۰) یک بار با
  // تقسیم تازه (نوار ۵۰ = ۳۴ روی لبه‌ی ورق و مهار + ۱۶ بیرون) خوانده می‌شود
  if (
    Math.round(Number(src.width)) === 150 &&
    Math.round(Number(src.thickness)) === 16 &&
    ((Math.round(Number(src.overlap)) === 50 && Math.round(Number(src.protrusion)) === 100) ||
      (Math.round(Number(src.overlap)) === 100 && Math.round(Number(src.protrusion)) === 50))
  ) {
    return { ...DEFAULT_FRAME_PROFILE }
  }
  const pick = (key, min, max) => {
    const n = Math.round(Number(src[key]))
    if (!Number.isFinite(n)) return DEFAULT_FRAME_PROFILE[key]
    return Math.min(max, Math.max(min, n))
  }
  const width = pick('width', 1, 800)
  const thickness = pick('thickness', 1, 60)
  const rawOverlap = Math.round(Number(src.overlap))
  const overlap = Math.min(width, Math.max(0, Number.isFinite(rawOverlap) ? rawOverlap : DEFAULT_FRAME_PROFILE.overlap))
  return { width, overlap, protrusion: Math.max(0, width - overlap), thickness }
}

// تنظیم شیار با مقادیر امن؛ عدد نامعتبر یعنی پیش‌فرض
export function backGrooveOf(groove, backThickness = 0) {
  const src = groove || {}
  const width = Number(backThickness) > 0 ? Number(backThickness) : Number(src.width)
  return {
    enabled: src.enabled !== false,
    inset: Math.max(1, Math.round(Number(src.inset) || DEFAULT_BACK_GROOVE.inset)),
    depth: Math.max(1, Math.round(Number(src.depth) || DEFAULT_BACK_GROOVE.depth)),
    width: Math.max(1, Math.round(width || DEFAULT_BACK_GROOVE.width)),
  }
}


// پروفایل کارگاه: پیش‌فرض‌هایی که هر پروژه‌ی جدید و هر تنظیمات از آن ارث می‌برد.
// یک بار پر می‌شود تا لازم نباشد ارتفاع اتاق/پاخور/درز در هر پروژه تکرار شود.
export const DEFAULT_PROFILE = {
  name: '', // نام کارگاه (روی سرفصل سندهای چاپی می‌آید)
  roomHeight: 2700, // مثل DEFAULT_ROOM_HEIGHT در layout.js (بدون ایمپورت تا وابستگی حلقه‌ای ساخته نشود)
  plinth: 100, // ارتفاع پاخور (mm)
  crown: 0, // ارتفاع تاج کابینت هوایی (mm)
  defaultDepth: 560, // عمق پیش‌فرض کابینت زمینی (mm)
  sheetLength: DEFAULT_CUT_RULES.sheetLength,
  sheetWidth: DEFAULT_CUT_RULES.sheetWidth,
  gapDoor: DEFAULT_GAPS.door,
  gapDrawer: DEFAULT_GAPS.drawer,
  tieEnabled: DEFAULT_TIES.enabled,
  tieWidth: DEFAULT_TIES.width,
  tieThickness: DEFAULT_TIES.thickness,
}

export function createDefaultData() {
  return {
    customers: [],
    projects: [],
    reminders: [],
    inventory: [],
    cutRules: { ...DEFAULT_CUT_RULES },
    countertop: { ...DEFAULT_COUNTERTOP },
    plinthSheet: { ...DEFAULT_PLINTH_SHEET },
    crownSheet: { ...DEFAULT_CROWN_SHEET },
    plinthProfile: { ...DEFAULT_PLINTH_PROFILE },
    crownProfile: { ...DEFAULT_CROWN_PROFILE },
    cnc: { ...DEFAULT_CNC },
    gaps: { ...DEFAULT_GAPS },
    ties: { ...DEFAULT_TIES },
    backGroove: { ...DEFAULT_BACK_GROOVE },
    handleProfile: { ...DEFAULT_HANDLE_PROFILE },
    frameProfile: { ...DEFAULT_FRAME_PROFILE },
    // نوار لبه‌های انبار: هر ردیف { id, name, thickness, pricePerMeter }
    edgeBands: [],
    // الگوهای آماده‌ی ذخیره‌شده‌ی کاربر (و نسخه‌های ویرایش‌شده‌ی الگوهای پیش‌فرض).
    // هر ردیف: { id, baseId?, name, note, layout, updatedAt }
    presets: [],
    hardware: { rules: { ...DEFAULT_HARDWARE.rules }, prices: { ...DEFAULT_HARDWARE.prices } },
    // نمایش نقاط یراق: جدا برای نقشه‌ی دوبعدی و نمای سه‌بعدی
    showHardwareOnPlan: true,
    showHardwareIn3d: true,
    // نمایش زنجیره‌ی اندازه روی نقشه‌ی دوبعدی و ابعاد روی نمای سه‌بعدی
    showDimensions: true,
    estimate: { ...DEFAULT_ESTIMATE },
    // پیش‌فرض‌های کارگاه
    profile: { ...DEFAULT_PROFILE },
    // کتابخانه‌ی ماژول‌های کارگاه: هر ردیف { id, name, moduleId, width, height, depth, elevation, floors?, … }
    moduleLibrary: [],
    // کتابخانه‌ی چوب (رندر واقع‌گرا): هر ردیف { id, name, data } — data همان dataURL عکس است
    woodImages: [],
    // لایسنس مجموعه؛ تمدید فقط از پنل مدیر سرور انجام می‌شود
    license: { ...DEFAULT_LICENSE },
  }
}

// داده‌ی ذخیره‌شده (فایل دسکتاپ یا localStorage) را با پیش‌فرض‌ها کامل می‌کند.
// کلیدهای ناشناخته حذف نمی‌شوند تا نسخه‌های بعدی برنامه هم داده‌ی قدیمی را بخوانند.
export function normalizeData(parsed) {
  const defaults = createDefaultData()
  const src = parsed && typeof parsed === 'object' ? parsed : {}
  const out = {
    ...defaults,
    ...src,
    customers: Array.isArray(src.customers) ? src.customers : defaults.customers,
    // تنظیمات دکور درب حالا روی خود پروژه است (project.classic)؛ اگر داده‌ی قدیمی گلوبال classicStyle بود
    // یک‌بار به پروژه‌هایی که classic ندارند منتقل می‌شود
    projects: (Array.isArray(src.projects) ? src.projects : defaults.projects).map((p) =>
      p && p.classic ? p : { ...p, classic: classicStyleOf(src.classicStyle) },
    ),
    reminders: Array.isArray(src.reminders) ? src.reminders : defaults.reminders,
    inventory: Array.isArray(src.inventory) ? src.inventory : defaults.inventory,
    cutRules: { ...defaults.cutRules, ...(src.cutRules || {}) },
    countertop: {
      ...defaults.countertop,
      ...(src.countertop || {}),
      cornerCutMode: src.countertop && src.countertop.cornerCutMode === 'trim' ? 'trim' : 'split',
    },
    plinthSheet: { ...defaults.plinthSheet, ...(src.plinthSheet || {}) },
    crownSheet: { ...defaults.crownSheet, ...(src.crownSheet || {}) },
    plinthProfile: profileSettingOf(src.plinthProfile, defaults.plinthProfile),
    crownProfile: profileSettingOf(src.crownProfile, defaults.crownProfile),
    cnc: { ...defaults.cnc, ...(src.cnc || {}) },
    gaps: { ...defaults.gaps, ...(src.gaps || {}) },
    ties: { ...defaults.ties, ...(src.ties || {}) },
    backGroove: { ...defaults.backGroove, ...(src.backGroove || {}) },
    handleProfile: handleProfileOf({ ...defaults.handleProfile, ...(src.handleProfile || {}) }),
    frameProfile: frameProfileOf({ ...defaults.frameProfile, ...(src.frameProfile || {}) }),
    edgeBands: Array.isArray(src.edgeBands) ? src.edgeBands : defaults.edgeBands,
    presets: Array.isArray(src.presets) ? src.presets : defaults.presets,
    moduleLibrary: Array.isArray(src.moduleLibrary) ? src.moduleLibrary : defaults.moduleLibrary,
    woodImages: Array.isArray(src.woodImages) ? src.woodImages : defaults.woodImages,
    showHardwareOnPlan: src.showHardwareOnPlan !== false,
    showHardwareIn3d: src.showHardwareIn3d !== false,
    showDimensions: src.showDimensions !== false,
    estimate: { ...defaults.estimate, ...(src.estimate || {}) },
    profile: { ...defaults.profile, ...(src.profile || {}) },
    license: { ...defaults.license, ...(src.license || {}) },
    hardware: {
      rules: { ...defaults.hardware.rules, ...((src.hardware && src.hardware.rules) || {}) },
      prices: { ...defaults.hardware.prices, ...((src.hardware && src.hardware.prices) || {}) },
    },
  }
  delete out.classicStyle
  return out
}

// پل ذخیره‌سازی دسکتاپ (Electron). در نسخه‌ی وب خالی است و همه‌چیز در localStorage می‌ماند.
function desktopStore() {
  if (typeof window === 'undefined') return null
  const bridge = window.cabinetDesktop
  return bridge && bridge.store ? bridge.store : null
}

export function isDesktopStore() {
  return Boolean(desktopStore())
}

// ------------------------------------------------- عکس‌ها: فایل جدا از JSON (دسکتاپ)
// عکس‌های کاربر (بافت چوب: woodImages و عکس‌های سند طرح: packImages) در نسخه‌ی دسکتاپ به‌جای
// dataURL داخل JSON، در پوشه‌ی images کنار فایل داده ذخیره می‌شوند و در JSON فقط شناسه می‌ماند:
// «w_<id>» برای کتابخانه‌ی چوب و «p_<هش>» برای عکس‌های سند. در حافظه همان شکل قبلی (dataURL)
// برمی‌گردد تا بقیه‌ی برنامه دست‌نخورده بماند. در نسخه‌ی وب همه‌چیز مثل قبل داخل JSON است.
function desktopImages() {
  if (typeof window === 'undefined') return null
  const bridge = window.cabinetDesktop
  return bridge && bridge.images ? bridge.images : null
}

const writtenImages = new Set()

// نام فایل پایدار برای عکس‌های بی‌شناسه (هش FNV-1a + طول) تا هر عکس یک بار نوشته شود
export function packImageId(url) {
  const text = String(url || '')
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return `p_${(h >>> 0).toString(36)}${text.length.toString(36)}`
}

export function dehydrateImages(data) {
  const images = desktopImages()
  if (!images) return data
  const out = { ...data }
  // بافت‌های چوب: شناسه‌ی خود رکورد، نام فایل است
  out.woodImages = (data.woodImages || []).map((w) => {
    if (!w || !w.data) return w
    const fileId = `w_${w.id}`
    if (!writtenImages.has(fileId)) {
      if (!images.write(fileId, w.data)) return w
      writtenImages.add(fileId)
    }
    const rest = { ...w }
    delete rest.data
    return rest
  })
  // عکس‌های سند تأیید طرح (iso/front)
  out.projects = (data.projects || []).map((p) => {
    if (!p || !p.packImages) return p
    const pack = {}
    Object.entries(p.packImages).forEach(([slot, value]) => {
      const text = String(value || '')
      if (!text.startsWith('data:')) {
        pack[slot] = text
        return
      }
      const fileId = packImageId(text)
      if (!writtenImages.has(fileId)) {
        if (!images.write(fileId, text)) {
          pack[slot] = text
          return
        }
        writtenImages.add(fileId)
      }
      pack[slot] = fileId
    })
    return { ...p, packImages: pack }
  })
  return out
}

// برگرداندن شناسه‌ها به dataURL (برای JSONهایی که با شناسه ذخیره شده‌اند؛ از جمله بکاپ خودکار)
export function hydrateImages(data) {
  const images = desktopImages()
  if (!images) return data
  const out = { ...data }
  out.woodImages = (data.woodImages || []).map((w) => {
    if (!w || w.data || !w.id) return w
    const url = images.read(`w_${w.id}`)
    return url ? { ...w, data: url } : w
  })
  out.projects = (data.projects || []).map((p) => {
    if (!p || !p.packImages) return p
    const pack = {}
    Object.entries(p.packImages).forEach(([slot, value]) => {
      const text = String(value || '')
      if (!text) pack[slot] = ''
      else if (text.startsWith('data:') || text.startsWith('http')) pack[slot] = text
      else pack[slot] = images.read(text) || ''
    })
    return { ...p, packImages: pack }
  })
  return out
}

export function loadData() {
  try {
    const bridge = desktopStore()
    if (bridge) {
      const res = bridge.readSync()
      if (res && res.json) return normalizeData(hydrateImages(JSON.parse(res.json)))
    }
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultData()
    return normalizeData(JSON.parse(raw))
  } catch {
    return createDefaultData()
  }
}

// ---------------------------------------------------------------- ذخیره‌سازی
// هر تغییر در localStorage نوشته می‌شود (سریع و برای نسخه‌ی وب کافی است) و در نسخه‌ی
// دسکتاپ بعد از ۵۰۰ میلی‌ثانیه سکون روی فایل هم نوشته می‌شود تا کش مرورگر داده را نبرد.
const SAVE_DELAY = 500
let saveTimer = null
let pendingJson = null
let lastSavedAt = null
let lastError = null
const statusListeners = new Set()

export function getSaveStatus() {
  return { savedAt: lastSavedAt, error: lastError, desktop: Boolean(desktopStore()), pending: pendingJson !== null }
}

function notifyStatus() {
  const status = getSaveStatus()
  statusListeners.forEach((listener) => {
    try {
      listener(status)
    } catch {
      // شنونده‌ی خراب نباید ذخیره‌سازی را متوقف کند
    }
  })
}

export function onSaveStatus(listener) {
  statusListeners.add(listener)
  return () => statusListeners.delete(listener)
}

function writeNow() {
  if (pendingJson === null) return
  const json = pendingJson
  pendingJson = null
  const bridge = desktopStore()
  if (!bridge) {
    lastSavedAt = new Date().toISOString()
    lastError = null
    notifyStatus()
    return
  }
  Promise.resolve(bridge.write(json))
    .then((res) => {
      if (res && res.ok) {
        lastSavedAt = res.savedAt || new Date().toISOString()
        lastError = null
      } else {
        lastError = (res && res.error) || 'ذخیره نشد'
      }
      notifyStatus()
    })
    .catch((err) => {
      lastError = String((err && err.message) || err)
      notifyStatus()
    })
}

export function saveData(data) {
  let json = ''
  try {
    // در دسکتاپ عکس‌ها اول به فایل منتقل می‌شوند و JSON فقط شناسه‌ی آن‌ها را می‌گیرد
    json = JSON.stringify(dehydrateImages(data))
    localStorage.setItem(STORAGE_KEY, json)
  } catch {
    // حافظه پر است؛ نسخه‌ی دسکتاپ فایل جدا دارد
  }
  pendingJson = json
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    writeNow()
  }, SAVE_DELAY)
}

// ذخیره‌ی فوری (Ctrl+S، خروجی گرفتن، بستن برنامه)
export function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  writeNow()
  return getSaveStatus()
}

// ذخیره‌سازی روی فایل (دسکتاپ)
export function desktopFilePath() {
  const bridge = desktopStore()
  if (!bridge) return ''
  try {
    const res = bridge.readSync()
    return (res && res.file) || ''
  } catch {
    return ''
  }
}

export function desktopBackupNow() {
  const bridge = desktopStore()
  return bridge ? bridge.backup() : Promise.resolve({ ok: false, error: 'فقط در نسخه‌ی دسکتاپ' })
}

export function desktopListBackups() {
  const bridge = desktopStore()
  return bridge ? bridge.list() : Promise.resolve({ ok: true, items: [] })
}

export function desktopRestoreBackup(name) {
  const bridge = desktopStore()
  return bridge ? bridge.restore(name) : Promise.resolve({ ok: false, error: 'فقط در نسخه‌ی دسکتاپ' })
}

export function desktopExportFile(json) {
  const bridge = desktopStore()
  return bridge ? bridge.exportFile(json) : Promise.resolve({ ok: false, error: 'فقط در نسخه‌ی دسکتاپ' })
}

export function desktopImportFile() {
  const bridge = desktopStore()
  return bridge ? bridge.importFile() : Promise.resolve({ ok: false, error: 'فقط در نسخه‌ی دسکتاپ' })
}

export function desktopReveal() {
  const bridge = desktopStore()
  return bridge ? bridge.reveal() : Promise.resolve({ ok: false })
}

// چاپ/PDF صفحه‌ی جاری. در دسکتاپ فایل PDF مستقیم ذخیره می‌شود؛ در وب پنجره‌ی چاپ مرورگر.
export async function savePagePdf({ name = 'cabinet-document', landscape = false } = {}) {
  if (typeof window !== 'undefined' && window.cabinetDesktop && window.cabinetDesktop.pdf) {
    return window.cabinetDesktop.pdf({ name, landscape })
  }
  window.print()
  return { ok: true, print: true }
}

// ---------------------------------------------------------------- پشتیبان
// فایل پشتیبان یک JSON خوانا با هدر است تا کاربر بداند از چه نسخه‌ای و چه تاریخی است.
export function serializeBackup(data) {
  return JSON.stringify(
    { app: 'architect-cabinet', version: 1, exportedAt: new Date().toISOString(), data },
    null,
    2,
  )
}

export function parseBackup(text) {
  const parsed = JSON.parse(String(text || ''))
  const raw = parsed && parsed.data ? parsed.data : parsed
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('این فایل پشتیبان معتبر نیست.')
  // فایل باید دست‌کم یکی از بخش‌های شناخته‌شده‌ی برنامه را داشته باشد
  const known = ['projects', 'customers', 'inventory', 'cutRules', 'presets', 'profile', 'moduleLibrary']
  if (!known.some((key) => key in raw)) throw new Error('این فایل پشتیبان مربوط به این برنامه نیست.')
  // اگر پشتیبان با شناسه‌ی عکس ذخیره شده باشد (بکاپ خودکار)، عکس‌ها از پوشه‌ی images خوانده می‌شوند
  const data = hydrateImages(normalizeData(raw))
  if (!Array.isArray(data.projects)) throw new Error('ساختار پروژه‌ها در فایل پیدا نشد.')
  return data
}

// دانلود فایل در نسخه‌ی وب (در دسکتاپ دیالوگ ذخیره‌ی خود برنامه استفاده می‌شود)
export function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

