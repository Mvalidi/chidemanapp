// مجموعه‌ی آیکون‌های خطی (SVG درون‌خطی، بدون کتابخانه‌ی جدید).
// همه با viewBox 24 و رنگ currentColor رسم می‌شوند تا با تم روشن/تیره هم‌رنگ شوند.
const PATHS = {
  // نشان برنامه: کابینت با دو درب
  cabinet: (
    <>
      <rect x="4" y="2.8" width="16" height="18.4" rx="2.2" />
      <path d="M12 2.8v18.4M8.4 9.5v2.4M15.6 9.5v2.4" />
    </>
  ),
  users: (
    <>
      <circle cx="9.4" cy="8.2" r="3.1" />
      <path d="M3.6 19.2a5.9 5.9 0 0 1 11.6 0" />
      <path d="M16.4 5.4a3 3 0 0 1 0 5.6M18 19.2a5.4 5.4 0 0 0-2.1-4.2" />
    </>
  ),
  boxes: (
    <>
      <rect x="3" y="7.2" width="8.2" height="8.2" rx="1.6" />
      <rect x="12.8" y="3.2" width="8.2" height="8.2" rx="1.6" />
      <rect x="12.8" y="12.6" width="8.2" height="8.2" rx="1.6" />
    </>
  ),
  plan: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2.2" />
      <path d="M3 9.4h18M9.6 21V9.4" />
    </>
  ),
  cube: (
    <>
      <path d="M12 2.9 20 7.1v9.8L12 21.1 4 16.9V7.1L12 2.9Z" />
      <path d="M4 7.1 12 11.4l8-4.3M12 11.4V21" />
    </>
  ),
  list: (
    <>
      <path d="M8.6 6.4h12M8.6 12h12M8.6 17.6h12" />
      <circle cx="4.2" cy="6.4" r="1.2" />
      <circle cx="4.2" cy="12" r="1.2" />
      <circle cx="4.2" cy="17.6" r="1.2" />
    </>
  ),
  ruler: (
    <>
      <path d="M3.2 8.6 8.6 3.2 20.8 15.4 15.4 20.8 3.2 8.6Z" />
      <path d="M7.4 9.8l2 2M10.4 6.8l2 2M13.4 3.8l2 2" />
    </>
  ),
  receipt: (
    <>
      <path d="M6.2 2.8h11.6v18.4l-2.9-1.8-2.9 1.8-2.9-1.8-2.9 1.8V2.8Z" />
      <path d="M9.2 7.6h5.6M9.2 11.6h5.6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7.6h9M17.6 7.6H20M4 16.4h2.6M11.2 16.4H20" />
      <circle cx="15.2" cy="7.6" r="2.2" />
      <circle cx="8.8" cy="16.4" r="2.2" />
    </>
  ),
  shield: (
    <>
      <path d="M12 2.8 19.2 5.8v5.3c0 4.3-2.9 7.8-7.2 9.1-4.3-1.3-7.2-4.8-7.2-9.1V5.8L12 2.8Z" />
      <path d="M9.2 11.9l1.9 1.9 3.6-3.6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.2v2.2M12 19.6v2.2M4.4 4.4l1.6 1.6M18 18l1.6 1.6M2.2 12h2.2M19.6 12h2.2M4.4 19.6 6 18M18 6l1.6-1.6" />
    </>
  ),
  moon: <path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6 8.6 8.6 0 1 0 20.4 14.6Z" />,
  copy: (
    <>
      <rect x="8.6" y="8.6" width="11.4" height="11.4" rx="2.2" />
      <path d="M15.4 5.4A2.6 2.6 0 0 0 12.8 2.8H6.2A2.4 2.4 0 0 0 3.8 5.2v6.6a2.6 2.6 0 0 0 2.6 2.6" />
    </>
  ),
  userPlus: (
    <>
      <circle cx="9.8" cy="8" r="3.2" />
      <path d="M3.8 19.2a6 6 0 0 1 12 0" />
      <path d="M18.6 7.4v6M15.6 10.4h6" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.4 21 19.4H3L12 3.4Z" />
      <path d="M12 9v4.6M12 16.4v.2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.4M12 7.8v.2" />
    </>
  ),
  check: <path d="M4.4 12.6 9 17.2l10.6-10.6" />,
  lock: (
    <>
      <rect x="4.6" y="10" width="14.8" height="10.4" rx="2.4" />
      <path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10" />
    </>
  ),
  unlock: (
    <>
      <rect x="4.6" y="10" width="14.8" height="10.4" rx="2.4" />
      <path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.1-2" />
    </>
  ),
  print: (
    <>
      <path d="M7 8.2V3.2h10v5" />
      <rect x="4" y="8.2" width="16" height="8.4" rx="2.2" />
      <path d="M7 16.6h10v4.2H7z" />
    </>
  ),
  refresh: (
    <>
      <path d="M20.2 12a8.2 8.2 0 1 1-2.6-6" />
      <path d="M20.4 3.6v5.2h-5.2" />
    </>
  ),
  download: (
    <>
      <path d="M12 3.2v10.6" />
      <path d="M8 10.4 12 14.4l4-4" />
      <path d="M4.2 19.4h15.6" />
    </>
  ),

  // ---- آیکون ماژول‌ها (لیست «افزودن ماژول به این دیوار») ----
  window: (
    <>
      <rect x="3.4" y="4.6" width="17.2" height="14.8" rx="2" />
      <path d="M12 4.6v14.8M3.4 12h17.2" />
    </>
  ),
  island: (
    <>
      <path d="M3.6 9.6h16.8v9.2H3.6z" />
      <path d="M6.4 9.6V5.4h11.2v4.2M7.4 18.8v1.4M16.6 18.8v1.4" />
    </>
  ),
  tv: (
    <>
      <rect x="2.8" y="5" width="18.4" height="11.4" rx="1.8" />
      <path d="M9 20.2h6M12 16.4v3.8" />
    </>
  ),
  wardrobe: (
    <>
      <rect x="4" y="2.8" width="16" height="18.4" rx="2" />
      <path d="M12 2.8v18.4M9.4 10v3M14.6 10v3" />
    </>
  ),
  fridgeBox: (
    <>
      <rect x="5.6" y="2.6" width="12.8" height="18.8" rx="2" />
      <path d="M5.6 9.4h12.8M9.2 6v1.8M9.2 12.4v2.2" />
      <path d="M3 21.4h18" stroke-dasharray="2 2.6" />
    </>
  ),
  fridgeFrame: (
    <>
      <rect x="6.4" y="4.4" width="11.2" height="16.4" rx="1.4" />
      <path d="M3.6 21.4V7.2h2.8M20.4 21.4V7.2h-2.8M3.6 7.2h16.8" />
      <path d="M9 9.4v2M15 9.4v2" />
      <path d="M6.4 20.8h11.2" stroke-dasharray="2 2.6" />
    </>
  ),
  ovenBox: (
    <>
      <rect x="4.6" y="6.4" width="14.8" height="12.4" rx="1.8" />
      <path d="M4.6 12.4h14.8M8 9.4h3M15 9.4h1.2M3 19.4h18" stroke-dasharray="2 2.6" />
    </>
  ),
  ovenMicrowaveBox: (
    <>
      <rect x="4.6" y="7.4" width="14.8" height="13.4" rx="1.8" />
      <path d="M4.6 12h14.8M4.6 13.6h14.8M7.8 9.6h4M14.8 9.6h1.6M7.8 15.2h9" />
      <path d="M8 16.8h3.4" stroke-dasharray="1.6 1.8" />
      <path d="M3 20.8h18" />
    </>
  ),
  ovenTowerBox: (
    <>
      <rect x="4.6" y="6.4" width="14.8" height="12.4" rx="1.8" />
      <path d="M4.6 9h14.8M8 11h8M9 14.4h6" />
      <path d="M7 16.4h10" stroke-dasharray="1.6 1.8" />
      <path d="M3 19.4h18" />
    </>
  ),
  // کافی بار: یونیت ایستاده با نیچ باز (فنجان و قهوه‌ساز) و کشوی پایین
  coffeeBar: (
    <>
      <rect x="4.4" y="2.8" width="15.2" height="18.4" rx="2" />
      <path d="M4.4 9.6h15.2" />
      <path d="M9 4.8c1.6 1.4 1.6 3.2 0 4.4M15 4.8c-1.6 1.4-1.6 3.2 0 4.4" />
      <path d="M4.4 14.4h15.2M4.4 17.2h15.2" />
      <path d="M12 14.4v2.8" />
    </>
  ),
  // اسپرسوساز: بدنه، گروپ‌هد و فنجان
  coffeeMachine: (
    <>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M5 8.4h8.2M7 6.2h2.4" />
      <path d="M10.4 12.6v2.6" />
      <path d="M8 17.6h6" />
      <path d="M16.6 10.4v5.4" />
    </>
  ),
  // آسیاب قهوه: هاپر و بدنه‌ی باریک
  coffeeGrinder: (
    <>
      <path d="M8 3.2h8l1.4 6H6.6z" />
      <rect x="7" y="9.2" width="10" height="11.6" rx="1.8" />
      <path d="M10 13h4M9.4 16.4h5.2" />
    </>
  ),
  cabinetBase: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M12 4v16M4 8.4h16M9 11v1.8M15 11v1.8" />
    </>
  ),
  cabinetWall: (
    <>
      <rect x="4" y="3.4" width="16" height="11" rx="2" />
      <path d="M12 3.4v11M9.4 7.6v1.6M14.6 7.6v1.6M6.6 20.4h10.8" stroke-dasharray="0 0 2 2.6" />
    </>
  ),
  cabinetTall: (
    <>
      <rect x="6" y="2.6" width="12" height="18.8" rx="2" />
      <path d="M6 9.2h12M6 15h12M9.4 6v1.6M14.6 11.6v1.6M9.4 17.4v1.6" />
    </>
  ),
  fridgeSingle: (
    <>
      <rect x="6" y="2.4" width="12" height="19.2" rx="2" />
      <path d="M6 12.4h12" />
      <path d="M14.6 6v3.6M14.6 15v3.4" />
    </>
  ),
  fridgeTwin: (
    <>
      <rect x="2.8" y="3.6" width="8" height="16.8" rx="1.8" />
      <rect x="13.2" y="3.6" width="8" height="16.8" rx="1.8" />
      <path d="M8.8 6.6v3.2M15.2 6.6v3.2" />
    </>
  ),
  fridgeSide: (
    <>
      <rect x="3.6" y="2.6" width="16.8" height="18.8" rx="2" />
      <path d="M10 2.6v18.8" />
      <path d="M8.2 7v4M11.8 7v4M6.6 12.4h2.2" />
    </>
  ),
  dishwasher: (
    <>
      <rect x="3.8" y="3.6" width="16.4" height="16.8" rx="2" />
      <path d="M3.8 8.2h16.4M8 15.6h8" />
      <circle cx="6.6" cy="6" r="0.9" />
    </>
  ),
  microwave: (
    <>
      <rect x="2.8" y="6" width="18.4" height="12" rx="2" />
      <rect x="5.2" y="8.4" width="8.6" height="7.2" rx="1" />
      <path d="M16.2 8.6h2.4M16.2 11.2h2.4M16.2 13.8h2.4" />
    </>
  ),
  dishwasherBox: (
    <>
      <rect x="3.6" y="3.4" width="16.8" height="17.2" rx="2" />
      <rect x="7" y="7.4" width="10" height="9.8" rx="1.4" strokeDasharray="3.4 2.6" />
      <path d="M3.6 7.2h16.8" />
    </>
  ),
  washerBox: (
    <>
      <rect x="3.6" y="3.4" width="16.8" height="17.2" rx="2" />
      <circle cx="12" cy="12.2" r="4.4" strokeDasharray="3.4 2.6" />
      <path d="M3.6 7.2h16.8" />
    </>
  ),
  extraPanel: (
    <>
      <rect x="9.8" y="2.8" width="4.4" height="18.4" rx="1.2" />
      <path d="M12 7v10" strokeDasharray="1.8 2.4" />
      <path d="M5.6 5.4h2M5.6 12h2M5.6 18.6h2M16.4 5.4h2M16.4 12h2M16.4 18.6h2" />
    </>
  ),
  washer: (
    <>
      <rect x="3.8" y="3.6" width="16.4" height="16.8" rx="2" />
      <path d="M3.8 8.2h16.4" />
      <circle cx="12" cy="14.6" r="3.6" />
      <circle cx="12" cy="14.6" r="1.4" />
    </>
  ),
  stove: (
    <>
      <rect x="3.6" y="6.4" width="16.8" height="13.6" rx="2" />
      <path d="M3.6 11.4h16.8M7 15.6h10" />
      <circle cx="7.6" cy="9" r="1" />
      <circle cx="12" cy="9" r="1" />
      <circle cx="16.4" cy="9" r="1" />
    </>
  ),
  hob: (
    <>
      <rect x="2.8" y="7.6" width="18.4" height="9" rx="2" />
      <circle cx="8" cy="11" r="1.6" />
      <circle cx="16" cy="11" r="1.6" />
      <circle cx="8" cy="14.4" r="1.1" />
      <circle cx="16" cy="14.4" r="1.1" />
    </>
  ),
  sink: (
    <>
      <rect x="2.8" y="9" width="18.4" height="9.6" rx="2" />
      <path d="M7 9v9.6M12 9v9.6" />
      <path d="M12 9V6.4a1.6 1.6 0 0 1 1.6-1.6h1.8" />
    </>
  ),
  hood: (
    <>
      <path d="M4.6 11.6h14.8L17 17.8H7L4.6 11.6Z" />
      <path d="M9.4 11.6V5.4h5.2v6.2M7 20.6h10" />
    </>
  ),
  oven: (
    <>
      <rect x="3.8" y="4.6" width="16.4" height="14.8" rx="2" />
      <path d="M3.8 9.4h16.4" />
      <rect x="7" y="11.6" width="10" height="5.2" rx="1.2" />
      <circle cx="6.4" cy="7" r="0.8" />
      <circle cx="9.4" cy="7" r="0.8" />
    </>
  ),
  // محیط کار حرفه‌ای: دو فضای کاری کنار هم (سمت راست نقشه، سمت چپ سه‌بعدی)
  screens: (
    <>
      <rect x="2.6" y="4.4" width="18.8" height="15.2" rx="2.2" />
      <path d="M13.4 4.4v15.2" />
      <path d="M6 15.4l2.6-3.2 2 2.2" />
      <path d="M5.6 9.6h4.8" />
    </>
  ),
  // بستن/باز کردن نوار کنار
  panel: (
    <>
      <rect x="3" y="4.2" width="18" height="15.6" rx="2.2" />
      <path d="M9.4 4.2v15.6" />
      <path d="M13.4 9.8 16 12l-2.6 2.2" />
    </>
  ),
  // برچسب قطعه
  tag: (
    <>
      <path d="M11.6 3.4H20v8.4l-8.6 8.6a1.6 1.6 0 0 1-2.3 0l-6.1-6.1a1.6 1.6 0 0 1 0-2.3Z" />
      <circle cx="16.2" cy="7.4" r="1.4" />
    </>
  ),
  // سند تأیید طرح
  fileText: (
    <>
      <path d="M6.2 3.4h7.6l4.4 4.4v12.8H6.2Z" />
      <path d="M13.4 3.4v4.8h4.8M9 12.6h6.4M9 16.4h6.4" />
    </>
  ),
  // پشتیبان‌گیری
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7.4" ry="2.8" />
      <path d="M4.6 6v12c0 1.6 3.3 2.8 7.4 2.8s7.4-1.2 7.4-2.8V6" />
      <path d="M4.6 12c0 1.6 3.3 2.8 7.4 2.8s7.4-1.2 7.4-2.8" />
    </>
  ),
  // بازگردانی تغییر (Ctrl+Z)
  undo: (
    <>
      <path d="M8.4 6.4 4 10.8l4.4 4.4" />
      <path d="M4 10.8h9.4a5.4 5.4 0 0 1 0 10.8H9.6" />
    </>
  ),
  // تکرار تغییر (Ctrl+Shift+Z)
  redo: (
    <>
      <path d="M15.6 6.4 20 10.8l-4.4 4.4" />
      <path d="M20 10.8h-9.4a5.4 5.4 0 0 0 0 10.8h3.8" />
    </>
  ),
  // عکس/اسکرین‌شات سه‌بعدی
  camera: (
    <>
      <path d="M3.4 8.4h3.4l1.6-2.4h6.4l1.6 2.4h3.2v10.6H3.4Z" />
      <circle cx="11.6" cy="13.4" r="3.2" />
    </>
  ),
  // ارائه (تمام‌صفحه)
  expand: (
    <>
      <path d="M4 8.6V4h4.6M15.4 4H20v4.6M20 15.4V20h-4.6M8.6 20H4v-4.6" />
    </>
  ),
  // بزرگ‌نمایی نقشه
  zoomIn: (
    <>
      <circle cx="10.4" cy="10.4" r="6.2" />
      <path d="M15 15l5.2 5.2" />
      <path d="M10.4 7.6v5.6M7.6 10.4h5.6" />
    </>
  ),
  // کوچک‌نمایی نقشه
  zoomOut: (
    <>
      <circle cx="10.4" cy="10.4" r="6.2" />
      <path d="M15 15l5.2 5.2" />
      <path d="M7.6 10.4h5.6" />
    </>
  ),
  // پیمایش (دست)
  hand: (
    <>
      <path d="M8.4 12.6V6.8a1.5 1.5 0 0 1 3 0v4.6" />
      <path d="M11.4 11.4V5.6a1.5 1.5 0 0 1 3 0v5.8" />
      <path d="M14.4 11.6V7.8a1.5 1.5 0 0 1 3 0V15a5.2 5.2 0 0 1-5.2 5.2h-1a5.2 5.2 0 0 1-4.1-2l-2-2.9a1.5 1.5 0 0 1 2.3-1.9l2 2" />
    </>
  ),
  // اندازه‌گذاری
  measure: (
    <>
      <path d="M3.4 9.4h17.2v5.2H3.4Z" />
      <path d="M7.4 9.4v2.6M12 9.4v3.4M16.6 9.4v2.6" />
    </>
  ),
  // QR: سه مربع گوشه + ماژول‌های پراکنده (برای دکمه‌ی QR در برچسب قطعات)
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 19v2" />
    </>
  ),
}

export default function Icon({ name, size = 18, className = '', strokeWidth = 1.7 }) {
  const body = PATHS[name]
  if (!body) return null
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {body}
    </svg>
  )
}
