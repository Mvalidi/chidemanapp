import Icon from './Icon.jsx'
import { num } from '../lib/format.js'

// پروفایل کارگاه: استانداردهای ثابت کارگاه که در هر پروژه‌ی جدید اعمال می‌شود.
// با یک دکمه می‌شود همین استانداردها را روی تنظیمات فعلی (قوانین برش، درز، قید) هم نشاند.
export default function WorkshopProfile({ profile, onChange, gaps, ties, cutRules, onApply, projectCount }) {
  function set(key, raw, numOnly = true) {
    const value = numOnly ? Math.max(0, Number(raw) || 0) : raw
    onChange({ ...profile, [key]: value })
  }

  function applyNow() {
    onApply({
      cutRules: { ...cutRules, sheetLength: profile.sheetLength, sheetWidth: profile.sheetWidth },
      gaps: { ...gaps, door: profile.gapDoor, drawer: profile.gapDrawer },
      ties: { ...ties, enabled: profile.tieEnabled, width: profile.tieWidth, thickness: profile.tieThickness },
    })
  }

  return (
    <section>
      <h2>پروفایل کارگاه</h2>
      <p className="hint">
        این اعداد، استاندارد ثابت کارگاه شما هستند: هر پروژه‌ی جدیدی که از بخش «مشتریان» ساخته شود، ارتفاع اتاق، پاخور و تاج را
        از همین‌جا می‌گیرد و لازم نیست هر بار تکرار شوند. با «اعمال روی تنظیمات» همین اعداد روی قوانین برش، درز و قید فعلی هم
        می‌نشیند (برای {num(projectCount)} پروژه‌ی موجود).
      </p>

      <div className="card form-grid">
        <label>
          نام کارگاه (روی سند و برچسب‌ها چاپ می‌شود)
          <input
            value={profile.name || ''}
            onChange={(e) => set('name', e.target.value, false)}
            placeholder="مثلاً کابینت‌سازی نمونه"
          />
        </label>
        <label>
          ارتفاع پیش‌فرض اتاق (mm)
          <input type="number" min="0" value={profile.roomHeight} onChange={(e) => set('roomHeight', e.target.value)} />
        </label>
        <label>
          ارتفاع پاخور (mm)
          <input type="number" min="0" value={profile.plinth} onChange={(e) => set('plinth', e.target.value)} />
        </label>
        <label>
          ارتفاع تاج کابینت هوایی (mm)
          <input type="number" min="0" value={profile.crown} onChange={(e) => set('crown', e.target.value)} />
        </label>
        <label>
          عمق پیش‌فرض کابینت زمینی (mm)
          <input type="number" min="0" value={profile.defaultDepth} onChange={(e) => set('defaultDepth', e.target.value)} />
        </label>
        <label>
          طول ورق (mm)
          <input type="number" min="0" value={profile.sheetLength} onChange={(e) => set('sheetLength', e.target.value)} />
        </label>
        <label>
          عرض ورق (mm)
          <input type="number" min="0" value={profile.sheetWidth} onChange={(e) => set('sheetWidth', e.target.value)} />
        </label>
        <label>
          درز درب‌ها (mm)
          <input type="number" min="0" value={profile.gapDoor} onChange={(e) => set('gapDoor', e.target.value)} />
        </label>
        <label>
          درز کشوها (mm)
          <input type="number" min="0" value={profile.gapDrawer} onChange={(e) => set('gapDrawer', e.target.value)} />
        </label>
        <label>
          عرض قید (mm)
          <input type="number" min="0" value={profile.tieWidth} onChange={(e) => set('tieWidth', e.target.value)} />
        </label>
        <label>
          ضخامت قید (mm)
          <input type="number" min="0" value={profile.tieThickness} onChange={(e) => set('tieThickness', e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={profile.tieEnabled !== false} onChange={(e) => set('tieEnabled', e.target.checked, false)} />
          قید در کابینت‌های زمینی محاسبه شود
        </label>
      </div>

      <div className="actions">
        <button type="button" className="primary" onClick={applyNow}>
          <Icon name="check" size={15} />
          اعمال روی تنظیمات فعلی
        </button>
      </div>
      <p className="hint">
        ارتفاع اتاق، پاخور و تاج فقط روی <b>پروژه‌های جدید</b> اثر می‌گذارد؛ پروژه‌های موجود را از بخش «طراحی چیدمان» می‌شود
        عوض کرد تا طرح‌های قبلی دست‌نخورده بمانند.
      </p>
    </section>
  )
}
