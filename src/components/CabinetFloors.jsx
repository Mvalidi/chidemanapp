import {
  DOOR_TYPES,
  DRAWER_HEIGHT_MODES,
  DRAWER_MIN_FRONT,
  HANDLE_TYPES,
  MAX_FLOORS,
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
} from '../lib/cabinet.js'
import { DEFAULT_HANDLE_PROFILE } from '../lib/storage.js'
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

// یک خط خلاصه برای هر طبقه: درب چند لنگه، چند قفسه، کشو چندتایی و ارتفاع هر کشو
function floorSummaryText(f, placement, bandHeight) {
  if (f.mode === 'drawer') {
    const heights = drawerFrontHeights(f, bandHeight, f.drawerCount)
    return `کشو ${num(f.drawerCount)} تایی · ارتفاع ${heights.map((h) => num(Math.round(h))).join(' / ')} میلی‌متر`
  }
  if (f.mode === 'drainer') return 'درب عمودی هود · بدون قفسه و بدون کف'
  const shelves = shelfCountOf(f)
  const shelfText = shelves === 0 ? 'بدون قفسه' : `${num(shelves)} قفسه`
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
  // ارتفاع فضای هر طبقه: همان چیزی که در ساخت استفاده می‌شود (منهای کف/سقف و ورق تقسیم)
  const bands = floorBands(placement, bodyThickness)
  const bandOf = (id) => bands.find((b) => b.id === id) || bands[0]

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

  // ارتفاعی که کاربر برای کشوی k دیده/وارد کرده است (اگر خالی باشد همان ارتفاع استاندارد)
  function drawerHeightAt(f, k, bandHeight) {
    const raw = Array.isArray(f.drawerHeights) ? f.drawerHeights : []
    const v = Math.round(Number(raw[k]) || 0)
    if (v >= DRAWER_MIN_FRONT) return v
    return Math.round(drawerFrontHeights({ ...f, drawerHeightMode: 'standard' }, bandHeight, f.drawerCount)[k])
  }

  // تغییر حالت ارتفاع: با رفتن به «دستی»، ورودی‌ها با ارتفاع‌های فعلی پر می‌شوند
  function changeHeightMode(f, mode) {
    if (mode !== 'custom') return updateFloor(f.id, { drawerHeightMode: mode })
    const bandHeight = bandOf(f.id).height
    const seed = Array.from({ length: f.drawerCount }, (_, k) => drawerHeightAt(f, k, bandHeight))
    updateFloor(f.id, { drawerHeightMode: 'custom', drawerHeights: seed })
  }

  // تغییر تعداد کشو: در حالت دستی، ارتفاع‌ها از نو بر مبنای استاندارد چیده می‌شوند
  function setDrawerCount(f, count) {
    const patch = { drawerCount: count }
    if (drawerHeightMode(f) === 'custom') {
      const bandHeight = bandOf(f.id).height
      patch.drawerHeights = drawerFrontHeights({ ...f, drawerHeightMode: 'standard' }, bandHeight, count)
    }
    updateFloor(f.id, patch)
  }

  function setDrawerHeight(f, k, raw) {
    const bandHeight = bandOf(f.id).height
    const list = Array.from({ length: f.drawerCount }, (_, i) => drawerHeightAt(f, i, bandHeight))
    list[k] = clamp(raw, [DRAWER_MIN_FRONT, Math.max(DRAWER_MIN_FRONT, Math.round(bandHeight))])
    updateFloor(f.id, { drawerHeights: list })
  }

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
            <span className="hint">{floorSummaryText(f, placement, bandOf(f.id).height)}</span>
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
                    {HEIGHT_MODE_HINT[drawerHeightMode(f)]} · ارتفاع فضای این طبقه {num(Math.round(bandOf(f.id).height))} میلی‌متر
                  </span>
                  {drawerHeightMode(f) === 'custom' && (
                    <>
                      <div className="form-grid">
                        {Array.from({ length: f.drawerCount }, (_, k) => (
                          <label key={k}>
                            کشو {num(k + 1)} (از بالا)
                            <input
                              type="number"
                              min={DRAWER_MIN_FRONT}
                              max={Math.round(bandOf(f.id).height)}
                              value={drawerHeightAt(f, k, bandOf(f.id).height)}
                              onChange={(e) => setDrawerHeight(f, k, e.target.value)}
                            />
                          </label>
                        ))}
                      </div>
                      <span className="hint">
                        ارتفاع نهایی پس از تنظیم با فضای طبقه:{' '}
                        {drawerFrontHeights(f, bandOf(f.id).height, f.drawerCount)
                          .map((h) => num(Math.round(h)))
                          .join(' / ')}{' '}
                        میلی‌متر (اختلاف با فضای طبقه به کشوی پایینی اضافه می‌شود).
                      </span>
                    </>
                  )}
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
                    onChange={(e) => updateFloor(f.id, { shelfCount: clamp(e.target.value, SHELF_RANGE) })}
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
    </div>
  )
}
