import { useEffect, useState } from 'react'
import { desktop } from '../lib/desktop.js'
import { formatLicenseDate } from '../lib/license.js'

// صفحه‌ی قفل برنامه در نسخه‌ی دسکتاپ: تا لایسنس این دستگاه تأیید نشود، برنامه باز نمی‌شود.
// بررسی اصلی در فرایند اصلی (Electron) انجام شده و نتیجه‌اش با startup به این‌جا می‌رسد.
const REASON_TEXT = {
  'no-key': 'این نسخه از برنامه روی این دستگاه فعال نشده است. کلید لایسنس را وارد کنید.',
  expired: 'اعتبار لایسنس این دستگاه تمام شده است. برای تمدید با مدیر تماس بگیرید.',
  'needs-connection': 'برای بررسی لایسنس باید یک بار به اینترنت وصل شوید.',
  revoked: 'این لایسنس توسط مدیر غیرفعال شده است. برای رفع مشکل با مدیر تماس بگیرید.',
  'not-found': 'این کلید در سرور لایسنس ثبت نشده است. کلید درست را وارد کنید.',
  invalid: 'لایسنس ذخیره‌شده در این دستگاه معتبر نیست. کلید را دوباره وارد کنید.',
}

export default function DesktopLock({ startup = {}, onUnlocked = () => {} }) {
  const shell = desktop()
  const server = startup.defaultServer || (shell && shell.startup && shell.startup.defaultServer) || ''
  const [form, setForm] = useState({ serverUrl: server, key: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(startup.message || '')
  const [info, setInfo] = useState(null)

  useEffect(() => {
    if (!shell || !shell.info) return undefined
    let alive = true
    shell.info().then((details) => {
      if (alive) setInfo(details)
    })
    return () => {
      alive = false
    }
  }, [shell])

  const saved = startup.state || null

  async function submit(event) {
    event.preventDefault()
    if (!shell) return
    setBusy(true)
    setError('')
    const result = await shell.activate(form.serverUrl, form.key.trim().toUpperCase())
    setBusy(false)
    if (!result || !result.ok) {
      setError((result && result.error) || 'فعال‌سازی انجام نشد.')
      return
    }
    onUnlocked(result.record)
  }

  return (
    <div className="desktop-lock">
      <div className="card license-card">
        <div className="license-head">
          <h3>فعال‌سازی نرم‌افزار</h3>
          <span className="license-badge warn">{info ? `نسخه ${info.version}` : 'نسخه دسکتاپ'}</span>
        </div>
        <p className="hint">{REASON_TEXT[startup.reason] || 'برای استفاده از برنامه، لایسنس این دستگاه را تأیید کنید.'}</p>

        {saved && (
          <dl className="license-grid">
            <div>
              <dt>نام مجموعه</dt>
              <dd>{saved.businessName || '—'}</dd>
            </div>
            <div>
              <dt>تاریخ اعتبار</dt>
              <dd>{saved.expiresAt ? formatLicenseDate(saved.expiresAt) : '—'}</dd>
            </div>
            <div>
              <dt>روزهای باقی‌مانده</dt>
              <dd className={`license-days ${saved.days !== null && saved.days < 0 ? 'bad' : 'warn'}`}>
                {saved.days === null ? '—' : saved.days < 0 ? `${Math.abs(saved.days)} روز گذشته` : `${saved.days} روز`}
              </dd>
            </div>
          </dl>
        )}

        <form className="form-grid" onSubmit={submit}>
          <label>
            آدرس سرور لایسنس
            <input
              value={form.serverUrl}
              onChange={(e) => setForm({ ...form, serverUrl: e.target.value })}
              dir="ltr"
              placeholder="https://chidmanvalidi.ir/licensing"
            />
          </label>
          <label>
            کلید لایسنس
            <input
              value={form.key}
              onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })}
              dir="ltr"
              className="mono"
              placeholder="ZB-XXXX-XXXX-XXXX"
              autoFocus
            />
          </label>
          <div className="actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'در حال بررسی…' : 'بررسی و فعال‌سازی'}
            </button>
            <button type="button" onClick={() => window.close()}>
              بستن برنامه
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </form>

        <p className="hint">
          بررسی لایسنس بدون اینترنت هم انجام می‌شود؛ برنامه تا تاریخ اعتبار و تا چند روز پس از آخرین بررسی آنلاین باز
          می‌ماند. کلید را از مدیر فروش دریافت کنید.
        </p>
      </div>
    </div>
  )
}
