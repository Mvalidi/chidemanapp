// کنترل‌های نقشه‌های دوبعدی: بزرگ‌نمایی، کوچک‌نمایی، پیمایش دستی و بازگشت به کادر کامل.
// گوشه‌ی بالا-راست نقشه می‌نشیند و کلیک/درگ‌هایش به بوم نقشه (ترسیم، انتخاب ماژول) نمی‌رسد.
import Icon from './Icon.jsx'

export default function MapControls({
  onZoomIn,
  onZoomOut,
  onTogglePan,
  onReset,
  panning = false,
  level = 1,
  fitted = true,
  label = 'نقشه',
}) {
  const percent = Math.round((Number(level) || 1) * 100)
  const stop = (event) => event.stopPropagation()
  return (
    <div
      className="map-controls"
      role="group"
      aria-label={`بزرگ‌نمایی و پیمایش ${label}`}
      onPointerDown={stop}
      onMouseDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onWheel={stop}
    >
      <button type="button" className="map-control" onClick={onZoomIn} title="بزرگ‌نمایی" aria-label="بزرگ‌نمایی">
        <Icon name="zoomIn" size={16} />
      </button>
      <span className="map-control-level" aria-live="polite" title="بزرگ‌نمایی فعلی">
        {`${percent.toLocaleString('fa-IR')}٪`}
      </span>
      <button type="button" className="map-control" onClick={onZoomOut} title="کوچک‌نمایی" aria-label="کوچک‌نمایی">
        <Icon name="zoomOut" size={16} />
      </button>
      <span className="map-controls-sep" aria-hidden="true" />
      <button
        type="button"
        className={`map-control${panning ? ' is-on' : ''}`}
        onClick={onTogglePan}
        title={panning ? 'پایان پیمایش' : 'پیمایش: کشیدن نقشه با موس'}
        aria-label="پیمایش"
        aria-pressed={panning}
      >
        <Icon name="hand" size={16} />
      </button>
      <button
        type="button"
        className="map-control"
        onClick={onReset}
        title="نمایش کامل نقشه (بازنشانی)"
        aria-label="بازنشانی بزرگ‌نمایی"
        disabled={fitted}
      >
        <Icon name="expand" size={16} />
      </button>
    </div>
  )
}
