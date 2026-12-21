import { useState } from 'react'
import {
  DOOR_TYPES,
  DRAWER_HEIGHT_MODES,
  DRAWER_MIN_FRONT,
  HANDLE_TYPES,
  MAX_FLOORS,
  SHELF_HEIGHT_MODES,
  SHELF_MIN_SPACE,
  createFloor,
  doorCountOf,
  drawerFrontHeights,
  drawerHeightMode,
  floorBands,
  floorStats,
  floorsOf,
  floorModesFor,
  handleTypeOf,
  isBaseCabinet,
  shelfCountOf,
  shelfHeightMode,
  shelfSpaceHeights,
} from '../lib/cabinet.js'
import { DEFAULT_HANDLE_PROFILE } from '../lib/storage.js'
import { isCoffeeBar } from '../lib/layout.js'
import { num } from '../lib/format.js'

// حدود مجاز برای تعداد قفسه و کشو
const SHELF_RANGE = [0, 20]
const DRAWER_RANGE = [1, 10]
const FLOOR_RANGE = [1, MAX_FLOORS]

function clamp(raw, [min, max]) {
  const n = Math.round(Number(raw))
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, n))
}

const MODE_LABELS = { door: 'درب', drawer: 'کشو', open: 'بدون درب', drainer: 'هود/آب‌چکان' }
const HEIGHT_MODE_HINT = {
  standard: 'کشوی بالایی کوتاه (۱۴۰ میلی‌متر) و بقیه هم‌اندازه',
  equal: 'ارتفاع طبقه بین همه‌ی کشوها مساوی تقسیم می‌شود',
  custom: 'ارتفاع هر کشو را خودتان وارد می‌کنید',
}
const SHELF_HEIGHT_HINT = {
  equal: 'فضای بین قفسه‌ها مساوی تقسیم می‌شود',
  custom: 'ارتفاع هر فضا را از پایین به بالا خودتان وارد می‌کنید',
}

// یک خط خلاصه برای هر طبقه: درب چند لنگه، چند قفسه (و ارتفاع قفسه‌ها)، کشو چندتایی و ارتفاع هر کشو
// bandHeight: ارتفاع فضای نما (درز درب/کشو) · innerHeight: ارتفاع داخلی طبقه (جای قفسه‌ها،
// همان floorHeight در cabinetPieces — منهای کف/سقف و نصف ورق تقسیم)
function floorSummaryText(f, placement, bandHeight, bodyThickness = 18, innerHeight = bandHeight) {
  if (f.mode === 'drawer') {
    const heights = drawerFrontHeights(f, bandHeight, f.drawerCount)
    return `کشو ${num(f.drawerCount)} تایی · ارتفاع ${heights.map((h) => num(Math.round(h))).join(' / ')} میلی‌متر`
  }
  if (f.mode === 'drainer') return 'درب عمودی هود · بدون قفسه و بدون کف'
  const shelves = shelfCountOf(f)
  const spaces = shelves > 0 ? shelfSpaceHeights(f, innerHeight, bodyThickness) : []
  const shelfText =
    shelves === 0
      ? 'بدون قفسه'
      : shelfHeightMode(f) === 'custom'
        ? `${num(shelves)} قفسه · ارتفاع دستی ${spaces.map((h) => num(Math.round(h))).join(' / ')} میلی‌متر`
        : `${num(shelves)} قفسه`
  const doorText = f.mode === 'door' ? `درب ${doorCountOf(f, placement) === 2 ? 'دو' : 'تک'} لنگه` : 'بدون درب'
  return `${doorText} · ${shelfText}`
}

// تنظیم طبقات یک کابینت زمینی یا هوایی: تعداد طبقات، و برای هر طبقه درب (تک/دو/بدون درب)،
// کشو، قفسه یا آب‌چکان. هر طبقه دقیقا یک فضای مستقل است و قفسه‌ی پیش‌فرض ندارد.
// bodyThickness برای محاسبه‌ی ارتفاع فضای هر طبقه لازم است (همان عددی که در ساخت استفاده می‌شود).
export default function CabinetFloors({ placement, onChange, bodyThickness = 18, handleProfile = DEFAULT_HANDLE_PROFILE }) {
  const floors = floorsOf(placement)
  const profile = { ...DEFAULT_HANDLE_PROFILE, ...handleProfile }
  const stats = floorStats(placement)
  const maxDepth = Math.max(1, placement.depth)
  const modes = floorModesFor(placement.moduleId)
  // کافی بار: یونیت ایستاده‌ی قهوه؛ یکی از طبقه‌ها «نیچ کافی بار» است و دستگیره‌ی مخفی L ندارد
  const coffee = isCoffeeBar(placement.moduleId)
  // ارتفاع فضای هر طبقه: همان چیزی که در ساخت استفاده می‌شود (منهای کف/سقف و ورق تقسیم)
  const bands = floorBands(placement, bodyThickness)
  const bandOf = (id) => bands.find((b) => b.id === id) || bands[0]
  // ارتفاع داخلی طبقه (v1−v0 = floorHeight در cabinetPieces)؛ جای قفسه‌ها و ارتفاع فضاهای
  // قفسه‌بندی با همین حساب می‌شود (برخلاف band.height که فضای نمای درب/کشو است)
  const innerHeightOf = (id) => Math.max(1, bandOf(id).v1 - bandOf(id).v0)

  function setFloors(next) {
    onChange({ floors: next })
  }

  function updateFloor(id, patch) {
    setFloors(floors.map((f) => (f.id === id ? { ...f, ...patch } : f)))
  }

  function changeMode(id, mode) {
    // آب‌چکان همیشه درب عمودی است
    updateFloor(id, { mode, ...(mode === 'drainer' ? { doorType: 'vertical' } : {}) })
  }

  // متن در حال تایپ هر ورودی ارتفاع (کلید: مثل d:floorId:0 یا s:floorId:0) تا کاربر بتواند
  // عدد چندرقمی را راحت تایپ کند؛ ذخیره‌ی واقعی همان لحظه با عدد معتبر داخل محدوده انجام می‌شود
  const [drafts, setDrafts] = useState({})
  function setDraft(key, value) {
    setDrafts((prev) => {
      if (value == null) {
        if (!(key in prev)) return prev
        const next = { ...prev }
        delete next[key]
        return next
      }
      return { ...prev, [key]: value }
    })
  }
  function clearFloorDrafts(id, keepKey = null) {
    setDrafts((prev) => {
      const next = {}
      let dropped = false
      for (const k of Object.keys(prev)) {
        if (k === keepKey) next[k] = prev[k]
        else if (k.includes(`:${id}:`)) dropped = true
        else next[k] = prev[k]
      }
      return dropped ? next : prev
    })
  }
  // عدد واردشده را به محدوده‌ی مجاز همان خانه می‌آورد (برای نمایش زنده‌ی باقیمانده)
  function draftValue(raw, fallback, minEach, maxFor) {
    const v = raw !== '' ? Math.round(Number(raw)) : NaN
    if (!Number.isFinite(v) || v <= 0) return fallback
    return Math.min(Math.max(v, minEach), maxFor)
  }

  // ارتفاعی که کاربر برای کشوی k دیده/وارد کرده است (اگر خالی باشد همان ارتفاع استاندارد)
  function drawerHeightAt(f, k, bandHeight) {
    const raw = Array.isArray(f.drawerHeights) ? f.drawerHeights : []
    const v = Math.round(Number(raw[k]) || 0)
    if (v >= DRAWER_MIN_FRONT) return v
    return Math.round(drawerFrontHeights({ ...f, drawerHeightMode: 'standard' }, bandHeight, f.drawerCount)[k])
  }

  // تغییر حالت ارتفاع: با رفتن به «دستی»، ورودی‌ها با ارتفاع‌های فعلی پر می‌شوند
  function changeHeightMode(f, mode) {
    clearFloorDrafts(f.id)
    if (mode !== 'custom') return updateFloor(f.id, { drawerHeightMode: mode })
    const bandHeight = bandOf(f.id).height
    const seed = Array.from({ length: f.drawerCount }, (_, k) => drawerHeightAt(f, k, bandHeight))
    updateFloor(f.id, { drawerHeightMode: 'custom', drawerHeights: seed })
  }

  // تغییر تعداد کشو: در حالت دستی، ارتفاع‌ها از نو بر مبنای استاندارد چیده می‌شوند
  function setDrawerCount(f, count) {
    clearFloorDrafts(f.id)
    const patch = { drawerCount: count }
    if (drawerHeightMode(f) === 'custom') {
      const bandHeight = bandOf(f.id).height
      patch.drawerHeights = drawerFrontHeights({ ...f, drawerHeightMode: 'standard' }, bandHeight, count)
    }
    updateFloor(f.id, patch)
  }

  // ثبت عدد تایپ‌شده برای کشوی k: تا سقف مجاز (جای بقیه) پذیرفته می‌شود و کشوی پایینی
  // باقیمانده می‌ماند — هیچ عددی خودکار کوچک/مقیاس نمی‌شود
  function commitDrawerHeight(f, k, raw, bandHeight, maxFor, key) {
    const nVal = Math.round(Number(raw))
    if (raw === '' || !Number.isFinite(nVal) || nVal <= 0) return
    const count = Math.max(1, f.drawerCount)
    const minEach = Math.max(1, Math.min(DRAWER_MIN_FRONT, Math.floor(bandHeight / count)))
    const value = Math.min(Math.max(nVal, minEach), maxFor)
    const cur = drawerFrontHeights(f, bandHeight, count)
    clearFloorDrafts(f.id, key)
    if (value === cur[k]) return
    updateFloor(f.id, { drawerHeights: cur.map((h, i) => (i === k ? value : h)) })
  }

  // ارتفاع قفسه‌ها: مثل کشوها، حالت «مساوی» یا «دستی»؛ در دستی برای هر فضای بین قفسه‌ها
  // (از پایین به بالا، تعداد = قفسه + ۱) یک ارتفاع وارد می‌شود
  function shelfSpaceAt(f, k, bandHeight) {
    const raw = Array.isArray(f.shelfHeights) ? f.shelfHeights : []
    const v = Math.round(Number(raw[k]) || 0)
    if (v >= SHELF_MIN_SPACE) return v
    return Math.round(shelfSpaceHeights({ ...f, shelfHeightMode: 'equal' }, bandHeight, bodyThickness)[k] || 0)
  }

  function changeShelfHeightMode(f, mode) {
    clearFloorDrafts(f.id)
    if (mode !== 'custom') return updateFloor(f.id, { shelfHeightMode: mode })
    const innerHeight = innerHeightOf(f.id)
    const seed = Array.from({ length: shelfCountOf(f) + 1 }, (_, k) => shelfSpaceAt(f, k, innerHeight))
    updateFloor(f.id, { shelfHeightMode: 'custom', shelfHeights: seed })
  }

  // تغییر تعداد قفسه: در حالت دستی، ارتفاع فضاها از نو بر مبنای مساوی چیده می‌شوند
  function setShelfCount(f, raw) {
    clearFloorDrafts(f.id)
    const count = clamp(raw, SHELF_RANGE)
    const patch = { shelfCount: count }
    if (shelfHeightMode(f) === 'custom') {
      const innerHeight = innerHeightOf(f.id)
      patch.shelfHeights = shelfSpaceHeights({ ...f, shelfHeightMode: 'equal', shelfCount: count }, innerHeight, bodyThickness).map((h) => Math.round(h))
    }
    updateFloor(f.id, patch)
  }

  // ثبت عدد تایپ‌شده برای فضای k: تا سقف مجاز پذیرفته می‌شود و فضای بالایی باقیمانده می‌ماند
  function commitShelfHeight(f, k, raw, innerHeight, total, maxFor, key) {
    const nVal = Math.round(Number(raw))
    if (raw === '' || !Number.isFinite(nVal) || nVal <= 0) return
    const n = shelfCountOf(f) + 1
    const minEach = Math.max(1, Math.min(SHELF_MIN_SPACE, Math.floor(total / n)))
    const value = Math.min(Math.max(nVal, minEach), maxFor)
    const cur = shelfSpaceHeights(f, innerHeight, bodyThickness)
    clearFloorDrafts(f.id, key)
    if (value === cur[k]) return
    updateFloor(f.id, { shelfHeights: cur.map((h, i) => (i === k ? value : h)) })
  }

  // نیچ کافی بار: فقط یک طبقه می‌تواند نیچ باشد؛ با انتخاب یکی، علامت بقیه برداشته می‌شود
  function setCoffeeFloor(id, on) {
    setFloors(
      floors.map((f) => (f.id === id ? { ...f, coffee: on ? true : undefined } : on ? { ...f, coffee: undefined } : f)),
    )
  }

  function addFloor() {
    if (floors.length < MAX_FLOORS) setFloors([...floors, createFloor(placement.depth)])
  }

  function removeFloor(id) {
    if (floors.length > 1) setFloors(floors.filter((f) => f.id !== id))
  }

  // تعداد طبقات: آرایه دقیقا به همان تعداد می‌رسد (طبقه‌ی تازه بدون قفسه ساخته می‌شود)
  function setFloorCount(raw) {
    const n = clamp(raw, FLOOR_RANGE)
    if (n === floors.length) return
    if (n < floors.length) return setFloors(floors.slice(0, n))
    const extra = Array.from({ length: n - floors.length }, () => createFloor(placement.depth))
    setFloors([...floors, ...extra])
  }

  return (
    <div className="card">
      <h3>طبقات و درب: {placement.name}</h3>
      <p className="hint">
        هر طبقه یک فضای مستقل است و قفسه‌ی پیش‌فرض ندارد، پس تعداد فضاها دقیقا همان تعداد طبقاتی است که انتخاب می‌کنید.
        تعداد درب و نوع درب هم برای هر طبقه جداست؛ طبقه ۱ پایین‌ترین طبقه است.
      </p>

      {!coffee && (
        <label className="module-insert">
          نوع دستگیره
          <select value={handleTypeOf(placement)} onChange={(e) => onChange({ handleType: e.target.value })}>
            {HANDLE_TYPES.map((h) => (
              <option key={h.id} value={h.id}>
                {h.id === 'hidden-l'
                  ? isBaseCabinet(placement)
                    ? 'مخفی L زیر صفحه'
                    : 'مخفی زیر بدنه (درب کوتاه از پایین)'
                  : h.label}
              </option>
            ))}
          </select>
          <span className="hint">
            {handleTypeOf(placement) !== 'hidden-l'
              ? 'دستگیره‌ی روکار؛ ارتفاع درب‌ها تا لبه‌ی بدنه می‌رسد.'
              : isBaseCabinet(placement)
                ? `پروفیل MDF به ارتفاع ${num(profile.baseHeight)} و بیرون‌زدگی ${num(profile.projection)} زیر صفحه می‌نشیند، درب‌ها ${num(profile.baseDoorReduction)} میلی‌متر از بالا کوتاه می‌شوند و سقف ${num(profile.projection + profile.thickness)} میلی‌متر عقب می‌رود.`
                : `در کابینت هوایی پروفیل L اجرا نمی‌شود؛ لبه‌ی پایین درب ${num(profile.wallDoorReduction)} میلی‌متر پایین‌تر از کف بدنه می‌آید تا دست از زیر آن را بگیرد.`}
          </span>
        </label>
      )}

      <div className="floor-summary">
        <span className="floor-chip">{num(stats.floors)} طبقه</span>
        <span className="floor-chip">{num(stats.spaces)} فضا</span>
        <span className="floor-chip">{num(stats.doors)} لنگه درب</span>
      </div>

      <div className="form-grid">
        <label>
          تعداد طبقات
          <select value={floors.length} onChange={(e) => setFloorCount(e.target.value)}>
            {Array.from({ length: MAX_FLOORS }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {num(n)} طبقه
              </option>
            ))}
          </select>
        </label>
      </div>

      {floors.map((f, i) => (
        <div key={f.id} className="floor-row">
          <div className="floor-head">
            <strong>طبقه {num(i + 1)}</strong>
            <span className="hint">
              {floorSummaryText(f, placement, bandOf(f.id).height, bodyThickness, innerHeightOf(f.id))}
              {f.coffee ? ' · نیچ کافی بار' : ''}
            </span>
            {coffee && (
              <label className="floor-coffee-flag">
                <input
                  type="checkbox"
                  checked={Boolean(f.coffee)}
                  disabled={f.mode === 'drawer' || f.mode === 'drainer'}
                  onChange={(e) => setCoffeeFloor(f.id, e.target.checked)}
                />
                نیچ کافی بار (محل قهوه‌ساز)
              </label>
            )}
          </div>

          <div className="form-grid">
            <label>
              نوع طبقه
              <select value={f.mode} onChange={(e) => changeMode(f.id, e.target.value)}>
                {modes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            {f.mode === 'door' && (
              <>
                <label>
                  درب این طبقه
                  <select value={doorCountOf(f, placement)} onChange={(e) => updateFloor(f.id, { doorCount: Number(e.target.value) })}>
                    <option value={1}>تک در</option>
                    <option value={2}>دو در</option>
                  </select>
                </label>
                <label>
                  نوع درب
                  <select value={f.doorType || 'horizontal'} onChange={(e) => updateFloor(f.id, { doorType: e.target.value })}>
                    {DOOR_TYPES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {f.mode === 'drawer' && (
              <>
                <label>
                  تعداد کشو
                  <input
                    type="number"
                    min={DRAWER_RANGE[0]}
                    max={DRAWER_RANGE[1]}
                    value={f.drawerCount}
                    onChange={(e) => setDrawerCount(f, clamp(e.target.value, DRAWER_RANGE))}
                  />
                </label>
                <label>
                  ارتفاع کشوها
                  <select value={drawerHeightMode(f)} onChange={(e) => changeHeightMode(f, e.target.value)}>
                    {DRAWER_HEIGHT_MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  عمق کشو (mm)
                  <input
                    type="number"
                    min="1"
                    max={maxDepth}
                    value={f.drawerDepth}
                    onChange={(e) => updateFloor(f.id, { drawerDepth: clamp(e.target.value, [1, maxDepth]) })}
                  />
                </label>
                <div className="floor-drawer-heights">
                  <span className="hint">
                    {HEIGHT_MODE_HINT[drawerHeightMode(f)]} · ارتفاع کل قابل تنظیم این طبقه {num(Math.round(bandOf(f.id).height))} میلی‌متر
                  </span>
                  {drawerHeightMode(f) === 'custom' &&
                    (() => {
                      const T = bandOf(f.id).height
                      const count = Math.max(1, f.drawerCount)
                      const heights = drawerFrontHeights(f, T, count)
                      const minEach = Math.max(1, Math.min(DRAWER_MIN_FRONT, Math.floor(T / count)))
                      const editable = count - 1
                      const editableSum = heights.slice(0, editable).reduce((a, b) => a + b, 0)
                      return (
                        <>
                          <div className="form-grid">
                            {Array.from({ length: editable }, (_, k) => {
                              const key = `d:${f.id}:${k}`
                              const draft = drafts[key]
                              const maxFor = Math.max(minEach, T - (editableSum - heights[k]) - minEach)
                              const accepted = draft != null ? draftValue(draft, heights[k], minEach, maxFor) : heights[k]
                              const typed = draft !== '' && Number.isFinite(Number(draft)) ? Math.round(Number(draft)) : 0
                              const over = draft != null && typed > maxFor
                              return (
                                <label key={k}>
                                  کشو {num(k + 1)} (از بالا)
                                  <input
                                    type="number"
                                    min={minEach}
                                    max={maxFor}
                                    value={draft != null ? draft : String(heights[k])}
                                    onChange={(e) => {
                                      setDraft(key, e.target.value)
                                      commitDrawerHeight(f, k, e.target.value, T, maxFor, key)
                                    }}
                                    onBlur={() => setDraft(key, null)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') setDraft(key, null)
                                    }}
                                  />
                                  <span className="hint">
                                    باقیمانده برای بقیه: {num(Math.max(0, Math.round(T - accepted)))} میلی‌متر
                                    {over ? ` · حداکثر مجاز این کشو: ${num(maxFor)} میلی‌متر` : ''}
                                  </span>
                                </label>
                              )
                            })}
                            <label>
                              کشو {num(count)} (پایین) · باقیمانده
                              <input type="number" value={heights[count - 1]} readOnly disabled />
                            </label>
                          </div>
                          <span className="hint">
                            ارتفاع نهایی پس از تنظیم با فضای طبقه: {heights.map((h) => num(Math.round(h))).join(' / ')} میلی‌متر
                            (کشوی پایینی همیشه باقیمانده است و عددی بیشتر از حداکثر مجاز هر کشو پذیرفته نمی‌شود).
                          </span>
                        </>
                      )
                    })()}
                </div>
              </>
            )}

            {(f.mode === 'door' || f.mode === 'open') && (
              <>
                <label>
                  تعداد قفسه
                  <input
                    type="number"
                    min={SHELF_RANGE[0]}
                    max={SHELF_RANGE[1]}
                    value={shelfCountOf(f)}
                    onChange={(e) => setShelfCount(f, e.target.value)}
                  />
                </label>
                <label>
                  عمق قفسه (mm)
                  <input
                    type="number"
                    min="1"
                    max={maxDepth}
                    value={f.shelfDepth}
                    onChange={(e) => updateFloor(f.id, { shelfDepth: clamp(e.target.value, [1, maxDepth]) })}
                  />
                </label>
                {shelfCountOf(f) > 0 && (
                  <label>
                    ارتفاع قفسه‌ها
                    <select value={shelfHeightMode(f)} onChange={(e) => changeShelfHeightMode(f, e.target.value)}>
                      {SHELF_HEIGHT_MODES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {shelfCountOf(f) > 0 &&
                  shelfHeightMode(f) === 'custom' &&
                  (() => {
                    const inner = innerHeightOf(f.id)
                    const shelves = shelfCountOf(f)
                    const n = shelves + 1
                    const total = Math.max(n, inner - shelves * bodyThickness)
                    const spaces = shelfSpaceHeights(f, inner, bodyThickness)
                    const minEach = Math.max(1, Math.min(SHELF_MIN_SPACE, Math.floor(total / n)))
                    const editable = n - 1
                    const editableSum = spaces.slice(0, editable).reduce((a, b) => a + b, 0)
                    return (
                      <div className="floor-drawer-heights">
                        <span className="hint">
                          {SHELF_HEIGHT_HINT.custom} · ارتفاع داخلی این طبقه {num(Math.round(inner))} میلی‌متر · ارتفاع کل
                          قابل تنظیم {num(total)} میلی‌متر (منهای ضخامت {num(shelves)} قفسه × {num(bodyThickness)} میلی‌متر)
                        </span>
                        <div className="form-grid">
                          {Array.from({ length: editable }, (_, k) => {
                            const key = `s:${f.id}:${k}`
                            const draft = drafts[key]
                            const maxFor = Math.max(minEach, total - (editableSum - spaces[k]) - minEach)
                            const accepted = draft != null ? draftValue(draft, spaces[k], minEach, maxFor) : spaces[k]
                            const typed = draft !== '' && Number.isFinite(Number(draft)) ? Math.round(Number(draft)) : 0
                            const over = draft != null && typed > maxFor
                            return (
                              <label key={k}>
                                فضای {num(k + 1)} (از پایین)
                                <input
                                  type="number"
                                  min={minEach}
                                  max={maxFor}
                                  value={draft != null ? draft : String(spaces[k])}
                                  onChange={(e) => {
                                    setDraft(key, e.target.value)
                                    commitShelfHeight(f, k, e.target.value, inner, total, maxFor, key)
                                  }}
                                  onBlur={() => setDraft(key, null)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') setDraft(key, null)
                                  }}
                                />
                                <span className="hint">
                                  باقیمانده برای بقیه: {num(Math.max(0, Math.round(total - accepted)))} میلی‌متر
                                  {over ? ` · حداکثر مجاز این فضا: ${num(maxFor)} میلی‌متر` : ''}
                                </span>
                              </label>
                            )
                          })}
                          <label>
                            فضای {num(n)} (بالا) · باقیمانده
                            <input type="number" value={spaces[n - 1]} readOnly disabled />
                          </label>
                        </div>
                        <span className="hint">
                          ارتفاع نهایی فضاها: {spaces.map((h) => num(Math.round(h))).join(' / ')} میلی‌متر (فضای بالایی
                          همیشه باقیمانده است و عددی بیشتر از حداکثر مجاز هر فضا پذیرفته نمی‌شود).
                        </span>
                      </div>
                    )
                  })()}
              </>
            )}

            <div className="actions">
              <button type="button" className="danger" disabled={floors.length <= 1} onClick={() => removeFloor(f.id)}>
                حذف طبقه
              </button>
            </div>
          </div>
        </div>
      ))}

      <div className="actions">
        <button type="button" onClick={addFloor} disabled={floors.length >= MAX_FLOORS}>
          افزودن طبقه
        </button>
      </div>

      <p className="hint">
        «{MODE_LABELS.open}» یعنی آن طبقه درب ندارد و باز می‌ماند. با افزودن قفسه، همان طبقه به چند فضای داخلی تقسیم می‌شود
        ولی درب و شماره‌ی طبقه عوض نمی‌شود.
      </p>
      {coffee && (
        <p className="hint">
          طبقه‌ی علامت‌خورده «نیچ کافی بار» است: اسپرسوساز/آسیاب داخل همان نیچ با ابعاد واقعی خودش می‌نشیند و روی کف
          همان طبقه (یا زیر اولین قفسه) می‌ایستد. برای کافی بار باز طبقه را «{MODE_LABELS.open}» بگذارید؛ برای کافی بار
          مخفی، «{MODE_LABELS.door}» با «لولا عمودی» (درب بالابر با جک گاز). برای بلندتر/کوتاه‌تر کردن فضای زیر قفسه
          (مثلاً جا دادن اسپرسوساز بلندتر)، «ارتفاع قفسه‌ها» را «دستی» بگذارید و ارتفاع فضای پایین را وارد کنید.
        </p>
      )}
    </div>
  )
}
