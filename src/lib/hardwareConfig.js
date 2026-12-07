// پیکربندی یراق‌آلات. از موجودی انبار خوانده می‌شود و در محاسبه‌ی تعداد و هزینه استفاده می‌شود.

export const HARDWARE_ITEMS = [
  { id: 'hinge', name: 'لولا', unit: 'عدد' },
  { id: 'gas', name: 'جک گاز بالابر', unit: 'عدد' },
  { id: 'rail', name: 'ریل کشو (جفت)', unit: 'عدد' },
  { id: 'handle', name: 'دستگیره', unit: 'عدد' },
  { id: 'leveler', name: 'پایه‌ی تنظیم کابینت زمینی', unit: 'عدد' },
  { id: 'connector', name: 'رابط اتصال بدنه', unit: 'عدد' },
  { id: 'wallRail', name: 'ریل آویز کابینت هوایی', unit: 'متر' },
  { id: 'meter', name: 'یراق متری (محیط پروژه)', unit: 'متر' },
]

// قواعد تعداد. در موجودی انبار قابل ویرایش هستند.
export const DEFAULT_HARDWARE_RULES = {
  hingeHeightLimit: 1200, // mm: درب‌های بلندتر از این مقدار لولای بیشتری می‌گیرند
  hingesBelowLimit: 2,
  hingesAboveLimit: 3,
  handlesPerFront: 1,
  gasPerVerticalDoor: 2,
  hingesPerVerticalDoor: 2,
  railsPerDrawer: 1,
  levelersPerBase: 4,
  connectorsPerCarcass: 4,
}

export const DEFAULT_HARDWARE_PRICES = Object.fromEntries(HARDWARE_ITEMS.map((item) => [item.id, 0]))

export const DEFAULT_HARDWARE = {
  rules: { ...DEFAULT_HARDWARE_RULES },
  prices: { ...DEFAULT_HARDWARE_PRICES },
}
