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
  { id: 'base-cabinet', name: 'کابینت زمینی', height: 720, width: 600, depth: 560, hasFront: true, hasBack: true, icon: 'cabinetBase', group: CABINETS, kind: 'cabinet' },
  { id: 'wall-cabinet', name: 'کابینت هوایی', height: 720, width: 600, depth: 320, hasFront: true, hasBack: true, icon: 'cabinetWall', group: CABINETS, kind: 'cabinet' },
  { id: 'tall-cabinet', name: 'کمد ایستاده', height: 2100, width: 900, depth: 600, hasFront: true, hasBack: true, icon: 'cabinetTall', group: CABINETS, kind: 'cabinet' },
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
