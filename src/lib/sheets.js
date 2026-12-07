import { DEFAULT_CUT_RULES } from './storage.js'
import { MATERIAL_ORDER } from './nesting.js'

// گزینه‌های جهت رگه: برای ورق (جهت رگه‌ی ورق) و برای قطعه (رگه‌ی قطعه)
export const GRAIN_OPTIONS = [
  { id: 'length', label: 'طولی' },
  { id: 'width', label: 'عرضی' },
  { id: 'none', label: 'آزاد' },
]

export const DEFAULT_SHEET_COLOR = '#d6b98c'

export function grainLabel(id) {
  return (GRAIN_OPTIONS.find((g) => g.id === id) || GRAIN_OPTIONS[2]).label
}

// تنظیمات برش هر نوع ورق: ابعاد از ورق انتخاب‌شده در انبار، وگرنه از «قوانین برش».
// طرح‌دار بودن و جهت رگه هم از همان ورق می‌آید.
export function sheetSettings(sheet, cutRules = DEFAULT_CUT_RULES) {
  return {
    sheetId: sheet ? sheet.id : null,
    name: sheet ? sheet.name : null,
    color: sheet && sheet.color ? sheet.color : null,
    length: sheet ? sheet.length : cutRules.sheetLength,
    width: sheet ? sheet.width : cutRules.sheetWidth,
    kerf: cutRules.kerf,
    wasteMargin: cutRules.wasteMargin,
    // حداقل عرض نوار قابل برش (گیره‌ی اره) و حداقل ابعاد باقیمانده‌ی قابل نگهداری
    minStrip: Number(cutRules.minStrip) || 0,
    offcutMin: Math.max(0, Number(cutRules.offcutMin) || 0),
    // قیمت هر ورق کامل در موجودی انبار؛ پیش‌فاکتور پیش‌فرض را از همین می‌خواند
    unitPrice: sheet ? Number(sheet.unitPrice) || 0 : 0,
    patterned: sheet ? Boolean(sheet.patterned) : false,
    grain: sheet && sheet.grain === 'width' ? 'width' : 'length',
  }
}

// { byMaterial: ورق پیش‌فرض پروژه برای هر نوع، bySheet: تنظیمات هر ورق انبار (برای ورق اختصاصی ماژول) }
// ورق پشت، اگر در پروژه انتخاب نشده باشد، همان ورق بدنه است.
export function buildSheetMap(inventory, sheetIds, cutRules = DEFAULT_CUT_RULES) {
  const ids = sheetIds || {}
  const byMaterial = {}
  MATERIAL_ORDER.forEach((material) => {
    const id = ids[material] || (material === 'back' ? ids.body : null)
    byMaterial[material] = sheetSettings(inventory.find((s) => s.id === id), cutRules)
  })
  const bySheet = {}
  inventory.forEach((s) => {
    bySheet[s.id] = sheetSettings(s, cutRules)
  })
  return { byMaterial, bySheet }
}
