import { MARKER_STYLE, markerHex } from '../lib/hardware.js'

// راهنمای رنگ نقاط یراق. فقط نوع‌هایی را نشان می‌دهد که در نمای فعلی وجود دارند.
export default function HardwareLegend({ markers }) {
  const types = [...new Set(markers.map((m) => m.type))]
  if (types.length === 0) return null
  return (
    <div className="hw-legend" aria-label="راهنمای رنگ یراق‌آلات">
      {types.map((type) => (
        <span key={type} className="hw-legend-item">
          <i style={{ background: markerHex(MARKER_STYLE[type].color) }} />
          {MARKER_STYLE[type].label}
        </span>
      ))}
    </div>
  )
}
