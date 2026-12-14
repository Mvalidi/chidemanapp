import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_BODY_THICKNESS } from '../lib/parts.js'
import { MODULES, MODULE_GROUPS, boxInsertOptions } from '../lib/modules.js'
import { createId } from '../lib/storage.js'
import { wallsOf, getModuleDefaults, validatePlacement, suggestPlacement, getDefaultElevation, findFreeSpot, isFromRight, crownBands, stackedCandidate, isBuiltModule, adjacentSpans, fitBoxToInsert, wallBlockedSpans, wallFillers, SURFACE_APPLIANCE_IDS, SURFACE_APPLIANCE_RIM, surfaceRimOf } from '../lib/layout.js'
import LayoutPreview from './LayoutPreview.jsx'
import ModuleTable from './ModuleTable.jsx'
import CabinetFloors from './CabinetFloors.jsx'
import ModuleSheets from './ModuleSheets.jsx'
import BlindCorner from './BlindCorner.jsx'
import CurveSettings from './CurveSettings.jsx'
import { isCabinetModule, createFloor } from '../lib/cabinet.js'
import { DEFAULT_GAPS, DEFAULT_HANDLE_PROFILE } from '../lib/storage.js'
import { applyTemplate } from '../lib/templates.js'
import PresetGallery from './PresetGallery.jsx'
import RoomEditor from './RoomEditor.jsx'
import Checklist from './Checklist.jsx'
import ModuleLibrary from './ModuleLibrary.jsx'
import { num } from '../lib/format.js'
import Icon from './Icon.jsx'

// برچسب کوتاه فیلدها: فرم دو ستونی است، پس برچسب‌ها باید در نیم‌عرض جا شوند
const FIELD_LABELS = {
  offset: 'فاصله از دیوار (mm)',
  elevation: 'از کف (mm)',
  width: 'عرض (mm)',
  height: 'ارتفاع (mm)',
  depth: 'عمق (mm)',
  setback: 'عقب‌نشینی از دیوار (mm)',
}

// برچسب فاصله‌ی افقی: روی دیوار راست، فاصله از سمت راست حساب می‌شود
function fieldLabel(field, wall) {
  if (field === 'offset' && isFromRight(wall)) return 'فاصله از دیوار راست (mm)'
  return FIELD_LABELS[field]
}

// مقادیر فرم برای یک ماژول جدید، با موقعیت پیشنهادی خودکار
function formFor(layout, placements, wall, base) {
  const spot = suggestPlacement(layout, placements, wall, base)
  return {
    values: {
      width: String(num(base.width)),
      height: String(num(base.height)),
      depth: String(num(base.depth)),
      offset: String(num(spot ? spot.offset : 0)),
      elevation: String(num(spot ? spot.elevation : getDefaultElevation(base.id))),
      setback: '0',
    },
    noRoom: !spot,
  }
}

// ساختن یک Placement از ردیف کتابخانه‌ی ماژول‌ها (بدون فرم) — برای افزودن با یک کلیک
function placementFromLibrary(layout, item, wall) {
  const def = getModuleDefaults(item.moduleId)
  const elevation = Number.isFinite(Number(item.elevation)) ? Number(item.elevation) : getDefaultElevation(item.moduleId)
  // شناسه‌ی ردیف کتابخانه را با شناسه‌ی ماژول قاطی نمی‌کنیم؛ پیشنهاد جا با شناسه‌ی ماژول حساب می‌شود
  const offset = findFreeSpot(layout, {
    moduleId: item.moduleId,
    wall,
    width: item.width,
    height: item.height,
    depth: item.depth,
    elevation,
  })
  const placement = {
    id: createId(),
    moduleId: item.moduleId,
    name: item.name || def.name,
    wall,
    width: item.width,
    height: item.height,
    depth: item.depth,
    offset: offset === null ? 0 : offset,
    elevation,
    setback: Math.max(0, Number(item.setback) || 0),
    insert: item.insert || undefined,
    hasFront: item.hasFront ?? def.hasFront,
    hasBack: item.hasBack ?? def.hasBack,
    floors: item.floors
      ? JSON.parse(JSON.stringify(item.floors))
      : isCabinetModule(item.moduleId)
        ? [createFloor(item.depth)]
        : undefined,
    blindCorner: item.blindCorner,
    blindSide: item.blindSide,
    blindWidth: item.blindWidth,
    // حاشیه‌ی نشیمن ذخیره‌شده در کتابخانه‌ی ماژول (برای سینک/گاز)
    surfaceRim: item.surfaceRim,
    // انتخاب «دستگیره‌ی مخفی برای همه» در همین پروژه برای ماژول تازه هم اعمال می‌شود
    handleType: layout.handleAll && isCabinetModule(item.moduleId) ? 'hidden-l' : undefined,
  }
  return { placement, spot: offset }
}

export default function Layout({
  layout,
  onChange,
  bodyThickness = DEFAULT_BODY_THICKNESS,
  focusRequest = null,
  onFocusHandled = () => {},
  hardwareMarks = [],
  inventory = [],
  defaultSheetNames = {},
  gaps = DEFAULT_GAPS,
  handleProfile = DEFAULT_HANDLE_PROFILE,
  showHardware = true,
  onToggleHardware = () => {},
  onReplaceLayout = null,
  presets = [],
  onSavePreset = () => {},
  onDeletePreset = () => {},
  moduleLibrary = [],
  onLibraryChange = () => {},
  showDimensions = true,
  onToggleDimensions = () => {},
}) {
  const [wall, setWall] = useState('front')
  // پیش‌فرض پرکاربردترین ماژول؛ دسته‌ی انتخاب ماژول هم از همان گرفته می‌شود
  const [moduleId, setModuleId] = useState('base-cabinet')
  const [moduleGroup, setModuleGroup] = useState(() => getModuleDefaults('base-cabinet').group)
  const blockedSpans = useMemo(() => wallBlockedSpans(layout, wall), [layout, wall])
  const adjacentWallSpans = useMemo(() => adjacentSpans(layout, wall), [layout, wall])
  // پرکن‌های شکاف کنج روی همین دیوار (نمای دوبعدی)
  const wallFillerRuns = useMemo(() => wallFillers(layout, wall), [layout, wall])
  const [form, setForm] = useState(() => formFor(layout, layout.placements, 'front', getModuleDefaults('base-cabinet')).values)
  // لوازم داخل باکس (یخچال/فر/ظرفشویی)؛ خالی یعنی باکس خالی است
  const [insert, setInsert] = useState('')
  // حاشیه‌ی نشیمن سینک/گاز روی صفحه‌ی کابینتی (mm)؛ پیش‌فرض ۲۰ از SURFACE_APPLIANCE_RIM
  const [surfaceRim, setSurfaceRim] = useState(String(SURFACE_APPLIANCE_RIM))
  const [editingId, setEditingId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState('')
  const [stackError, setStackError] = useState('')
  const [stackNote, setStackNote] = useState('')

  const wallPlacements = layout.placements.filter((p) => p.wall === wall)
  const base = getModuleDefaults(moduleId)
  // اگر ماژول انتخاب‌شده باکس باشد، گزینه‌های «لوازم داخل باکس» نشان داده می‌شود
  const insertOptions = boxInsertOptions(moduleId)
  const editing = editingId ? layout.placements.find((p) => p.id === editingId) || null : null

  // اگر دیوار انتخاب‌شده در اتاق ترسیم‌شده نباشد (اتاق تازه کشیده شد) اولین دیوار انتخاب می‌شود
  const wallIds = wallsOf(layout).map((w) => w.id).join('|')
  useEffect(() => {
    const list = wallIds ? wallIds.split('|') : []
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (list.length && !list.includes(wall)) setWall(list[0])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallIds])

  // درخواست «ویرایش در طراحی» از نمای سه‌بعدی: دیوار و ماژول را انتخاب و فرم ویرایش را باز می‌کند
  // فقط وقتی درخواست جدید رسید اجرا می‌شود؛ وضعیت فرم با همان درخواست تنظیم می‌شود
  useEffect(() => {
    if (!focusRequest) return
    const target = layout.placements.find((p) => p.id === focusRequest.id)
    onFocusHandled()
    if (!target) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWall(target.wall)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    startEdit(target)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest])

  function update(patch) {
    onChange({ ...layout, ...patch })
  }

  function resetForm(nextModuleId = moduleId, nextWall = wall, placements = layout.placements) {
    const next = formFor(layout, placements, nextWall, getModuleDefaults(nextModuleId))
    setEditingId(null)
    setInsert('')
    setSurfaceRim(String(SURFACE_APPLIANCE_RIM))
    setError(next.noRoom ? 'روی این دیوار جای خالی برای این ماژول نیست. فاصله یا ابعاد را دستی تنظیم کنید.' : '')
    setForm(next.values)
  }

  // انتخاب لوازم داخل باکس: ابعاد باکس خودکار به اندازه‌ی همان لوازم (+دو بغل و سقف) تنظیم می‌شود
  // و بعد از آن هم قابل ویرایش دستی است
  function changeInsert(id) {
    setInsert(id)
    const def = id ? getModuleDefaults(id) : null
    if (!def) return
    const fit = fitBoxToInsert(def, bodyThickness)
    setForm((prev) => ({ ...prev, width: String(fit.width), height: String(fit.height), depth: String(fit.depth) }))
  }

  function changeWall(id) {
    setWall(id)
    setSelectedId(null)
    resetForm(moduleId, id)
  }

  // اعمال یک الگوی آماده (از گالری الگوها) روی همین پروژه
  function usePreset(snapshot) {
    const next = applyTemplate(layout, snapshot)
    // گزینه‌ی «دستگیره‌ی مخفی برای همه» روی ماژول‌های الگو هم اعمال می‌شود
    if (next.handleAll) {
      next.placements = next.placements.map((p) => (isCabinetModule(p.moduleId) ? { ...p, handleType: 'hidden-l' } : p))
    }
    setSelectedId(null)
    setEditingId(null)
    setStackError('')
    setStackNote('')
    setError('')
    ;(onReplaceLayout || onChange)(next)
    setWall('front')
  }

  // افزودن یک ماژول از کتابخانه‌ی کارگاه روی دیوار جاری
  function placeFromLibrary(item) {
    const { placement, spot } = placementFromLibrary(layout, item, wall)
    if (spot === null) {
      setError('روی این دیوار جای خالی برای این ماژول نیست؛ فاصله یا ابعاد را دستی تنظیم کنید.')
      return
    }
    const problem = validatePlacement(placement, layout, null, { blockedSpans, adjacentSpans: adjacentWallSpans })
    if (problem) {
      setError(problem)
      return
    }
    update({ placements: [...layout.placements, placement] })
    setSelectedId(placement.id)
    setError('')
  }

  // از چک‌لیست به ماژول مربوطه برو و فرم ویرایشش را باز کن
  function focusModule(id) {
    const target = layout.placements.find((p) => p.id === id)
    if (!target) return
    setWall(target.wall)
    startEdit(target)
  }

  // دستگیره‌ی مخفی برای کل پروژه: نوع دستگیره‌ی همه‌ی کابینت‌های زمینی و هوایی یک‌جا عوض می‌شود.
  // بعد از این هم می‌شود برای یک کابینت خاص از فرم «طبقات و درب» استثنا گذاشت.
  function setHandleAll(on) {
    const placements = layout.placements.map((p) =>
      isCabinetModule(p.moduleId) ? { ...p, handleType: on ? 'hidden-l' : undefined } : p,
    )
    update({ handleAll: Boolean(on), placements })
  }

  function handleSave(event) {
    event.preventDefault()
    const previous = editingId ? layout.placements.find((p) => p.id === editingId) : null
    const candidate = {
      id: editingId || createId(),
      moduleId: base.id,
      name: base.name,
      wall,
      offset: Number(form.offset),
      elevation: Number(form.elevation),
      width: Number(form.width),
      height: Number(form.height),
      depth: Number(form.depth),
      // عقب‌نشینی از دیوار: جزیره و تی‌وی وال را وسط اتاق می‌نشاند
      setback: Number(form.setback) || 0,
      // حاشیه‌ی نشیمن سینک/گاز روی صفحه‌ی کابینتی (فقط همین دو ماژول)
      surfaceRim: SURFACE_APPLIANCE_IDS.includes(base.id)
        ? Math.max(0, Number(surfaceRim) || SURFACE_APPLIANCE_RIM)
        : previous
          ? previous.surfaceRim
          : undefined,
      // لوازم داخل باکس (یخچال/فر/ظرفشویی)؛ قطعه‌ی ورقی جدا ندارد
      insert: insert || undefined,
      hasFront: base.hasFront,
      hasBack: base.hasBack,
      // طبقات کابینت: هنگام ویرایش ابعاد حفظ می‌شوند و برای ماژول تازه یک طبقه‌ی درب‌دار
      // بدون قفسه ساخته می‌شود تا تعداد فضاها با تعداد طبقات واردشده یکی باشد
      floors:
        previous && previous.floors
          ? previous.floors
          : isCabinetModule(base.id)
            ? [createFloor(Number(form.depth) || Number(base.depth) || 1)]
            : undefined,
      doorCount: previous && previous.doorCount ? previous.doorCount : undefined,
      // نوع دستگیره: انتخاب «مخفی برای همه» پروژه بر فرم ویرایش اولویت دارد، وگرنه مقدار قبلی می‌ماند
      handleType: layout.handleAll && isCabinetModule(base.id) ? 'hidden-l' : previous ? previous.handleType : undefined,
      // ورق‌های اختصاصی ماژول هنگام ویرایش ابعاد حفظ می‌شوند
      bodySheetId: previous ? previous.bodySheetId : undefined,
      facadeSheetId: previous ? previous.facadeSheetId : undefined,
      backSheetId: previous ? previous.backSheetId : undefined,
      // کنج کور هنگام ویرایش ابعاد حفظ می‌شود
      blindCorner: previous ? previous.blindCorner : undefined,
      blindSide: previous ? previous.blindSide : undefined,
      blindWidth: previous ? previous.blindWidth : undefined,
      // خمیدگی و کنج گرد هنگام ویرایش ابعاد حفظ می‌شوند
      curved: previous ? previous.curved : undefined,
      curveSide: previous ? previous.curveSide : undefined,
      curveRadius: previous ? previous.curveRadius : undefined,
      curveAngle: previous ? previous.curveAngle : undefined,
      roundedCorner: previous ? previous.roundedCorner : undefined,
      cornerSide: previous ? previous.cornerSide : undefined,
      cornerRadius: previous ? previous.cornerRadius : undefined,
      cornerAngle: previous ? previous.cornerAngle : undefined,
    }
    if (Object.values(candidate).some((v) => typeof v === 'number' && !Number.isFinite(v))) {
      return setError('همه‌ی مقادیر باید عدد باشند.')
    }
    const problem = validatePlacement(candidate, layout, editingId, { blockedSpans, adjacentSpans: adjacentWallSpans })
    if (problem) return setError(problem)

    const placements = editingId
      ? layout.placements.map((p) => (p.id === editingId ? candidate : p))
      : [...layout.placements, candidate]
    update({ placements })
    setSelectedId(candidate.id)
    resetForm(moduleId, wall, placements)
  }

  // جابه‌جایی/تغییر عرض با کشیدن روی نقشه‌ی دوبعدی: فقط در پایان درگ یک بار ذخیره می‌شود
  function movePlacement(id, patch) {
    const target = layout.placements.find((p) => p.id === id)
    if (!target) return
    const candidate = { ...target, ...patch }
    if (validatePlacement(candidate, layout, id, { blockedSpans, adjacentSpans: adjacentWallSpans })) return
    setSelectedId(id)
    // اگر فرم ویرایش همین ماژول باز است، اعداد فرم هم با درگ هم‌گام شوند
    if (editingId === id) {
      setForm({
        offset: String(num(candidate.offset)),
        elevation: String(num(candidate.elevation)),
        width: String(num(candidate.width)),
        height: String(num(candidate.height)),
        depth: String(num(candidate.depth)),
      })
    }
    update({ placements: layout.placements.map((p) => (p.id === id ? candidate : p)) })
  }

  // تغییر ورق‌های اختصاصی یک ماژول
  function updateSheets(id, patch) {
    update({ placements: layout.placements.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  }

  // ورق‌های همین ماژول روی همه‌ی ماژول‌های ساخته‌شده‌ی همان دیوار کپی می‌شود
  function applySheetsToWall(source) {
    const sheets = {
      bodySheetId: source.bodySheetId || '',
      facadeSheetId: source.facadeSheetId || '',
      backSheetId: source.backSheetId || '',
    }
    update({
      placements: layout.placements.map((p) => (p.wall === source.wall && isBuiltModule(p.moduleId) ? { ...p, ...sheets } : p)),
    })
  }

  function startEdit(p) {
    setEditingId(p.id)
    setSelectedId(p.id)
    setModuleId(p.moduleId)
    setInsert(p.insert || '')
    setSurfaceRim(String(SURFACE_APPLIANCE_IDS.includes(p.moduleId) ? surfaceRimOf(p) : SURFACE_APPLIANCE_RIM))
    // دسته‌ی همین ماژول باز شود تا دکمه‌ی انتخاب‌شده دیده شود
    setModuleGroup((getModuleDefaults(p.moduleId) || {}).group || moduleGroup)
    setError('')
    setForm({
      offset: String(num(p.offset)),
      elevation: String(num(p.elevation)),
      width: String(num(p.width)),
      height: String(num(p.height)),
      depth: String(num(p.depth)),
      setback: String(num(p.setback || 0)),
    })
  }

  function copyPlacement(p) {
    // جای خالی را روی همان دیوار پیدا می‌کند؛ ماژول کپی‌شده خودش شناسه‌ی جدید می‌گیرد
    const offset = findFreeSpot(layout, { ...p, id: null })
    if (offset === null) return setError('برای کپی این ماژول روی این دیوار جای خالی نیست.')
    setError('')
    update({ placements: [...layout.placements, { ...p, id: createId(), offset }] })
  }

  // ماژول انتخاب‌شده را همان‌جا روی یا زیر ماژول مرجع می‌سازد (بدون رفتن به فرم اصلی).
  // اگر ارتفاع/عرض پیش‌فرض بیرون بزند، به اندازه‌ی فضای موجود کم می‌شود (قابل ویرایش بعد از افزودن).
  // خروجی true یعنی ساخته شد.
  function stackModule(ref, direction, nextModuleId) {
    const next = getModuleDefaults(nextModuleId)
    const pos = stackedCandidate(layout, ref, next, direction)
    // اگر حتی ۵ سانتی‌متر جا نمانده باشد، پیام روشن‌تری بده
    const freeSpace = direction === 'above' ? pos.space : pos.spaceBelow
    if (freeSpace < 50) {
      setStackError(
        direction === 'above'
          ? `بالای «${ref.name}» جا نیست؛ سقف اتاق ${num(layout.roomHeight)} mm است. اول ارتفاع یا کف ماژول مرجع را کم کنید.`
          : `زیر «${ref.name}» جا نیست؛ کف اتاق مانع می‌شود. اول ارتفاع ماژول مرجع را کم کنید.`,
      )
      setStackNote('')
      return false
    }
    const candidate = {
      id: createId(),
      moduleId: next.id,
      name: next.name,
      wall: ref.wall,
      offset: pos.offset,
      elevation: pos.elevation,
      width: pos.width,
      height: pos.height,
      depth: next.depth,
      hasFront: next.hasFront,
      hasBack: next.hasBack,
      // ماژول کابینتی تازه: یک طبقه‌ی درب‌دار بدون قفسه (تعداد فضا = تعداد طبقات)
      floors: isCabinetModule(next.id) ? [createFloor(next.depth)] : undefined,
      // انتخاب «دستگیره‌ی مخفی برای همه» پروژه برای ماژول روی/زیر هم اعمال می‌شود
      handleType: layout.handleAll && isCabinetModule(next.id) ? 'hidden-l' : undefined,
    }
    const problem = validatePlacement(candidate, layout, null, { blockedSpans, adjacentSpans: adjacentWallSpans })
    if (problem) {
      setStackError(problem)
      setStackNote('')
      return false
    }
    // پیام راهنما وقتی ابعاد پیش‌فرض جا نمی‌شد
    const notes = []
    if (pos.shrunkHeight) {
      notes.push(`ارتفاع از ${num(next.height)} به ${num(pos.height)} mm کم شد تا زیر سقف (${num(layout.roomHeight)} mm) جا شود`)
    }
    if (pos.movedUp) notes.push('فضای زیر ماژول کمتر از ارتفاع پیش‌فرض بود، از کف اتاق ساخته شد')
    if (pos.shrunkWidth) notes.push(`عرض به ${num(pos.width)} mm کم شد تا در دیوار جا شود`)
    setStackError('')
    setStackNote(notes.length ? `«${next.name}» ${direction === 'above' ? 'روی' : 'زیر'} «${ref.name}» ساخته شد؛ ${notes.join(' · ')}. ابعاد را از فرم ویرایش اصلاح کنید.` : '')
    update({ placements: [...layout.placements, candidate] })
    setSelectedId(candidate.id)
    // اگر ابعاد کم شد، فرم ویرایش همان ماژول باز می‌شود تا کاربر همان‌جا اصلاح کند
    if (notes.length) startEdit(candidate)
    return true
  }

  function removePlacement(id) {
    if (!window.confirm('این ماژول از چیدمان حذف شود؟')) return
    update({ placements: layout.placements.filter((p) => p.id !== id) })
    if (editingId === id) resetForm()
    if (selectedId === id) setSelectedId(null)
  }

  return (
    <section>
      <h2>طراحی چیدمان</h2>
      <p className="hint">ماژول‌ها را روی دیوار بچینید. موقعیت و ابعاد هر ماژول در همین بخش قابل ویرایش است.</p>

      <PresetGallery
        presets={presets}
        layout={layout}
        onApply={usePreset}
        onSavePreset={onSavePreset}
        onDeletePreset={onDeletePreset}
      />

      <Checklist layout={layout} bodyThickness={bodyThickness} gaps={gaps} onFocus={focusModule} />

      <RoomEditor room={layout.room} onChange={(room) => update({ room })} />

      <div className="card form-grid">
        <label>
          ارتفاع اتاق (mm)
          <input type="number" min="0" value={layout.roomHeight} onChange={(e) => update({ roomHeight: Number(e.target.value) })} />
        </label>
        <label>
          پاخور: فاصله‌ی ماژول‌ها از کف (mm)
          <input
            type="number"
            min="0"
            value={layout.plinth || 0}
            onChange={(e) => update({ plinth: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
        <label>
          ارتفاع تاج کابینت هوایی (mm)
          <input
            type="number"
            min="0"
            value={layout.crown || 0}
            onChange={(e) => update({ crown: Math.max(0, Number(e.target.value) || 0) })}
          />
        </label>
        <div className="hint" style={{ alignSelf: 'end' }}>
          طول و زاویه‌ی هر دیوار را در کارت «اتاق و دیوارها» تنظیم کنید؛ این‌جا فقط ارتفاع‌هاست.
        </div>
      </div>

      <div className="actions tabs">
        {wallsOf(layout).map((w) => (
          <button key={w.id} type="button" className={w.id === wall ? 'primary' : ''} onClick={() => changeWall(w.id)}>
            {w.label}
          </button>
        ))}
      </div>

      <label className="check">
        <input type="checkbox" checked={showHardware} onChange={(e) => onToggleHardware(e.target.checked)} />
        نمایش یراق‌آلات روی نقشه (لولا، دستگیره، ریل کشو، پایه)
      </label>
      <label className="check">
        <input type="checkbox" checked={showDimensions} onChange={(e) => onToggleDimensions(e.target.checked)} />
        نمایش زنجیره‌ی اندازه (عرض هر ماژول و طول دیوار)
      </label>
      <label className="check">
        <input type="checkbox" checked={layout.handleAll === true} onChange={(e) => setHandleAll(e.target.checked)} />
        دستگیره‌ی مخفی برای همه‌ی کابینت‌های زمینی و هوایی این پروژه
      </label>
      <p className="hint">
        با روشن‌بودن این گزینه، همه‌ی کابینت‌های زمینی پروفیل L زیر صفحه می‌گیرند و لبه‌ی پایین درب کابینت‌های
        هوایی پایین‌تر از کف بدنه می‌آید؛ دستگیره‌ی روکار از یراق‌آلات (لیست و نمای سه‌بعدی) حذف می‌شود. برای استثنا
        کردن یک کابینت، در فرم «طبقات و درب» همان کابینت نوع دستگیره را عوض کنید.
      </p>
      <p className="hint">
        «عقب‌نشینی از دیوار» ماژول را داخل اتاق جلو می‌آورد؛ برای جزیره و تی‌وی وال که وسط اتاق می‌نشینند از همین استفاده کنید
        (مثلاً عمق ۹۰۰ و عقب‌نشینی ۱۲۰۰ جزیره را وسط اتاق می‌گذارد). در نقشه‌ی دوبعدی و نمای سه‌بعدی همان‌جا دیده می‌شود.
      </p>
      {showHardware && hardwareMarks.length === 0 && (
        <p className="hint">
          یراقی برای نمایش نیست: یا این پروژه ماژول ساخته‌شده ندارد، یا تعداد هر قلم در «موجودی انبار → یراق‌آلات» صفر
          است.
        </p>
      )}

      <div className="layout-split">
        <div className="layout-split-plan">
      <LayoutPreview
        key={wall}
        adjacentSpans={adjacentWallSpans}
        wall={wall}
        wallLength={layout.walls[wall]}
        roomHeight={layout.roomHeight}
        plinth={layout.plinth || 0}
        crown={layout.crown || 0}
        onPlacementChange={movePlacement}
        crownBands={crownBands(layout).filter((b) => b.wall === wall)}
        adjacent={adjacentWallSpans}
        bodyThickness={bodyThickness}
        blockedSpans={blockedSpans}
        fillers={wallFillerRuns}
        columns={(layout.room && layout.room.columns || []).filter((column) => column.wall === wall)}
        placements={wallPlacements}
        markers={showHardware ? hardwareMarks.filter((m) => m.wall === wall) : []}
        selectedId={selectedId}
        onSelect={(id) => startEdit(layout.placements.find((p) => p.id === id))}
        gaps={gaps}
        handleProfile={handleProfile}
        showDimensions={showDimensions}
      />
        </div>

        <div className="layout-split-add">
        <form className="card module-form" onSubmit={handleSave}>
          <h3>{editingId ? 'ویرایش ماژول' : 'افزودن ماژول به این دیوار'}</h3>
          <div className="actions tabs module-tabs" role="tablist" aria-label="دسته‌ی ماژول">
            {MODULE_GROUPS.map((group) => (
              <button
                key={group}
                type="button"
                role="tab"
                aria-selected={group === moduleGroup}
                className={group === moduleGroup ? 'primary' : ''}
                onClick={() => setModuleGroup(group)}
              >
                {group}
              </button>
            ))}
          </div>
          <div className="module-picker-wrap">
            <div className="module-picker" role="group" aria-label={`انتخاب ماژول: ${moduleGroup}`}>
              {MODULES.filter((m) => m.group === moduleGroup).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={m.id === moduleId ? 'module-btn primary' : 'module-btn'}
                  aria-pressed={m.id === moduleId}
                  title={m.note ? `${m.name} — ${m.note}` : m.name}
                  onClick={() => {
                    setModuleId(m.id)
                    resetForm(m.id, wall)
                  }}
                >
                  <Icon name={m.icon} size={17} />
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="form-grid module-fields">
            {Object.keys(FIELD_LABELS).map((field) => (
              <label key={field}>
                {fieldLabel(field, wall)}
                <input type="number" min="0" value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
              </label>
            ))}
          </div>
          {SURFACE_APPLIANCE_IDS.includes(moduleId) && (
            <label className="module-insert">
              حاشیه‌ی نشیمن روی صفحه (mm)
              <input
                type="number"
                min="0"
                step="5"
                value={surfaceRim}
                onChange={(e) => setSurfaceRim(e.target.value)}
              />
              <span className="hint">اندازه‌ی برش صفحه = ابعاد ماژول منهای دو برابر این حاشیه؛ پیش‌فرض ۲۰ میلی‌متر.</span>
            </label>
          )}
          {insertOptions.length > 0 && (
            <label className="module-insert">
              لوازم داخل باکس
              <select value={insert} onChange={(e) => changeInsert(e.target.value)}>
                <option value="">خالی (بدون لوازم)</option>
                {insertOptions.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          )}
          <div className="hint">
            {base.hasFront ? 'جلو دارد' : 'جلو ندارد'} · {base.hasBack ? 'پشت دارد' : 'پشت ندارد'}
            {base.note ? ` · ${base.note}` : ''}
          </div>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button type="submit" className="primary">{editingId ? 'ذخیره‌ی تغییرات' : 'افزودن ماژول'}</button>
            {editingId && <button type="button" onClick={() => { resetForm(); setSelectedId(null) }}>انصراف</button>}
          </div>
        </form>
        </div>
      </div>

      {editingId && isCabinetModule(layout.placements.find((p) => p.id === editingId)?.moduleId) && (
        <CabinetFloors
          placement={layout.placements.find((p) => p.id === editingId)}
          bodyThickness={bodyThickness}
          handleProfile={handleProfile}
          onChange={(patch) =>
            update({ placements: layout.placements.map((p) => (p.id === editingId ? { ...p, ...patch } : p)) })
          }
        />
      )}

      {editing && isCabinetModule(editing.moduleId) && (
        <BlindCorner placement={editing} onChange={(patch) => updateSheets(editing.id, patch)} />
      )}

      {editing && isBuiltModule(editing.moduleId) && (
        <CurveSettings placement={editing} onChange={(patch) => updateSheets(editing.id, patch)} />
      )}

      {editing && isBuiltModule(editing.moduleId) && (
        <ModuleSheets
          placement={editing}
          inventory={inventory}
          defaultSheetNames={defaultSheetNames}
          onChange={(patch) => updateSheets(editing.id, patch)}
          onApplyToWall={() => applySheetsToWall(editing)}
        />
      )}

      <ModuleLibrary
        library={moduleLibrary}
        onChange={onLibraryChange}
        onPlace={placeFromLibrary}
        current={editing || (selectedId ? layout.placements.find((p) => p.id === selectedId) : null)}
      />

      <h3>ماژول‌های این دیوار</h3>
      <ModuleTable
        placements={wallPlacements}
        selectedId={selectedId}
        onEdit={startEdit}
        onCopy={copyPlacement}
        onRemove={removePlacement}
        onStack={stackModule}
        stackError={stackError}
      />
      {stackNote && <p className="hint">{stackNote}</p>}
    </section>
  )
}
