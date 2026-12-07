import { BLIND_SIDES, DEFAULT_BLIND_WIDTH, MIN_OPEN_WIDTH, blindInfo } from '../lib/cabinet.js'
import { num } from '../lib/format.js'

// کنج کور یک کابینت: تیک، سمت کور، عرض بخش کور و نمایش بخش باز
export default function BlindCorner({ placement, onChange }) {
  const info = blindInfo(placement)
  const enabled = Boolean(placement.blindCorner)

  return (
    <div className="card">
      <h3>کنج کور: {placement.name}</h3>
      <p className="hint">
        درب و کشو فقط روی بخش باز می‌آیند و بخش کور با یک پنل پر بسته می‌شود. بخش باز حداقل {MIN_OPEN_WIDTH} mm می‌ماند.
      </p>

      <div className="form-grid">
        <label className="check-label">
          <input type="checkbox" checked={enabled} onChange={(e) => onChange({ blindCorner: e.target.checked })} />
          <span>کنج کور است</span>
        </label>
        {enabled && (
          <>
            <label>
              سمت کور
              <select value={info.side} onChange={(e) => onChange({ blindSide: e.target.value })}>
                {BLIND_SIDES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
            <label>
              عرض بخش کور (mm)
              <input
                type="number"
                min="0"
                value={placement.blindWidth ?? DEFAULT_BLIND_WIDTH}
                onChange={(e) => onChange({ blindWidth: Math.max(0, Number(e.target.value) || 0) })}
              />
            </label>
          </>
        )}
      </div>

      {enabled && (
        <p className="hint">
          بخش باز: {num(info.openWidth)} mm · بخش کور: {num(info.width)} mm
        </p>
      )}
      {enabled && info.clamped && (
        <p className="error">
          بخش باز نباید کمتر از {MIN_OPEN_WIDTH} mm باشد؛ بخش کور به {num(info.width)} mm محدود شد.
        </p>
      )}
    </div>
  )
}
