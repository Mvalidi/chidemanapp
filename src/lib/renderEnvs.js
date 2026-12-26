// محیط‌های آماده‌ی رندر سه‌بعدی: پس‌زمینه، رنگ/شدت نور خورشید و نیم‌کره، نور محیطی و exposure.
// «روشن» همان استودیوی پیش‌فرض است؛ «شب» نور گرم و کم با پس‌زمینه‌ی تیره؛ «گالری» پس‌زمینه‌ی
// تیره‌ی خنثی با نور خنک‌تر (برای عکس‌های کاتالوگ).
export const ENV_PRESETS = [
  { id: 'studio', label: 'روشن (استودیو)', bg: 0xf1f5f9, sun: 0xffffff, sunI: 1.9, sky: 0xffffff, ground: 0x94a3b8, hemiI: 0.35, env: 0.5, exposure: 0.92 },
  { id: 'night', label: 'شب (نور گرم)', bg: 0x0b1220, sun: 0xffb37a, sunI: 0.7, sky: 0x9fb4d6, ground: 0x1e293b, hemiI: 0.26, env: 0.16, exposure: 0.96 },
  { id: 'gallery', label: 'گالری (تیره)', bg: 0x23272e, sun: 0xeef2ff, sunI: 1.35, sky: 0xdfe7f5, ground: 0x475569, hemiI: 0.3, env: 0.36, exposure: 1 },
]

export function envPresetOf(id) {
  return ENV_PRESETS.find((e) => e.id === id) || ENV_PRESETS[0]
}
