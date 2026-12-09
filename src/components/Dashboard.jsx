import { useMemo, useState } from 'react'
import Icon from './Icon.jsx'
import { JALALI_MONTHS, JALALI_WEEKDAYS, addJalaliMonths, isoOfJalali, jalaliMonthGrid, jalaliOf, jalaliMonthLength, jalaliText, todayIso } from '../lib/jalali.js'
import { createId } from '../lib/storage.js'

const fa = (v) => String(v).replace(/\d/g, (n) => '۰۱۲۳۴۵۶۷۸۹'[n])
const dayText = (iso) => jalaliText(`${iso}T12:00:00`, { withMonthName: true })

export default function Dashboard({ customers = [], projects = [], reminders = [], license, selectedCustomerId, onSelectCustomer, onChangeReminders, onGoTo, onToast }) {
  const today = todayIso()
  const todayJ = jalaliOf(`${today}T12:00:00`)
  const [month, setMonth] = useState({ jy: todayJ.jy, jm: todayJ.jm })
  const [selectedDate, setSelectedDate] = useState(today)
  const initialJalali = todayJ
  const [form, setForm] = useState({ title: '', description: '', date: today, time: '09:00', customerId: selectedCustomerId || '' })
  const formJalali = jalaliOf(`${form.date}T12:00:00`) || initialJalali
  const activeCustomer = customers.find((c) => c.id === selectedCustomerId) || customers[0] || null
  const grid = useMemo(() => jalaliMonthGrid(month.jy, month.jm), [month])
  const upcoming = useMemo(() => reminders.filter((r) => `${r.date}T${r.time || '00:00'}` >= `${today}T00:00`).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)), [reminders, today])
  const selectedReminders = reminders.filter((r) => r.date === selectedDate)

  function submit(event) {
    event.preventDefault()
    if (!form.title.trim() || !form.date) return
    if (form.date < today) {
      onToast?.({ kind: 'error', text: 'ثبت یادآور برای روزهای گذشته امکان‌پذیر نیست.' })
      return
    }
    const customer = customers.find((c) => c.id === form.customerId)
    onChangeReminders([...reminders, { id: createId(), title: form.title.trim(), description: form.description.trim(), date: form.date, time: form.time || '09:00', customerId: form.customerId || '', customerName: customer?.name || '', createdAt: Date.now() }])
    setSelectedDate(form.date)
    setForm({ ...form, title: '', description: '' })
    onToast?.({ kind: 'ok', text: 'یادآور با موفقیت ثبت شد.' })
  }
  function remove(id) {
    if (!window.confirm('آیا از حذف این یادآور مطمئن هستید؟')) return
    onChangeReminders(reminders.filter((r) => r.id !== id))
    onToast?.({ kind: 'ok', text: 'یادآور حذف شد.' })
  }
  function updateFormJalali(field, value) {
    const next = { jy: formJalali.jy, jm: formJalali.jm, jd: formJalali.jd, [field]: Number(value) }
    const maxDay = jalaliMonthLength(next.jy, next.jm)
    next.jd = Math.min(Math.max(1, next.jd), maxDay)
    setForm((previous) => ({ ...previous, date: isoOfJalali(next.jy, next.jm, next.jd) }))
  }
  const selectDay = (cell) => { if (cell) { setSelectedDate(cell.iso); setForm((p) => ({ ...p, date: cell.iso })) } }

  return (
    <section className="dashboard" dir="rtl">
      <div className="dashboard-hero"><div><span className="dashboard-eyebrow"><Icon name="screens" size={15} /> نمای کلی کارگاه</span><h1>خوش آمدید{activeCustomer ? `، ${activeCustomer.name}` : ''}</h1><p>مشتری‌ها، پروژه‌ها و قرارهای مهمتان را از یکجا مدیریت کنید.</p></div><div className="dashboard-today"><span>امروز</span><strong>{fa(jalaliText(`${today}T12:00:00`))}</strong><small>{dayText(today)}</small></div></div>
      {selectedReminders.length > 0 && <div className="dashboard-day-strip"><Icon name="receipt" size={18} /><span><b>یادآورهای {dayText(selectedDate)}</b>{selectedReminders.map((r) => <em key={r.id}>{fa(r.time)} · {r.title}{r.customerName ? ` · ${r.customerName}` : ''}</em>)}</span></div>}
      <div className="dashboard-stats">
        <button type="button" className="dashboard-stat stat-blue" onClick={() => onGoTo('customers')}><span className="stat-icon"><Icon name="users" size={20} /></span><span><b>{fa(customers.length)}</b><small>مشتری ثبت‌شده</small></span></button>
        <button type="button" className="dashboard-stat stat-cyan" onClick={() => onGoTo('customers')}><span className="stat-icon"><Icon name="plan" size={20} /></span><span><b>{fa(projects.length)}</b><small>پروژه فعال</small></span></button>
        <div className="dashboard-stat stat-green"><span className="stat-icon"><Icon name="shield" size={20} /></span><span><b>{license.days == null ? '—' : fa(Math.max(0, license.days))}</b><small>روز اعتبار لایسنس</small></span></div>
        <div className="dashboard-stat stat-warm"><span className="stat-icon"><Icon name="receipt" size={20} /></span><span><b>{fa(upcoming.length)}</b><small>یادآور پیش‌رو</small></span></div>
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-main-column">
          <div className="dashboard-card license-dashboard-card"><div className="dashboard-card-head"><div><span className="card-kicker">وضعیت حساب</span><h2>اعتبار لایسنس</h2></div><span className={`license-status-dot ${license.status}`}><i />{license.statusLabel || 'نامشخص'}</span></div><div className="license-dashboard-body"><div className="license-ring"><strong>{license.days == null ? '—' : fa(Math.max(0, license.days))}</strong><span>روز باقی‌مانده</span></div><div className="license-details"><b>{license.businessName || 'حساب فعال نشده'}</b><span>تاریخ انقضا: {license.expiresAt ? fa(jalaliText(`${license.expiresAt}T12:00:00`, { withMonthName: true })) : '—'}</span><span>کلید: {license.key ? `${license.key.slice(0, 4)}••••${license.key.slice(-4)}` : 'ثبت نشده'}</span></div><button type="button" className="ghost-button" onClick={() => onGoTo('account')}>مدیریت حساب <Icon name="shield" size={14} /></button></div></div>
          <div className="dashboard-card calendar-card"><div className="dashboard-card-head calendar-head"><div><span className="card-kicker">برنامه‌ریزی</span><h2>تقویم شمسی</h2></div><div className="calendar-nav"><button type="button" onClick={() => setMonth(addJalaliMonths(month.jy, month.jm, -1))}>‹</button><strong>{JALALI_MONTHS[month.jm - 1]} {fa(month.jy)}</strong><button type="button" onClick={() => setMonth(addJalaliMonths(month.jy, month.jm, 1))}>›</button></div></div><div className="calendar-weekdays">{JALALI_WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div><div className="calendar-grid">{grid.flat().map((cell, i) => { const has = cell && reminders.some((r) => r.date === cell.iso); return <button type="button" key={`${cell?.iso || 'x'}-${i}`} disabled={!cell} className={`calendar-day${cell && selectedDate === cell.iso ? ' selected' : ''}${cell && today === cell.iso ? ' today' : ''}${has ? ' has-reminder' : ''}`} onClick={() => selectDay(cell)}>{cell && <><b>{fa(cell.jd)}</b>{has && <i />}</>}</button> })}</div><div className="calendar-legend"><span><i className="legend-today" /> امروز</span><span><i className="legend-reminder" /> یادآور دارد</span></div></div>
        </div>

        <div className="dashboard-side-column">
          <div className="dashboard-card reminder-form-card"><div className="dashboard-card-head"><div><span className="card-kicker">برنامه‌ی آینده</span><h2>یادآور جدید</h2></div><span className="reminder-plus"><Icon name="check" size={16} /></span></div><form className="dashboard-form" onSubmit={submit}><label>عنوان یادآور<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="مثلاً تماس با مشتری" /></label><div className="form-two jalali-date-fields"><label>سال شمسی<input type="number" min="1300" max="1600" value={formJalali.jy} onChange={(e) => updateFormJalali('jy', e.target.value)} /></label><label>ماه شمسی<select value={formJalali.jm} onChange={(e) => updateFormJalali('jm', e.target.value)}>{JALALI_MONTHS.map((name, index) => <option key={name} value={index + 1}>{fa(index + 1)} · {name}</option>)}</select></label><label>روز شمسی<select value={formJalali.jd} onChange={(e) => updateFormJalali('jd', e.target.value)}>{Array.from({ length: jalaliMonthLength(formJalali.jy, formJalali.jm) }, (_, index) => <option key={index + 1} value={index + 1}>{fa(index + 1)}</option>)}</select></label><label>ساعت<input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></label></div><label>مشتری مرتبط<select value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}><option value="">بدون مشتری مشخص</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>توضیحات <span className="optional-label">اختیاری</span><textarea rows="2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="جزئیات کوتاه درباره‌ی این یادآور…" /></label><button type="submit" className="primary dashboard-submit" disabled={form.date < today}><Icon name="check" size={16} /> {form.date < today ? 'تاریخ گذشته است' : 'ثبت یادآور'}</button></form></div>
          <div className="dashboard-card upcoming-card"><div className="dashboard-card-head"><div><span className="card-kicker">پیگیری</span><h2>یادآورهای پیش‌رو</h2></div><span className="upcoming-count">{fa(upcoming.length)}</span></div>{upcoming.length === 0 ? <div className="empty-dashboard"><Icon name="check" size={22} /><span>یادآوری برای روزهای آینده ندارید.</span></div> : <div className="reminder-list">{upcoming.slice(0, 5).map((r) => { const j = jalaliOf(`${r.date}T12:00:00`); return <div className="reminder-row" key={r.id}><span className="reminder-date"><b>{fa(j?.jd || '')}</b><small>{JALALI_MONTHS[(j?.jm || 1) - 1]}</small></span><span className="reminder-content"><strong>{r.title}</strong><small>{fa(r.time)} {r.customerName ? `· ${r.customerName}` : ''}</small>{r.description && <em>{r.description}</em>}</span><button type="button" onClick={() => remove(r.id)} aria-label="حذف یادآور">×</button></div> })}</div>}</div>
        </div>
      </div>
      <div className="dashboard-card customers-dashboard-card"><div className="dashboard-card-head"><div><span className="card-kicker">دفتر مشتریان</span><h2>مشتریان ثبت‌شده</h2></div><button type="button" className="ghost-button" onClick={() => onGoTo('customers')}>مشاهده همه <Icon name="users" size={14} /></button></div>{customers.length === 0 ? <div className="empty-dashboard"><Icon name="users" size={22} /><span>هنوز مشتری‌ای ثبت نشده است.</span></div> : <div className="customer-dashboard-list">{customers.slice(0, 8).map((customer) => { const count = projects.filter((p) => p.customerId === customer.id).length; return <button type="button" className={`customer-dashboard-row${activeCustomer?.id === customer.id ? ' active' : ''}`} key={customer.id} onClick={() => { onSelectCustomer(customer.id); onGoTo('customers') }}><span className="customer-avatar">{String(customer.name || '?').trim().slice(0, 1)}</span><span><strong>{customer.name}</strong><small>{customer.phone || 'شماره ثبت نشده'} · {fa(count)} پروژه</small></span><Icon name="users" size={15} /></button> })}</div>}</div>
    </section>
  )
}
