// سرور لایسنس و پنل مدیر (بدون هیچ وابستگی خارجی؛ فقط ماژول‌های خود Node).
// اجرا:  ADMIN_PASSWORD=رمز-دلخواه  node server/license-server.mjs
// آدرس پیش‌فرض: http://localhost:4100   ·   پنل مدیر: http://localhost:4100/admin
//
// هر لایسنس یک توکن امضاشده (HMAC-SHA256) برمی‌گرداند: base64url(payload).base64url(signature)
// payload = { k: کلید لایسنس, n: نام مجموعه, exp: تاریخ انقضا (YYYY-MM-DD), iat: تاریخ صدور }
// برنامه‌ی کارفرما با همان LICENSE_SECRET (در src/lib/license.js) امضا را چک می‌کند.
import { createServer } from 'node:http'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const DATA_DIR = join(HERE, 'data')
const DB_FILE = join(DATA_DIR, 'db.json')
const ADMIN_FILE = join(HERE, 'admin.html')
const PORT = Number(process.env.PORT || 4100)
// کلید امضای توکن؛ اگر تغییر کند، باید در src/lib/license.js هم عوض و برنامه دوباره ساخته شود
const SECRET = process.env.CABINET_LICENSE_SECRET || 'zaribaf-cabinet-license-2026'
const SESSION_HOURS = 12

// رمز مدیر: از متغیر محیطی؛ اگر نبود یک رمز تصادفی ساخته و در کنسول چاپ می‌شود
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || randomBytes(6).toString('hex')

const sessions = new Map() // token → زمان انقضا
const DAY_MS = 86400000

const b64url = (buf) => Buffer.from(buf).toString('base64url')

function sign(payload) {
  const body = b64url(JSON.stringify(payload))
  const mac = createHmac('sha256', SECRET).update(body).digest()
  return `${body}.${b64url(mac)}`
}

const isoDay = (d) => new Date(d).toISOString().slice(0, 10)
const todayIso = () => isoDay(Date.now())
const addDays = (iso, days) => isoDay(new Date(iso).getTime() + days * DAY_MS)
const daysBetween = (fromIso, toIso) => Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / DAY_MS)

const daysLeft = (license) => daysBetween(todayIso(), license.expiresAt)

function makeKey() {
  const part = () => randomBytes(2).toString('hex').toUpperCase()
  return `ZB-${part()}-${part()}-${part()}`
}

// ── ذخیره‌سازی روی فایل JSON ───────────────────────────────────────────────
let db = { licenses: [] }

async function loadDb() {
  if (!existsSync(DATA_DIR)) await mkdir(DATA_DIR, { recursive: true })
  if (!existsSync(DB_FILE)) return
  try {
    const parsed = JSON.parse(await readFile(DB_FILE, 'utf8'))
    db = { licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [] }
  } catch (err) {
    console.error('db.json خوانده نشد:', err.message)
  }
}

let saveTimer = null
function saveDb() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    writeFile(DB_FILE, JSON.stringify(db, null, 2)).catch((err) => console.error('ذخیره‌ی db.json ناموفق:', err.message))
  }, 50)
}

function logAction(license, action) {
  license.log = Array.isArray(license.log) ? license.log : []
  license.log.push({ at: new Date().toISOString(), action })
  if (license.log.length > 100) license.log = license.log.slice(-100)
}

// ── کمکی‌های HTTP ──────────────────────────────────────────────────────────
function sendJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

function sendFile(res, status, text, type) {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' })
  res.end(text)
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 1e6) req.destroy()
    })
    req.on('end', () => {
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        resolve({})
      }
    })
  })
}

function parseCookies(req) {
  const out = {}
  ;(req.headers.cookie || '').split(';').forEach((part) => {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  })
  return out
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  if (ba.length !== bb.length) return false
  return timingSafeEqual(ba, bb)
}

function isAdmin(req) {
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const token = bearer || parseCookies(req).admin
  if (!token) return false
  const exp = sessions.get(token)
  if (!exp) return false
  if (exp < Date.now()) {
    sessions.delete(token)
    return false
  }
  return true
}

const publicLicense = (l) => ({
  key: l.key,
  businessName: l.businessName,
  createdAt: l.createdAt,
  expiresAt: l.expiresAt,
  active: l.active !== false,
  daysLeft: daysLeft(l),
  note: l.note || '',
})

function tokenFor(license) {
  return sign({ k: license.key, n: license.businessName, exp: license.expiresAt, iat: isoDay(license.createdAt) })
}

function findLicense(key) {
  return db.licenses.find((l) => l.key === String(key || '').trim().toUpperCase())
}

// ── مسیرها ────────────────────────────────────────────────────────────────
async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const path = url.pathname.replace(/\/+$/, '') || '/'

  if (req.method === 'OPTIONS') return sendJson(res, 204, {})

  if (path === '/admin' || path === '/' || path === '/admin/index.html') {
    if (!existsSync(ADMIN_FILE)) return sendFile(res, 500, 'admin.html پیدا نشد', 'text/plain; charset=utf-8')
    return sendFile(res, 200, await readFile(ADMIN_FILE, 'utf8'), 'text/html; charset=utf-8')
  }

  if (path === '/api/health') return sendJson(res, 200, { ok: true, time: new Date().toISOString() })

  // وضعیت لایسنس برای برنامه‌ی کارفرما: توکن امضاشده
  if (path === '/api/license/status') {
    const license = findLicense(url.searchParams.get('key'))
    if (!license) return sendJson(res, 404, { error: 'not-found', message: 'چنین لایسنسی ثبت نشده است.' })
    if (license.active === false) return sendJson(res, 403, { error: 'revoked', message: 'این لایسنس غیرفعال شده است.' })
    return sendJson(res, 200, { token: tokenFor(license), license: publicLicense(license) })
  }

  if (path === '/api/admin/login' && req.method === 'POST') {
    const body = await readBody(req)
    if (!safeEqual(body.password || '', ADMIN_PASSWORD)) return sendJson(res, 401, { error: 'bad-password' })
    const token = randomBytes(24).toString('hex')
    sessions.set(token, Date.now() + SESSION_HOURS * 3600 * 1000)
    res.setHeader('set-cookie', `admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_HOURS * 3600}`)
    return sendJson(res, 200, { ok: true, token })
  }

  if (path === '/api/admin/logout' && req.method === 'POST') {
    const token = parseCookies(req).admin
    if (token) sessions.delete(token)
    res.setHeader('set-cookie', 'admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
    return sendJson(res, 200, { ok: true })
  }

  if (path.startsWith('/api/admin/')) {
    if (!isAdmin(req)) return sendJson(res, 401, { error: 'unauthorized' })

    if (path === '/api/admin/licenses' && req.method === 'GET') {
      const list = db.licenses
        .map((l) => ({ ...publicLicense(l), log: l.log || [] }))
        .sort((a, b) => a.businessName.localeCompare(b.businessName, 'fa'))
      return sendJson(res, 200, { licenses: list })
    }

    if (path === '/api/admin/licenses' && req.method === 'POST') {
      const body = await readBody(req)
      const businessName = String(body.businessName || '').trim()
      const days = Math.max(1, Math.round(Number(body.days) || 0))
      if (!businessName || !days) return sendJson(res, 400, { error: 'bad-input', message: 'نام مجموعه و تعداد روز لازم است.' })
      const key = String(body.key || '').trim().toUpperCase() || makeKey()
      if (findLicense(key)) return sendJson(res, 409, { error: 'duplicate', message: 'این کلید لایسنس قبلاً ثبت شده است.' })
      const license = {
        key,
        businessName,
        createdAt: new Date().toISOString(),
        expiresAt: addDays(todayIso(), days),
        active: true,
        note: String(body.note || ''),
        log: [],
      }
      logAction(license, `صدور لایسنس ${days} روزه`)
      db.licenses.push(license)
      saveDb()
      return sendJson(res, 201, { license: publicLicense(license) })
    }

    const m = path.match(/^\/api\/admin\/licenses\/([^/]+)(?:\/(renew|toggle|update))?$/)
    if (m) {
      const license = findLicense(decodeURIComponent(m[1]))
      if (!license) return sendJson(res, 404, { error: 'not-found' })
      const action = m[2]

      if (!action && req.method === 'GET') {
        return sendJson(res, 200, { license: { ...publicLicense(license), log: license.log || [] } })
      }

      if (action === 'renew' && req.method === 'POST') {
        const body = await readBody(req)
        const days = Math.round(Number(body.days) || 0)
        if (!days) return sendJson(res, 400, { error: 'bad-days', message: 'تعداد روز تمدید لازم است.' })
        // تمدید از تاریخ انقضای فعلی اگر هنوز نگذشته باشد، وگرنه از امروز
        const base = daysLeft(license) > 0 ? license.expiresAt : todayIso()
        license.expiresAt = addDays(base, days)
        license.active = true
        logAction(license, `تمدید ${days} روزه تا ${license.expiresAt}`)
        saveDb()
        return sendJson(res, 200, { license: publicLicense(license) })
      }

      if (action === 'toggle' && req.method === 'POST') {
        license.active = license.active === false
        logAction(license, license.active ? 'فعال‌سازی' : 'غیرفعال‌سازی')
        saveDb()
        return sendJson(res, 200, { license: publicLicense(license) })
      }

      if (action === 'update' && req.method === 'POST') {
        const body = await readBody(req)
        if (body.businessName !== undefined) {
          const name = String(body.businessName).trim()
          if (!name) return sendJson(res, 400, { error: 'bad-name', message: 'نام مجموعه نمی‌تواند خالی باشد.' })
          license.businessName = name
        }
        if (body.expiresAt !== undefined) {
          const exp = String(body.expiresAt).slice(0, 10)
          if (!/^\d{4}-\d{2}-\d{2}$/.test(exp)) {
            return sendJson(res, 400, { error: 'bad-date', message: 'تاریخ باید به شکل YYYY-MM-DD باشد.' })
          }
          license.expiresAt = exp
        }
        if (body.note !== undefined) license.note = String(body.note)
        logAction(license, 'ویرایش دستی')
        saveDb()
        return sendJson(res, 200, { license: publicLicense(license) })
      }

      if (!action && req.method === 'DELETE') {
        db.licenses = db.licenses.filter((l) => l.key !== license.key)
        saveDb()
        return sendJson(res, 200, { ok: true })
      }
      return sendJson(res, 405, { error: 'method-not-allowed' })
    }

    return sendJson(res, 404, { error: 'not-found' })
  }

  return sendJson(res, 404, { error: 'not-found' })
}

await loadDb()
createServer((req, res) => {
  handle(req, res).catch((err) => {
    console.error(err)
    sendJson(res, 500, { error: 'server-error', message: err.message })
  })
}).listen(PORT, () => {
  console.log(`سرور لایسنس روی http://localhost:${PORT} بالا آمد`)
  console.log(`پنل مدیر: http://localhost:${PORT}/admin`)
  if (!process.env.ADMIN_PASSWORD) console.log(`رمز مدیر ساخته‌شده (فقط برای همین بار): ${ADMIN_PASSWORD}`)
  console.log(`تعداد لایسنس‌های ثبت‌شده: ${db.licenses.length}`)
})
