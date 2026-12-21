// ماژول‌های از پیش تعریف‌شده. ابعاد بر حسب میلی‌متر است.
// height: ارتفاع، width: عرض، depth: عمق
// hasFront / hasBack: آیا این ماژول جلو و پشت دارد (در غیر این صورت فقط قابل‌رویت است)
// icon: کلید آیکون در `components/Icon.jsx` (لیست «افزودن ماژول» با آیکون نمایش داده می‌شود)
// group: دسته‌ی نمایش در لیست انتخاب ماژول
// kind: 'cabinet' از ورق ساخته می‌شود، 'appliance' لوازم خانگی با پیکر سه‌بعدی خودش، 'plain' فقط حجم ساده
const CABINETS = 'کابینت و بدنه'
const APPLIANCES = 'لوازم خانگی'
const SPACES = 'فضا و بازشو'

export const MODULE_GROUPS = [SPACES, CABINETS, APPLIANCES]

export const MODULES = [
  { id: 'window', name: 'پنجره', height: 1200, width: 1200, depth: 0, hasFront: false, hasBack: false, note: 'ارتفاع از کف ۹۰۰', icon: 'window', group: SPACES, kind: 'plain' },
  { id: 'island', name: 'جزیره', height: 900, width: 1200, depth: 900, hasFront: true, hasBack: true, note: 'با «عقب‌نشینی از دیوار» وسط اتاق می‌نشیند', icon: 'island', group: CABINETS, kind: 'cabinet' },
  { id: 'tv-wall', name: 'تی‌وی وال', height: 2400, width: 2400, depth: 400, hasFront: true, hasBack: true, icon: 'tv', group: CABINETS, kind: 'cabinet' },
  { id: 'wardrobe-wall', name: 'کمد دیواری', height: 2400, width: 1200, depth: 600, hasFront: true, hasBack: true, icon: 'wardrobe', group: CABINETS, kind: 'cabinet' },
  // باکس‌ها: بدنه‌ی ورقی بدون درب که یک لوازم خانگی داخلشان می‌نشیند (`inserts` = گزینه‌های «لوازم داخل باکس»)
  {
    id: 'fridge-box',
    name: 'باکس یخچال',
    height: 1800,
    width: 600,
    depth: 600,
    hasFront: false,
    hasBack: false,
    note: 'کف ندارد؛ یخچال روی زمین داخل آن می‌نشیند',
    icon: 'fridgeBox',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['single-fridge', 'twin-fridge', 'side-by-side-fridge'],
  },
  // همان باکس یخچال (کف و پشت و طبقه ندارد) به‌اضافه‌ی قاب نمای MDF سه‌طرفه جلوی باکس
  {
    id: 'fridge-box-frame',
    name: 'باکس یخچال با قاب',
    height: 1800,
    width: 600,
    depth: 600,
    hasFront: false,
    hasBack: false,
    note: 'باکس یخچال + قاب نمای MDF سه‌طرفه (چپ، بالا، راست) با فارسی‌بر ۴۵°؛ نوار قاب ۵۰mm (۳۴mm روی لبه‌ی ورق و مهار + ۱۶mm بیرون کادر باکس)، ۵۰mm جلوی لبه‌ی باکس روی سه تکه‌ی مهار داخلی',
    icon: 'fridgeFrame',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['single-fridge', 'twin-fridge', 'side-by-side-fridge'],
  },
  {
    id: 'oven-box',
    name: 'باکس فر',
    height: 600,
    width: 600,
    depth: 560,
    hasFront: false,
    hasBack: false,
    note: 'فر توکار یا ماکروویو داخل آن نصب می‌شود',
    icon: 'ovenBox',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['oven', 'microwave'],
  },
  // ماژول‌های باکس فر روی کابینت زمینی: بدون سقف و پشت؛ عمق و عقب‌نشینی از کابینت زمینی زیرشان
  // (عمق = عمق کابینت − ۱۰۰ و جلو هم‌تراز جلوی کابینت) و صفحه‌ی کابینتی زیرشان بریده می‌شود.
  {
    id: 'oven-microwave-box',
    name: 'ماژول باکس فر و مایکروفر',
    height: 1120,
    width: 650,
    depth: 460,
    hasFront: false,
    hasBack: false,
    note: 'روی کابینت زمینی می‌نشیند؛ دو طبقه: پایین کف + دو بغل، بالا بدون کف با دو قید (جلو و عقب) برای ماکروویو و دو قید بالا؛ بدون سقف و پشت',
    icon: 'ovenMicrowaveBox',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['oven'],
    insertsTop: ['microwave'],
  },
  {
    id: 'oven-tower-box',
    name: 'ماژول باکس فر',
    height: 730,
    width: 650,
    depth: 460,
    hasFront: false,
    hasBack: false,
    note: 'روی کابینت زمینی می‌نشیند؛ یک طبقه: کف + دو بغل + دو قید بالا (جلو و عقب)؛ بدون سقف و پشت',
    icon: 'ovenTowerBox',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['oven'],
  },
  {
    id: 'dishwasher-box',
    name: 'باکس ظرفشویی',
    height: 820,
    width: 600,
    depth: 560,
    hasFront: false,
    hasBack: false,
    note: 'بین دو کابینت زمینی؛ بدنه و کف ندارد',
    icon: 'dishwasherBox',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['dishwasher'],
  },
  {
    id: 'washing-machine-box',
    name: 'باکس ماشین لباسشویی',
    height: 850,
    width: 600,
    depth: 620,
    hasFront: false,
    hasBack: false,
    note: 'بین دو کابینت زمینی؛ بغل و سقف و کف ندارد',
    icon: 'washerBox',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['washing-machine'],
  },
  // ورق اضافه‌ی هم‌جهت بغل یونیت: یک تکه چوب ۱۶mm ایستاده (ضخامت در امتداد دیوار) برای جاهایی که
  // در دید است و باید یکدست دیده شود؛ عرض ثابت ۱۶ و عمق و ارتفاع قابل تغییرند.
  {
    id: 'extra-panel',
    name: 'بدنه اضافه',
    height: 720,
    width: 16,
    depth: 560,
    hasFront: false,
    hasBack: false,
    note: 'یک ورق ۱۶mm ایستاده هم‌جهت بغل یونیت (ضخامت در امتداد دیوار)؛ عرض ثابت ۱۶، عمق و ارتفاع قابل تغییر',
    icon: 'extraPanel',
    group: CABINETS,
    kind: 'cabinet',
  },
  { id: 'base-cabinet', name: 'کابینت زمینی', height: 720, width: 600, depth: 560, hasFront: true, hasBack: true, icon: 'cabinetBase', group: CABINETS, kind: 'cabinet' },
  { id: 'wall-cabinet', name: 'کابینت هوایی', height: 720, width: 600, depth: 320, hasFront: true, hasBack: true, icon: 'cabinetWall', group: CABINETS, kind: 'cabinet' },
  { id: 'tall-cabinet', name: 'کمد ایستاده', height: 2100, width: 900, depth: 600, hasFront: true, hasBack: true, icon: 'cabinetTall', group: CABINETS, kind: 'cabinet' },
  // «کافی بار»: یونیت ایستاده‌ی مخصوص قهوه با موتور کامل کابینت (طبقه/درب/کشو/قفسه).
  // طبقه‌های پایین کشو/درب و یکی از طبقه‌ها (که با `floor.coffee` علامت می‌خورد) نیچ کافی بار است؛
  // نیچ می‌تواند باز باشد یا درب‌دار (درب بالابر با لولا عمودی = کافی بار مخفی). قهوه‌ساز/آسیاب
  // داخل همان نیچ با ابعاد واقعی خودش می‌نشیند (`inserts`).
  {
    id: 'coffee-bar',
    name: 'کافی بار',
    height: 1600,
    width: 800,
    depth: 560,
    hasFront: true,
    hasBack: true,
    note: 'یونیت کافی بار: طبقه‌های پایین کشو/درب و نیچ قهوه‌ساز در طبقه‌ی بالایی؛ در «طبقات و درب» طبقه‌ی نیچ را باز، درب‌دار یا درب بالابر کنید و «نیچ کافی بار» را علامت بزنید؛ قهوه‌ساز/آسیاب/ماکروویو داخل همان نیچ می‌نشیند',
    icon: 'coffeeBar',
    group: CABINETS,
    kind: 'cabinet',
    inserts: ['coffee-machine', 'coffee-grinder', 'microwave'],
  },
  { id: 'single-fridge', name: 'یخچال فریزر تک', note: 'یخچال بالا، فریزر پایین', height: 1800, width: 700, depth: 650, hasFront: true, hasBack: true, icon: 'fridgeSingle', group: APPLIANCES, kind: 'appliance' },
  { id: 'twin-fridge', name: 'یخچال فریزر دوقلو', height: 1800, width: 900, depth: 700, hasFront: true, hasBack: true, icon: 'fridgeTwin', group: APPLIANCES, kind: 'appliance' },
  { id: 'side-by-side-fridge', name: 'یخچال ساید‌بای‌ساید', height: 1800, width: 900, depth: 650, hasFront: true, hasBack: true, icon: 'fridgeSide', group: APPLIANCES, kind: 'appliance' },
  { id: 'dishwasher', name: 'ماشین ظرفشویی', height: 820, width: 600, depth: 600, hasFront: true, hasBack: true, icon: 'dishwasher', group: APPLIANCES, kind: 'appliance' },
  { id: 'washing-machine', name: 'ماشین لباسشویی', height: 850, width: 600, depth: 600, hasFront: true, hasBack: true, icon: 'washer', group: APPLIANCES, kind: 'appliance' },
  { id: 'standing-stove', name: 'گاز ایستاده', height: 850, width: 600, depth: 600, hasFront: true, hasBack: true, icon: 'stove', group: APPLIANCES, kind: 'appliance' },
  { id: 'countertop-stove', name: 'گاز رومیزی', height: 120, width: 600, depth: 520, hasFront: true, hasBack: true, icon: 'hob', group: APPLIANCES, kind: 'appliance' },
  { id: 'sink', name: 'سینک', height: 200, width: 800, depth: 500, hasFront: true, hasBack: true, icon: 'sink', group: APPLIANCES, kind: 'appliance' },
  { id: 'hood', name: 'هود', height: 500, width: 600, depth: 500, hasFront: true, hasBack: true, icon: 'hood', group: APPLIANCES, kind: 'appliance' },
  { id: 'microwave', name: 'ماکروویو', height: 300, width: 500, depth: 380, hasFront: true, hasBack: true, note: 'روی صفحه‌ی کابینت (۹۰۰) یا داخل باکس فر', icon: 'microwave', group: APPLIANCES, kind: 'appliance' },
  { id: 'oven', name: 'فر توکار', height: 600, width: 600, depth: 560, hasFront: true, hasBack: true, note: 'ارتفاع از کف ۶۰۰', icon: 'oven', group: APPLIANCES, kind: 'appliance' },
  { id: 'coffee-machine', name: 'اسپرسوساز', height: 400, width: 350, depth: 380, hasFront: true, hasBack: true, note: 'داخل نیچ کافی بار یا روی صفحه‌ی کابینت (۹۰۰)', icon: 'coffeeMachine', group: APPLIANCES, kind: 'appliance' },
  { id: 'coffee-grinder', name: 'آسیاب قهوه', height: 350, width: 180, depth: 250, hasFront: true, hasBack: true, note: 'داخل نیچ کافی بار یا روی صفحه‌ی کابینت (۹۰۰)', icon: 'coffeeGrinder', group: APPLIANCES, kind: 'appliance' },
]

export function moduleById(id) {
  return MODULES.find((m) => m.id === id) || null
}

// ماژول‌های لوازم خانگی که در نمای سه‌بعدی پیکر اختصاصی دارند
export const APPLIANCE_MODULE_IDS = MODULES.filter((m) => m.kind === 'appliance').map((m) => m.id)

export function isApplianceModule(id) {
  return APPLIANCE_MODULE_IDS.includes(id)
}

// باکس‌هایی که یک لوازم خانگی داخلشان می‌نشیند («باکس یخچال»، «باکس فر»، «باکس ظرفشویی»).
// لوازم داخل باکس Placement جداگانه نمی‌گیرد؛ فقط پیکر سه‌بعدی و خط‌چین دوبعدی داخل خود باکس رسم می‌شود.
export function boxInsertOptions(moduleId) {
  const box = MODULES.find((m) => m.id === moduleId)
  if (!box || !Array.isArray(box.inserts)) return []
  return box.inserts.map((id) => moduleById(id)).filter(Boolean)
}

// آیا این ماژول باکس است (جایی برای گذاشتن لوازم)؟
export function isBoxModule(moduleId) {
  return boxInsertOptions(moduleId).length > 0
}

// تعریف لوازمِ داخل یک Placement باکس؛ خالی اگر باکس خالی باشد
export function boxInsertDef(placement) {
  if (!placement || !placement.insert) return null
  const def = moduleById(placement.insert)
  if (!def) return null
  return boxInsertOptions(placement.moduleId).some((m) => m.id === def.id) ? def : null
}

// گزینه‌های «لوازم طبقه‌ی بالا» (ماکروویو در ماژول باکس فر و مایکروفر)؛ برای بقیه‌ی ماژول‌ها خالی
export function boxInsertTopOptions(moduleId) {
  const box = MODULES.find((m) => m.id === moduleId)
  if (!box || !Array.isArray(box.insertsTop)) return []
  return box.insertsTop.map((id) => moduleById(id)).filter(Boolean)
}

// تعریف لوازمِ طبقه‌ی بالای ماژول دوطبقه؛ خالی اگر انتخاب نشده باشد
export function boxInsertTopDef(placement) {
  if (!placement || !placement.insertTop) return null
  const def = moduleById(placement.insertTop)
  if (!def) return null
  return boxInsertTopOptions(placement.moduleId).some((m) => m.id === def.id) ? def : null
}
