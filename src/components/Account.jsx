import { useState } from 'react'
import {
  DEFAULT_LICENSE,
  DEFAULT_LICENSE_SERVER,
  formatLicenseDate,
  fetchLicenseStatus,
  licenseState,
  verifyToken,
} from '../lib/license.js'

// حساب کاربری: نام مجموعه، کلید لایسنس، تاریخ اعتبار و روزهای باقی‌مانده.
// لایسنس فقط خواندنی است؛ صدور و تمدید از پنل مدیر (سرور لایسنس) انجام می‌شود.
export default function Account({ license = DEFAULT_LICENSE, onChange = () => {} }) {
  const record = { ...DEFAULT_LICENSE, ...license }
  const state = licenseState(record)
  const [form, setForm] = useState({ serverUrl: record.serverUrl || DEFAULT_LICENSE_SERVER, key: record.key || '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function refresh(serverUrl, key) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const data = await fetchLicenseStatus(serverUrl, key)
      const signatureOk = await verifyToken(data.token)
      onChange({
        serverUrl: String(serverUrl || DEFAULT_LICENSE_SERVER).trim(),
        key: data.license.key,
        token: data.token,
        businessName: data.license.businessName,
        expiresAt: data.license.expiresAt,
        verifiedAt: new Date().toISOString(),
        signatureOk: signatureOk !== false,
      })
      setMessage('لایسنس بررسی و به‌روز شد.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!form.key.trim()) {
      setError('کلید لایسنس را وارد کنید.')
      return
    }
    refresh(form.serverUrl, form.key.trim().toUpperCase())
  }

  function clearLicense() {
    if (!window.confirm('لایسنس این دستگاه پاک شود؟ برای استفاده‌ی مجدد باید کلید را دوباره وارد کنید.')) return
    onChange({ ...DEFAULT_LICENSE, serverUrl: form.serverUrl })
    setForm({ serverUrl: form.serverUrl, key: '' })
    setMessage('')
    setError('')
  }

  const badgeClass = state.status === 'active' ? 'ok' : state.status === 'soon' ? 'warn' : 'bad'

  return (
    <section>
      <h2>حساب کاربری</h2>
      <p className="hint">
        وضعیت لایسنس این دستگاه از سرور لایسنس خوانده می‌شود. صدور کلید و تمدید اعتبار فقط از «پنل مدیر» انجام می‌شود؛
        کلیدی که مدیر به شما می‌دهد را همین‌جا وارد کنید.
      </p>

      <div className="card license-card">
        <div className="license-head">
          <h3>{state.businessName || 'مجموعه‌ی ثبت‌نشده'}</h3>
          <span className={`license-badge ${badgeClass}`}>{state.statusLabel}</span>
        </div>

        <dl className="license-grid">
          <div>
            <dt>نام مجموعه</dt>
            <dd>{state.businessName || '—'}</dd>
          </div>
          <div>
            <dt>لایسنس مجموعه</dt>
            <dd className="mono">{state.key || '—'}</dd>
          </div>
          <div>
            <dt>تاریخ اعتبار لایسنس</dt>
            <dd>
              {state.expiresAt ? formatLicenseDate(state.expiresAt) : '—'}
              {state.expiresAt && <span className="hint mono"> {state.expiresAt}</span>}
            </dd>
          </div>
          <div>
            <dt>روزهای باقی‌مانده</dt>
            <dd className={`license-days ${badgeClass}`}>
              {state.days === null ? '—' : state.days < 0 ? `${Math.abs(state.days)} روز گذشته` : `${state.days} روز`}
            </dd>
          </div>
        </dl>

        {state.status === 'expired' && (
          <p className="error">
            اعتبار لایسنس تمام شده است. برای تمدید با مدیر تماس بگیرید تا از پنل مدیر لایسنس شما تمدید شود؛ بعد از تمدید
            دکمه‌ی «بررسی دوباره» را بزنید.
          </p>
        )}
        {state.status === 'soon' && (
          <p className="hint">اعتبار لایسنس رو به پایان است؛ برای جلوگیری از قطع دسترسی، تمدید را از مدیر بخواهید.</p>
        )}
        {state.needsConnection && state.status !== 'inactive' && (
          <p className="hint">
            آخرین بررسی آنلاین لایسنس بیش از چند روز پیش بوده است. برای اطمینان از اعتبار، «بررسی دوباره» را بزنید.
          </p>
        )}
        {record.verifiedAt && (
          <p className="hint">
            آخرین بررسی: {new Date(record.verifiedAt).toLocaleString('fa-IR')}
            {record.signatureOk === false && ' · امضای توکن تأیید نشد'}
            {record.signatureOk !== false && record.token && ' · امضا تأیید شد'}
          </p>
        )}
      </div>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <h3>فعال‌سازی / به‌روزرسانی با کلید مدیر</h3>
        <label>
          آدرس سرور لایسنس
          <input
            value={form.serverUrl}
            onChange={(e) => setForm({ ...form, serverUrl: e.target.value })}
            placeholder={DEFAULT_LICENSE_SERVER}
            dir="ltr"
          />
        </label>
        <label>
          کلید لایسنس
          <input
            value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })}
            placeholder="ZB-XXXX-XXXX-XXXX"
            dir="ltr"
            className="mono"
          />
        </label>
        <div className="actions">
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'در حال بررسی…' : 'ذخیره و بررسی لایسنس'}
          </button>
          {state.key && (
            <button type="button" onClick={() => refresh(record.serverUrl || form.serverUrl, state.key)} disabled={busy}>
              بررسی دوباره
            </button>
          )}
          {state.key && (
            <button type="button" className="danger" onClick={clearLicense}>
              حذف لایسنس از این دستگاه
            </button>
          )}
        </div>
        {message && <p className="hint">{message}</p>}
        {error && <p className="error">{error}</p>}
      </form>

      <div className="card">
        <h3>تمدید لایسنس</h3>
        <p className="hint">
          تمدید فقط از پنل مدیر انجام می‌شود (آدرس پنل روی همان سرور: <span className="mono">/admin</span>). بعد از تمدید،
          تاریخ اعتبار و روزهای باقی‌مانده‌ی این صفحه با دکمه‌ی «بررسی دوباره» به‌روز می‌شود؛ نیازی به وارد کردن کلید جدید
          نیست.
        </p>
      </div>
    </section>
  )
}
