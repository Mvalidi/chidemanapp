// لایسنس مجموعه: خواندن، بررسی امضا و وضعیت روزهای باقی‌مانده.
// توکن امضاشده از سرور لایسنس می‌آید (server/license-server.mjs) و با همان کلید امضا می‌شود.
// آدرس پیش‌فرض: در بیلد نهایی از فایل .env.production خوانده می‌شود (https://chidmanvalidi.ir/licensing)
export const DEFAULT_LICENSE_SERVER = import.meta.env?.VITE_LICENSE_SERVER || 'http://localhost:4100'
// باید با SECRET در server/license-server.mjs یکی باشد (پیش‌فرض هر دو همین است؛
// اگر سرور با CABINET_LICENSE_SECRET اجرا شود، این مقدار را هم عوض و برنامه را دوباره بسازید)
export const LICENSE_SECRET = 'zaribaf-cabinet-license-2026'
// اگر بیش از این تعداد روز از آخرین بررسی آنلاین گذشته باشد، «نیاز به اتصال» نشان داده می‌شود
// (با OFFLINE_GRACE_DAYS در electron/main.js یکی باشد)
export const OFFLINE_GRACE_DAYS = 7

export const DEFAULT_LICENSE = {
  serverUrl: DEFAULT_LICENSE_SERVER,
  key: '',
  token: '',
  businessName: '',
  expiresAt: '',
  verifiedAt: '',
  signatureOk: false,
}

const DAY = 86400000
const enc = new TextEncoder()

function toB64url(bytes) {
  let bin = ''
  bytes.forEach((b) => {
    bin += String.fromCharCode(b)
  })
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64url(text) {
  const b64 = String(text).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// بدنه‌ی توکن بدون بررسی امضا (برای نمایش فوری نام و تاریخ)
export function parseToken(token) {
  if (!token || typeof token !== 'string') return null
  const [body] = token.split('.')
  if (!body) return null
  try {
    return JSON.parse(new TextDecoder().decode(fromB64url(body)))
  } catch {
    return null
  }
}

// بررسی امضای توکن با WebCrypto. خروجی null یعنی مرورگر WebCrypto ندارد (مثلاً باز کردن فایل با file://)
export async function verifyToken(token, secret = LICENSE_SECRET) {
  if (!token || typeof token !== 'string') return false
  const [body, signature] = token.split('.')
  if (!body || !signature) return false
  const subtle = globalThis.crypto && globalThis.crypto.subtle
  if (!subtle) return null
  try {
    const key = await subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
    const signatureBytes = fromB64url(signature)
    // امضای غیراستاندارد (بیت‌های اضافه در آخر رشته) پذیرفته نشود
    if (toB64url(signatureBytes) !== signature) return false
    return await subtle.verify('HMAC', key, signatureBytes, enc.encode(body))
  } catch {
    return false
  }
}

// تعداد روز باقی‌مانده تا تاریخ اعتبار (منفی یعنی گذشته)
export function daysLeft(expiresAt, now = Date.now()) {
  if (!expiresAt) return null
  const exp = Date.parse(`${String(expiresAt).slice(0, 10)}T00:00:00`)
  if (!Number.isFinite(exp)) return null
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((exp - today.getTime()) / DAY)
}

export function formatLicenseDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('fa-IR')
  } catch {
    return String(iso)
  }
}

// وضعیت نمایشی: فعال / نزدیک انقضا / منقضی / فعال‌نشده
export function licenseState(record, now = Date.now()) {
  const rec = { ...DEFAULT_LICENSE, ...(record || {}) }
  const payload = parseToken(rec.token)
  const key = (payload && payload.k) || rec.key || ''
  const businessName = (payload && payload.n) || rec.businessName || ''
  const expiresAt = (payload && payload.exp) || rec.expiresAt || ''
  const days = expiresAt ? daysLeft(expiresAt, now) : null
  const verifiedAt = rec.verifiedAt || ''
  const sinceCheck = verifiedAt ? Math.floor((now - Date.parse(verifiedAt)) / DAY) : null
  const needsConnection = Boolean(key) && (sinceCheck === null || sinceCheck > OFFLINE_GRACE_DAYS)

  let status = 'inactive'
  if (key && days !== null) status = days < 0 ? 'expired' : days <= 14 ? 'soon' : 'active'

  const STATUS_LABELS = {
    active: 'فعال',
    soon: 'نزدیک انقضا',
    expired: 'منقضی شده',
    inactive: 'فعال نشده',
  }

  return { key, businessName, expiresAt, days, status, statusLabel: STATUS_LABELS[status], verifiedAt, needsConnection }
}

// آدرس‌های ممکن API. نسخه‌ی Node فقط /api/license/status را دارد، ولی هاست‌های PHP که
// mod_rewrite را اجرا نمی‌کنند، همین مسیر را با ۳۰۱ به پوشه‌ی /api/license/status/ می‌فرستند و
// پاسخ ۳۰۱ هدر CORS ندارد؛ مرورگر آن را بلاک می‌کند. پس مسیر مستقیم license.php هم امتحان می‌شود.
function endpointCandidates(base, key) {
  const q = `?key=${encodeURIComponent(key)}`
  return [`${base}/api/license/status${q}`, `${base}/license.php${q}`]
}

// گرفتن وضعیت لایسنس از سرور مدیر. خروجی: { token, license }
export async function fetchLicenseStatus(serverUrl, key) {
  const base = String(serverUrl || DEFAULT_LICENSE_SERVER).trim().replace(/\/+$/, '')
  if (!key) throw new Error('کلید لایسنس را وارد کنید.')
  let res = null
  let data = null
  for (const url of endpointCandidates(base, key)) {
    let r
    try {
      r = await fetch(url, { headers: { accept: 'application/json' } })
    } catch {
      continue // CORS/شبکه: مسیر بعدی را امتحان کن
    }
    let json = null
    try {
      json = await r.json()
    } catch {
      json = null // پاسخ HTML (مثلاً صفحه‌ی خطای هاست)
    }
    if (!json || typeof json !== 'object') continue
    res = r
    data = json
    break
  }
  if (!data) throw new Error('اتصال به سرور لایسنس برقرار نشد. آدرس سرور و اتصال شبکه را بررسی کنید.')
  if (res.status === 404) throw new Error('این کلید لایسنس در سرور ثبت نشده است.')
  if (res.status === 403) throw new Error('این لایسنس توسط مدیر غیرفعال شده است.')
  // سرور PHP خطاها را با کد ۲۰۰ و کلید error می‌فرستد (هاست‌های اشتراکی بدنه‌ی ۴xx/۵xx را عوض می‌کنند)
  if (data.error === 'not-found') throw new Error('این کلید لایسنس در سرور ثبت نشده است.')
  if (data.error === 'revoked') throw new Error('این لایسنس توسط مدیر غیرفعال شده است.')
  if (data.error) throw new Error(data.message || 'سرور لایسنس پاسخ درستی نداد.')
  if (!res.ok) throw new Error(data.message || 'سرور لایسنس پاسخ درستی نداد.')
  if (!data.token) throw new Error('پاسخ سرور ناقص است.')
  return data
}
