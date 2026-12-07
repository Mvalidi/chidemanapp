import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { dateTimeText, nowMs } from '../lib/format.js'
import {
  desktopBackupNow,
  desktopExportFile,
  desktopFilePath,
  desktopImportFile,
  desktopListBackups,
  desktopRestoreBackup,
  desktopReveal,
  downloadText,
  parseBackup,
  serializeBackup,
} from '../lib/storage.js'

// پشتیبان و بازیابی: در نسخه‌ی دسکتاپ داده روی فایل است و نسخه‌های قبلی خودکار آرشیو می‌شوند.
// در نسخه‌ی وب، خروجی/بازیابی فایل JSON همان کار را می‌کند.
export default function Backup({ data, onReplace, saveStatus, onFlush, onToast }) {
  const [backups, setBackups] = useState([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const fileInput = useRef(null)
  const desktop = Boolean(saveStatus && saveStatus.desktop)
  // مسیر فایل داده (فقط خواندنی و همگام)
  const filePath = desktop ? desktopFilePath() : ''

  function loadBackups() {
    desktopListBackups().then((res) => setBackups((res && res.items) || []))
  }

  useEffect(() => {
    if (!desktop) return
    let cancelled = false
    desktopListBackups().then((res) => {
      if (!cancelled) setBackups((res && res.items) || [])
    })
    return () => {
      cancelled = true
    }
  }, [desktop])

  function notify(kind, text) {
    if (onToast) onToast({ kind, text })
  }

  async function makeBackup() {
    setError('')
    setBusy('backup')
    onFlush()
    try {
      const res = await desktopBackupNow()
      if (res && res.ok) {
        notify('ok', 'نسخه‌ی پشتیبان ساخته شد.')
        await loadBackups()
      } else {
        setError((res && res.error) || 'پشتیبان ساخته نشد.')
      }
    } finally {
      setBusy('')
    }
  }

  const exportFile = async () => {
    setError('')
    setBusy('export')
    onFlush()
    const text = serializeBackup(data)
    try {
      if (desktop) {
        const res = await desktopExportFile(text)
        if (res && res.ok) notify('ok', 'فایل پشتیبان ذخیره شد.')
        else if (res && !res.canceled) setError((res && res.error) || 'ذخیره نشد.')
      } else {
        downloadText(`cabinet-backup-${new Date().toISOString().slice(0, 10)}.json`, text)
        notify('ok', 'فایل پشتیبان دانلود شد.')
      }
    } catch (err) {
      setError(String((err && err.message) || err))
    } finally {
      setBusy('')
    }
  }

  function applyImported(text, sourceLabel) {
    let next
    try {
      next = parseBackup(text)
    } catch (err) {
      setError(`فایل خوانده نشد: ${String((err && err.message) || err)}`)
      return
    }
    const ok = window.confirm(
      `همه‌ی داده‌های فعلی (${data.customers.length} مشتری و ${data.projects.length} پروژه) با محتوای این پشتیبان (${next.customers.length} مشتری و ${next.projects.length} پروژه) عوض می‌شود. با Ctrl+Z هم می‌توانید برگردید. ادامه؟`,
    )
    if (!ok) return
    onReplace(next)
    onFlush()
    setError('')
    notify('ok', `بازیابی از ${sourceLabel} انجام شد.`)
  }

  async function importFile() {
    setError('')
    if (!desktop) {
      if (fileInput.current) fileInput.current.click()
      return
    }
    setBusy('import')
    try {
      const res = await desktopImportFile()
      if (res && res.ok) applyImported(res.json, 'فایل')
      else if (res && !res.canceled) setError((res && res.error) || 'فایل باز نشد.')
    } finally {
      setBusy('')
    }
  }

  async function restore(name) {
    setError('')
    const ok = window.confirm('این نسخه‌ی پشتیبان جای داده‌های فعلی را می‌گیرد. ادامه؟')
    if (!ok) return
    setBusy(name)
    try {
      const res = await desktopRestoreBackup(name)
      if (res && res.ok) applyImported(res.json, 'نسخه‌ی پشتیبان')
      else setError((res && res.error) || 'بازیابی نشد.')
    } finally {
      setBusy('')
    }
  }

  async function reveal() {
    const res = await desktopReveal()
    if (!(res && res.ok)) setError('پوشه در این حالت باز نشد.')
  }

  return (
    <section>
      <h2>پشتیبان و بازیابی</h2>
      <p className="hint">
        {desktop
          ? 'داده‌های برنامه در یک فایل JSON در پوشه‌ی کاربر ذخیره می‌شود (نه در حافظه‌ی مرورگر) و نسخه‌ی قبلی هر چند دقیقه خودکار آرشیو می‌شود؛ با پاک شدن کش یا بسته‌شدن ناگهانی برنامه چیزی از بین نمی‌رود.'
          : 'در نسخه‌ی وب داده‌ها در حافظه‌ی همین مرورگر است؛ برای نگه‌داری مطمئن خروجی JSON بگیرید. در نسخه‌ی دسکتاپ همه‌چیز روی فایل و با بکاپ خودکار است.'}
      </p>

      <div className="card backup-status">
        <div>
          <span className="hint">وضعیت ذخیره</span>
          <b>
            {saveStatus && saveStatus.error
              ? `خطا: ${saveStatus.error}`
              : saveStatus && saveStatus.savedAt
                ? `آخرین ذخیره: ${dateTimeText(new Date(saveStatus.savedAt).getTime() || nowMs())}`
                : 'هنوز تغییری ذخیره نشده'}
          </b>
        </div>
        <div>
          <span className="hint">محل داده</span>
          <b>{desktop ? filePath || 'پوشه‌ی کاربر برنامه' : 'localStorage مرورگر'}</b>
        </div>
        <div>
          <span className="hint">حجم داده</span>
          <b>
            {data.customers.length} مشتری · {data.projects.length} پروژه · {data.inventory.length} ورق
          </b>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="actions">
        <button
          type="button"
          onClick={() => {
            onFlush()
            notify('ok', 'همه‌ی تغییرات ذخیره شد.')
          }}
        >
          <Icon name="check" size={15} />
          ذخیره‌ی فوری
        </button>
        {desktop && (
          <button type="button" className="primary" onClick={makeBackup} disabled={busy === 'backup'}>
            <Icon name="database" size={15} />
            ساخت نسخه‌ی پشتیبان
          </button>
        )}
        <button type="button" onClick={exportFile} disabled={busy === 'export'}>
          <Icon name="download" size={15} />
          خروجی فایل JSON
        </button>
        <button type="button" onClick={importFile} disabled={busy === 'import'}>
          <Icon name="refresh" size={15} />
          بازیابی از فایل
        </button>
        {desktop && (
          <button type="button" onClick={reveal}>
            <Icon name="boxes" size={15} />
            نمایش پوشه
          </button>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (event) => {
          const file = event.target.files && event.target.files[0]
          event.target.value = ''
          if (!file) return
          applyImported(await file.text(), file.name)
        }}
      />

      {desktop && (
        <div className="card">
          <h3>نسخه‌های پشتیبان خودکار</h3>
          {backups.length === 0 ? (
            <p className="hint">هنوز نسخه‌ای ساخته نشده است؛ بعد از چند دقیقه کار خودکار ساخته می‌شود.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>تاریخ</th>
                    <th>حجم</th>
                    <th>بازیابی</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map((b) => (
                    <tr key={b.name}>
                      <td>{dateTimeText(new Date(b.savedAt).getTime())}</td>
                      <td>{Math.max(1, Math.round(b.size / 1024))} کیلوبایت</td>
                      <td>
                        <button type="button" onClick={() => restore(b.name)} disabled={busy === b.name}>
                          بازگردانی این نسخه
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
