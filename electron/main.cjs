// پوسته‌ی دسکتاپ (Electron): پنجره‌ی برنامه، بررسی لایسنس پیش از باز شدن، و آپدیت خودکار.
//
// ترتیب کار:
// ۱) در شروع، فایل لایسنس این دستگاه (userData/license.json) خوانده و امضا/اعتبارش بررسی می‌شود.
// ۲) اگر معتبر و تازه باشد پنجره مستقیم باز می‌شود؛ اگر قدیمی باشد یک بار آنلاین تازه می‌شود.
// ۳) اگر معتبر نبود، وضعیت به renderer داده می‌شود و صفحه‌ی «فعال‌سازی» نمایش داده می‌شود.
// ۴) در نسخه‌ی نصب‌شده، آپدیت خودکار از سرور (updates/latest.yml) چک می‌شود.
// فایل CommonJS است (پسوند .cjs) چون ماژول electron در ESM فقط default export دارد
// و ایمپورت نام‌دار از آن کار نمی‌کند.
const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const crypto = require('node:crypto')

const here = __dirname
const rootDir = path.join(here, '..')
const devServerUrl = process.env.VITE_DEV_SERVER_URL || ''
const packaged = app.isPackaged
const isDev = !packaged || Boolean(process.env.CABINET_DEV) || process.argv.includes('--dev')
// در حالت توسعه گیت لایسنس باز است؛ برای تست خود گیت: CABINET_FORCE_GATE=1
const gateForced = Boolean(process.env.CABINET_FORCE_GATE) && !process.env.CABINET_DEV
const skipLicense = isDev && !gateForced
const selftest = process.argv.includes('--selftest')

// باید با SECRET سرور لایسنس یکی باشد
const LICENSE_SECRET = process.env.CABINET_LICENSE_SECRET || 'zaribaf-cabinet-license-2026'
// مهلت استفاده‌ی آفلاین (روز) — با OFFLINE_GRACE_DAYS در src/lib/license.js یکی باشد
const OFFLINE_GRACE_DAYS = Number(process.env.CABINET_GRACE_DAYS) || 7
// آدرس پیش‌فرض سرور لایسنس (در صفحه‌ی فعال‌سازی قابل تغییر است)
const DEFAULT_SERVER =
  process.env.CABINET_LICENSE_SERVER || (isDev ? 'http://localhost:4100' : 'https://chidmanvalidi.ir/licensing')
const DAY = 86400000

let mainWindow = null
let updaterWired = false
let activeUpdater = null

// ---------------------------------------------------------------- لایسنس

function licenseFile() {
  return path.join(app.getPath('userData'), 'license.json')
}

function readLicense() {
  try {
    const json = JSON.parse(fs.readFileSync(licenseFile(), 'utf8'))
    return json && typeof json === 'object' ? json : null
  } catch {
    return null
  }
}

function writeLicense(record) {
  try {
    fs.mkdirSync(path.dirname(licenseFile()), { recursive: true })
    fs.writeFileSync(licenseFile(), JSON.stringify(record, null, 2), 'utf8')
    return true
  } catch {
    return false
  }
}

function b64url(buffer) {
  return Buffer.from(buffer).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// بدنه‌ی توکن: base64url(JSON)
function decodeToken(token) {
  const body = String(token || '').split('.')[0]
  if (!body) return null
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

// بررسی امضای HMAC-SHA256 توکن (همان الگوریتم سرور لایسنس)
function verifyToken(token) {
  const [body, signature] = String(token || '').split('.')
  if (!body || !signature) return false
  const expected = b64url(crypto.createHmac('sha256', LICENSE_SECRET).update(body).digest())
  if (expected.length !== signature.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

function daysLeft(expiresAt, now = Date.now()) {
  if (!expiresAt) return null
  const expires = Date.parse(`${String(expiresAt).slice(0, 10)}T00:00:00`)
  if (!Number.isFinite(expires)) return null
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((expires - today.getTime()) / DAY)
}

// وضعیت محلی یک رکورد لایسنس: امضا، تاریخ انقضا و کهنگی آخرین بررسی آنلاین
function evaluate(record) {
  const rec = record || {}
  const payload = decodeToken(rec.token) || {}
  const key = payload.k || rec.key || ''
  const expiresAt = payload.exp || rec.expiresAt || ''
  const businessName = payload.n || rec.businessName || ''
  const days = expiresAt ? daysLeft(expiresAt) : null
  const signatureOk = rec.token ? verifyToken(rec.token) : false
  const sinceCheck = rec.verifiedAt ? Math.floor((Date.now() - Date.parse(rec.verifiedAt)) / DAY) : null
  const stale = sinceCheck === null || sinceCheck > OFFLINE_GRACE_DAYS
  return {
    key,
    businessName,
    expiresAt,
    days,
    signatureOk,
    stale,
    sinceCheck,
    valid: Boolean(key) && signatureOk && days !== null && days >= 0,
  }
}

// مسیرهای ممکن سرور لایسنس (PHP با mod_rewrite و بدون آن)
function statusUrls(base, key) {
  const url = String(base || DEFAULT_SERVER).trim().replace(/\/+$/, '')
  const q = `?key=${encodeURIComponent(key)}`
  return [`${url}/api/license/status${q}`, `${url}/license.php${q}`]
}

function licenseError(message, reason) {
  const err = new Error(message)
  err.license = true
  err.reason = reason || 'invalid'
  return err
}

async function fetchStatus(serverUrl, key) {
  const server = String(serverUrl || DEFAULT_SERVER).trim().replace(/\/+$/, '')
  let lastError = null
  for (const url of statusUrls(server, key)) {
    let res = null
    try {
      res = await fetch(url, { headers: { accept: 'application/json' } })
    } catch (err) {
      lastError = err
      continue
    }
    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }
    if (!data || typeof data !== 'object') {
      lastError = new Error('پاسخ سرور لایسنس قابل خواندن نبود.')
      continue
    }
    if (data.error === 'not-found') throw licenseError('این کلید لایسنس در سرور ثبت نشده است.', 'not-found')
    if (data.error === 'revoked') throw licenseError('این لایسنس توسط مدیر غیرفعال شده است.', 'revoked')
    if (data.error) throw licenseError(data.message || 'سرور لایسنس پاسخ درستی نداد.')
    if (!data.token) throw licenseError('پاسخ سرور ناقص است.')
    const licenseInfo = data.license || {}
    return {
      serverUrl: server,
      key: licenseInfo.key || key,
      token: data.token,
      businessName: licenseInfo.businessName || '',
      expiresAt: licenseInfo.expiresAt || '',
      verifiedAt: new Date().toISOString(),
      signatureOk: verifyToken(data.token),
    }
  }
  throw new Error(
    lastError && lastError.message
      ? `اتصال به سرور لایسنس برقرار نشد (${lastError.message}).`
      : 'اتصال به سرور لایسنس برقرار نشد. آدرس سرور و اتصال شبکه را بررسی کنید.',
  )
}

// تصمیم شروع برنامه: قفل یا باز
async function startupCheck() {
  if (skipLicense) {
    return { locked: false, mode: 'dev', record: readLicense(), defaultServer: DEFAULT_SERVER }
  }
  const record = readLicense()
  if (!record || !record.key) {
    return { locked: true, reason: 'no-key', record: null, defaultServer: DEFAULT_SERVER }
  }
  const local = evaluate(record)
  // معتبر و تازه: بدون نیاز به شبکه
  if (local.valid && !local.stale) {
    return { locked: false, mode: 'local', record, state: local, defaultServer: record.serverUrl || DEFAULT_SERVER }
  }
  try {
    const fresh = await fetchStatus(record.serverUrl, record.key)
    writeLicense(fresh)
    const state = evaluate(fresh)
    if (state.valid) {
      return { locked: false, mode: 'online', record: fresh, state, defaultServer: fresh.serverUrl }
    }
    return {
      locked: true,
      reason: state.days !== null && state.days < 0 ? 'expired' : 'invalid',
      record: fresh,
      state,
      defaultServer: fresh.serverUrl,
    }
  } catch (err) {
    // پاسخ صریح سرور (کلید نامعتبر یا لغوشده) یعنی قفل، حتی اگر توکن محلی معتبر باشد
    if (err && err.license) {
      return {
        locked: true,
        reason: err.reason || 'invalid',
        record,
        state: local,
        message: err.message,
        defaultServer: record.serverUrl || DEFAULT_SERVER,
      }
    }
    // بدون شبکه: اگر لایسنس هنوز منقضی نشده، برنامه با هشدار باز می‌شود
    if (local.valid) {
      return {
        locked: false,
        mode: 'offline',
        record,
        state: local,
        warning: err.message,
        defaultServer: record.serverUrl,
      }
    }
    return {
      locked: true,
      reason: local.days !== null && local.days < 0 ? 'expired' : 'needs-connection',
      record,
      state: local,
      message: err.message,
      defaultServer: record.serverUrl || DEFAULT_SERVER,
    }
  }
}

// ---------------------------------------------------------------- پنجره

function createWindow(startup) {
  // آیکون پنجره در حالت اجرای مستقیم (ویندوز/لینوکس) از لوگوی رسمی می‌آید؛
  // در نسخه‌ی بسته‌بندی‌شده، آیکون exe/app را electron-builder از build/icon.png می‌سازد.
  const windowIcon = path.join(here, '..', 'build', 'icon.png')
  const win = new BrowserWindow({
    ...(fs.existsSync(windowIcon) ? { icon: windowIcon } : {}),
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    backgroundColor: '#f5f2ec',
    title: 'چیدمان',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      // وضعیت لایسنس همگام در preload خوانده می‌شود تا صفحه بدون پرش باز شود
      additionalArguments: [`--cabinet-startup=${encodeURIComponent(JSON.stringify(startup))}`],
    },
  })

  Menu.setApplicationMenu(null)
  win.setMenuBarVisibility(false)

  // لینک بیرونی با مرورگر سیستم باز شود و آدرس برنامه عوض نشود
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    const allowed = devServerUrl && url.startsWith(devServerUrl)
    if (!allowed) event.preventDefault()
  })
  // در نسخه‌ی نصب‌شده ابزار توسعه‌دهنده بسته است
  if (packaged) {
    win.webContents.on('before-input-event', (event, input) => {
      const key = String(input.key || '').toLowerCase()
      const devtools = key === 'f12' || (input.control && input.shift && (key === 'i' || key === 'j' || key === 'c'))
      if (devtools) event.preventDefault()
    })
  }

  win.once('ready-to-show', () => {
    if (!selftest) win.show()
  })
  win.on('closed', () => {
    mainWindow = null
  })

  if (devServerUrl) win.loadURL(devServerUrl)
  else win.loadFile(path.join(rootDir, 'dist', 'index.html'))
  return win
}

// ---------------------------------------------------------------- آپدیت خودکار

async function setupUpdater() {
  if (updaterWired || !packaged) return { available: false, reason: 'dev' }
  updaterWired = true
  let autoUpdater = null
  try {
    const pkg = require('electron-updater')
    autoUpdater = pkg.autoUpdater || (pkg.default && pkg.default.autoUpdater)
  } catch {
    return { available: false, reason: 'no-updater' }
  }
  activeUpdater = autoUpdater
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = true
  // آدرس جایگزین برای تست آپدیت روی سرور محلی
  if (process.env.CABINET_UPDATE_URL) {
    autoUpdater.setFeedURL({ provider: 'generic', url: process.env.CABINET_UPDATE_URL })
  }
  const send = (payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('update:status', payload)
  }

  autoUpdater.on('checking-for-update', () => send({ type: 'checking' }))
  autoUpdater.on('update-available', (info) => {
    send({ type: 'available', version: info.version })
  })
  autoUpdater.on('update-not-available', () => send({ type: 'none' }))
  autoUpdater.on('download-progress', (p) => send({ type: 'downloading', percent: Math.round(p.percent || 0) }))
  autoUpdater.on('update-downloaded', (info) => {
    send({ type: 'downloaded', version: info.version })
  })
  autoUpdater.on('error', (err) => send({ type: 'error', message: String((err && err.message) || err) }))

  try {
    await autoUpdater.checkForUpdates()
  } catch {
    // نبود اینترنت یا نبود latest.yml نباید باز شدن برنامه را خراب کند
  }
  return { available: true }
}


// ---------------------------------------------------------------- ذخیره‌سازی داده
// داده‌ی برنامه (مشتریان، پروژه‌ها، انبار، تنظیمات) یک فایل JSON در پوشه‌ی کاربر است.
// نوشتن اتمیک: اول در فایل موقت، بعد rename؛ اگر برنامه وسط نوشتن بسته شود فایل خراب نمی‌شود.
// نسخه‌ی قبلی هر چند دقیقه در backups/ آرشیو می‌شود (حداکثر ۱۲ نسخه، قدیمی‌ترها پاک می‌شوند).

function storeRoot() {
  // امکان جداسازی محل داده (برای تست و نصب‌های قابل‌حمل)
  return process.env.CABINET_STORE_DIR || app.getPath('userData')
}

function storeFile() {
  return path.join(storeRoot(), 'cabinet-data.json')
}

function backupDir() {
  return path.join(storeRoot(), 'backups')
}

let lastBackupAt = 0
const BACKUP_INTERVAL = 5 * 60 * 1000 // دست‌کم هر ۵ دقیقه یک آرشیو
const BACKUP_KEEP = 12

function readStoreJson() {
  for (const file of [storeFile(), `${storeFile()}.bak`]) {
    try {
      const json = fs.readFileSync(file, 'utf8')
      JSON.parse(json)
      return json
    } catch {
      // فایل نبود یا خوانا نبود؛ سراغ نسخه‌ی بعدی می‌رویم
    }
  }
  return ''
}

function readStore() {
  const json = readStoreJson()
  let savedAt = null
  try {
    savedAt = fs.statSync(storeFile()).mtime.toISOString()
  } catch {
    savedAt = null
  }
  return { json, file: storeFile(), savedAt, dir: path.dirname(storeFile()) }
}

function writeBackupFile(json) {
  if (!json) return null
  fs.mkdirSync(backupDir(), { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
  const file = path.join(backupDir(), `cabinet-data-${stamp}.json`)
  fs.writeFileSync(file, json, 'utf8')
  const all = listBackups().items
  all.slice(BACKUP_KEEP).forEach((item) => {
    try {
      fs.unlinkSync(path.join(backupDir(), item.name))
    } catch {
      // پاک نشد؛ مهم نیست
    }
  })
  return file
}

function listBackups() {
  try {
    const items = fs
      .readdirSync(backupDir())
      .filter((name) => name.endsWith('.json'))
      .map((name) => {
        const info = fs.statSync(path.join(backupDir(), name))
        return { name, savedAt: info.mtime.toISOString(), size: info.size }
      })
      .sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1))
    return { ok: true, dir: backupDir(), items }
  } catch {
    return { ok: true, dir: backupDir(), items: [] }
  }
}

function writeStore(json) {
  const text = String(json || '')
  try {
    JSON.parse(text)
  } catch {
    return { ok: false, error: 'داده‌ی نامعتبر' }
  }
  const file = storeFile()
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const now = Date.now()
    if (now - lastBackupAt > BACKUP_INTERVAL) {
      try {
        const previous = fs.readFileSync(file, 'utf8')
        JSON.parse(previous)
        writeBackupFile(previous)
        lastBackupAt = now
      } catch {
        // دفعه‌ی اول یا فایل قبلی نبود
      }
    }
    const tmp = `${file}.tmp`
    try {
      fs.writeFileSync(file, text, 'utf8')
    } catch {
      // اگر نوشتن مستقیم نشد (قفل فایل)، نسخه‌ی قبلی را نگه می‌داریم و از .bak استفاده می‌کنیم
      fs.copyFileSync(file, `${file}.bak`)
      fs.writeFileSync(file, text, 'utf8')
    } finally {
      try {
        fs.unlinkSync(tmp)
      } catch {
        // فایل موقت وجود نداشت
      }
    }
    return { ok: true, file, savedAt: new Date().toISOString() }
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) }
  }
}

// ---------------------------------------------------------------- IPC

function safeUpdaterModule() {
  try {
    return require('electron-updater')
  } catch {
    return null
  }
}

function registerIpc() {
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    packaged,
    dev: isDev,
    platform: process.platform,
    licenseFile: licenseFile(),
    defaultServer: DEFAULT_SERVER,
    gateDisabled: skipLicense,
    // آیا بسته‌بندی آپدیت‌کننده در دسترس است (برای پشتیبانی)
    updater: Boolean(safeUpdaterModule()),
  }))

  // فعال‌سازی/تمدید: درخواست به سرور از فرایند اصلی (بدون محدودیت CORS)
  ipcMain.handle('license:activate', async (_event, payload) => {
    const serverUrl = String((payload && payload.serverUrl) || DEFAULT_SERVER).trim()
    const key = String((payload && payload.key) || '').trim().toUpperCase()
    if (!key) return { ok: false, error: 'کلید لایسنس را وارد کنید.' }
    try {
      const fresh = await fetchStatus(serverUrl, key)
      if (!fresh.signatureOk) {
        return { ok: false, error: 'امضای لایسنس تأیید نشد (کلید امضای برنامه با سرور یکی نیست).' }
      }
      writeLicense(fresh)
      const state = evaluate(fresh)
      if (!state.valid) {
        return {
          ok: false,
          error: state.days !== null && state.days < 0 ? 'اعتبار این لایسنس تمام شده است.' : 'این لایسنس معتبر نیست.',
          record: fresh,
          state,
        }
      }
      return { ok: true, record: fresh, state }
    } catch (err) {
      return { ok: false, error: err.message }
    }
  })

  // بررسی وضعیت (دکمه‌ی «بررسی دوباره» در برنامه)
  ipcMain.handle('license:state', async () => {
    const record = readLicense()
    if (!record || !record.key) return { locked: true, reason: 'no-key', defaultServer: DEFAULT_SERVER }
    const local = evaluate(record)
    if (local.valid && !local.stale) {
      return { locked: false, mode: 'local', record, state: local, defaultServer: record.serverUrl }
    }
    try {
      const fresh = await fetchStatus(record.serverUrl, record.key)
      writeLicense(fresh)
      const state = evaluate(fresh)
      return { locked: !state.valid, mode: 'online', record: fresh, state, defaultServer: fresh.serverUrl }
    } catch (err) {
      return {
        locked: !local.valid,
        mode: 'offline',
        record,
        state: local,
        message: err.message,
        defaultServer: record.serverUrl || DEFAULT_SERVER,
      }
    }
  })

  ipcMain.handle('license:clear', () => {
    try {
      fs.unlinkSync(licenseFile())
    } catch {
      // فایل وجود نداشت
    }
    return { ok: true }
  })

  // همگام‌سازی لایسنس صفحه‌ی «حساب کاربری» با فایل این دستگاه (برای بررسی شروع بعدی)
  ipcMain.handle('license:sync', (_event, record) => {
    if (!record || !record.key || !record.token) return { ok: false }
    writeLicense({
      serverUrl: record.serverUrl || DEFAULT_SERVER,
      key: record.key,
      token: record.token,
      businessName: record.businessName || '',
      expiresAt: record.expiresAt || '',
      verifiedAt: record.verifiedAt || new Date().toISOString(),
      signatureOk: verifyToken(record.token),
    })
    return { ok: true }
  })

  // ---------------------------------------------------------- عکس‌ها روی دیسک
  // عکس‌های کاربر دیگر داخل cabinet-data.json نیستند؛ هر عکس یک فایل در پوشه‌ی images
  // کنار فایل داده است و JSON فقط شناسه‌ی آن را دارد (فایل داده سبک و ذخیره/بکاپ سریع می‌ماند).
  function imagesDir() {
    return path.join(storeRoot(), 'images')
  }

  function imageFile(id) {
    const text = String(id || '')
    const safe = text.replace(/[^a-zA-Z0-9_-]/g, '')
    if (!safe || safe !== text) return ''
    return path.join(imagesDir(), safe)
  }

  function writeImageFile(id, dataUrl) {
    const file = imageFile(id)
    const match = /^data:image\/[a-z0-9.+-]+;base64,(.+)$/i.exec(String(dataUrl || ''))
    if (!file || !match) return false
    try {
      fs.mkdirSync(imagesDir(), { recursive: true })
      const tmp = `${file}.tmp`
      fs.writeFileSync(tmp, Buffer.from(match[1], 'base64'))
      fs.renameSync(tmp, file)
      return true
    } catch {
      return false
    }
  }

  function readImageFile(id) {
    const file = imageFile(id)
    if (!file) return ''
    try {
      const buf = fs.readFileSync(file)
      // نوع عکس از دو بایت اول (PNG یا JPEG)
      const mime = buf[0] === 0x89 && buf[1] === 0x50 ? 'image/png' : 'image/jpeg'
      return `data:${mime};base64,${buf.toString('base64')}`
    } catch {
      return ''
    }
  }

  ipcMain.on('image:write', (event, id, dataUrl) => {
    event.returnValue = writeImageFile(id, dataUrl)
  })

  ipcMain.on('image:read', (event, id) => {
    event.returnValue = readImageFile(id)
  })

  ipcMain.handle('image:remove', (_event, id) => {
    try {
      fs.unlinkSync(imageFile(id))
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })

  // ---------------------------------------------------------- ذخیره‌سازی داده
  // داده‌های برنامه در پوشه‌ی کاربر (userData) به‌صورت فایل JSON نگه‌داری می‌شود، نه localStorage.
  // نوشتن اتمیک است (tmp + rename) و نسخه‌ی قبلی هر چند دقیقه یک بار در پوشه‌ی backups آرشیو می‌شود،
  // پس پاک شدن کش مرورگر یا بسته‌شدن ناگهانی برنامه داده را از بین نمی‌برد.
  ipcMain.on('store:read', (event) => {
    event.returnValue = readStore()
  })

  ipcMain.handle('store:write', (_event, json) => writeStore(json))

  ipcMain.handle('store:list', () => listBackups())

  ipcMain.handle('store:restore', (_event, name) => {
    try {
      const file = path.join(backupDir(), path.basename(String(name || '')))
      const json = fs.readFileSync(file, 'utf8')
      JSON.parse(json)
      return { ok: true, json }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) }
    }
  })

  ipcMain.handle('store:backup', () => {
    try {
      return { ok: true, file: writeBackupFile(readStoreJson()) }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) }
    }
  })

  ipcMain.handle('store:export', async (event, json) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const stamp = new Date().toISOString().slice(0, 10)
    const res = await dialog.showSaveDialog(win, {
      title: 'خروجی گرفتن از همه‌ی داده‌ها',
      defaultPath: path.join(app.getPath('documents'), `cabinet-backup-${stamp}.json`),
      filters: [{ name: 'پشتیبان کابینت (JSON)', extensions: ['json'] }],
    })
    if (res.canceled || !res.filePath) return { ok: false, canceled: true }
    try {
      fs.writeFileSync(res.filePath, String(json || readStoreJson()), 'utf8')
      return { ok: true, file: res.filePath }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) }
    }
  })

  ipcMain.handle('store:import', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const res = await dialog.showOpenDialog(win, {
      title: 'بازیابی از فایل پشتیبان',
      properties: ['openFile'],
      filters: [{ name: 'پشتیبان کابینت (JSON)', extensions: ['json'] }],
    })
    if (res.canceled || !res.filePaths || !res.filePaths.length) return { ok: false, canceled: true }
    try {
      const json = fs.readFileSync(res.filePaths[0], 'utf8')
      JSON.parse(json)
      return { ok: true, json, file: res.filePaths[0] }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) }
    }
  })

  ipcMain.handle('store:reveal', () => {
    try {
      fs.mkdirSync(path.dirname(storeFile()), { recursive: true })
      shell.showItemInFolder(storeFile())
      return { ok: true, dir: path.dirname(storeFile()) }
    } catch {
      return { ok: false }
    }
  })

  // ذخیره‌ی صفحه‌ی جاری به PDF (سند تأیید طرح، برچسب قطعات، پیش‌فاکتور)
  ipcMain.handle('doc:pdf', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return { ok: false, error: 'پنجره پیدا نشد.' }
    const name = String((payload && payload.name) || 'cabinet-document').replace(/[\\/:*?"<>|]/g, '-')
    try {
      const pdf = await win.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        landscape: Boolean(payload && payload.landscape),
        margins: { marginType: 'default' },
      })
      const autoDir = process.env.CABINET_PDF_DIR
      let filePath = ''
      if (autoDir) {
        // حالت تست/خودکارسازی: بدون دیالوگ، مستقیم در پوشه‌ی داده‌شده
        fs.mkdirSync(autoDir, { recursive: true })
        filePath = path.join(autoDir, `${name}.pdf`)
      } else {
        const res = await dialog.showSaveDialog(win, {
          title: 'ذخیره‌ی PDF',
          defaultPath: path.join(app.getPath('documents'), `${name}.pdf`),
          filters: [{ name: 'PDF', extensions: ['pdf'] }],
        })
        if (res.canceled || !res.filePath) return { ok: false, canceled: true }
        filePath = res.filePath
      }
      fs.writeFileSync(filePath, pdf)
      return { ok: true, file: filePath }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) }
    }
  })

  ipcMain.handle('update:check', async () => {
    if (!packaged) return { ok: false, error: 'در حالت توسعه آپدیت بررسی نمی‌شود.' }
    const info = await setupUpdater()
    if (!info.available) return { ok: false, error: 'آپدیت‌کننده در دسترس نیست.' }
    return { ok: true }
  })
  ipcMain.handle('update:download', async () => {
    if (!activeUpdater) return { ok: false, error: 'آپدیت‌کننده آماده نیست.' }
    try {
      await activeUpdater.downloadUpdate()
      return { ok: true }
    } catch (error) {
      return { ok: false, error: String(error && error.message ? error.message : error) }
    }
  })
  ipcMain.handle('update:install', () => {
    if (!activeUpdater) return { ok: false, error: 'آپدیت‌کننده آماده نیست.' }
    activeUpdater.quitAndInstall()
    return { ok: true }
  })
}



// ---------------------------------------------------------------- اجرا

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    const startup = await startupCheck()
    if (selftest) {
      console.log(`STARTUP ${JSON.stringify({ locked: startup.locked, mode: startup.mode, reason: startup.reason })}`)
    }
    registerIpc()
    mainWindow = createWindow(startup)

    if (selftest) {
      const win = mainWindow
      // برای تست فعال‌سازی از داخل صفحه: CABINET_SELFTEST_KEY=... (در نسخه‌ی نهایی استفاده نمی‌شود)
      const activationProbe = process.env.CABINET_SELFTEST_KEY
        ? `const res = await bridge.activate(${JSON.stringify(
            process.env.CABINET_LICENSE_SERVER || DEFAULT_SERVER,
          )}, ${JSON.stringify(process.env.CABINET_SELFTEST_KEY)});
            activation = { ok: res.ok, error: res.error, key: res.record && res.record.key }`
        : ''
      win.webContents.on('did-finish-load', async () => {
        try {
          // کمی صبر تا React در حالت توسعه (Vite) بمانت شود
          await new Promise((resolve) => setTimeout(resolve, 1500))
          const report = await win.webContents.executeJavaScript(`(async () => {
            const bridge = window.cabinetDesktop || null
            const root = document.getElementById('root')
            const text = document.body.innerText || ''
            let info = null
            try {
              info = bridge ? await bridge.info() : null
            } catch (err) {
              info = { error: String(err && err.message) }
            }
            let activation = null
            ${activationProbe}
            return {
              hasBridge: Boolean(bridge),
              startupLocked: bridge ? Boolean(bridge.startup && bridge.startup.locked) : null,
              rootChildren: root ? root.children.length : -1,
              activationScreen: text.includes('فعال‌سازی'),
              bodyLength: text.length,
              ipc: Boolean(info && info.version),
              version: info && info.version,
              licenseFile: info && info.licenseFile,
              activation,
            }
          })()`)
          console.log(`SELFTEST ${JSON.stringify(report)}`)
        } catch (err) {
          console.log(`SELFTEST ${JSON.stringify({ error: String(err && err.message) })}`)
        }
        app.exit(0)
      })
      setTimeout(() => {
        console.log('SELFTEST {"error":"timeout"}')
        app.exit(2)
      }, 20000)
      return
    }

    // بررسی آپدیت بعد از بالا آمدن پنجره (فقط نسخه‌ی نصب‌شده)
    mainWindow.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        setupUpdater().catch(() => {})
      }, 3000)
    })
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
