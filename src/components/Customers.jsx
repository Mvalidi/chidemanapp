import { useState } from 'react'
import { createId, DEFAULT_CLASSIC_STYLE } from '../lib/storage.js'
import { PROJECT_STYLES, styleOf } from '../lib/profiles.js'
import DoorDecorFields from './DoorDecorFields.jsx'
import Icon from './Icon.jsx'

const EMPTY_CUSTOMER = { name: '', phone: '', address: '' }

export default function Customers({
  customers,
  projects,
  selectedCustomerId,
  onSelectCustomer,
  onChangeCustomers,
  onChangeProjects,
  onOpenProject,
  onCopyProject = () => {},
  onCopyProjectTo = () => null,
}) {
  const [customerForm, setCustomerForm] = useState(EMPTY_CUSTOMER)
  const [projectName, setProjectName] = useState('')
  // سبک پروژه‌ی تازه: مدرن (ورق ساده و درب صاف) یا کلاسیک (پروفیل تزئینی و درب قاب‌دار)
  const [projectStyle, setProjectStyle] = useState('modern')
  // تنظیمات دکور درب پروژه‌ی تازه (فقط وقتی سبک «کلاسیک» انتخاب شده باشد) — بعداً در نوار «سبک پروژه» هم قابل تغییر است
  const [projectClassic, setProjectClassic] = useState({ ...DEFAULT_CLASSIC_STYLE })
  const [error, setError] = useState('')
  // کپی پروژه به مشتری دیگر: پروژه‌ی مبدأ، مشتری مقصد و نام پروژه در مقصد
  const [copy, setCopy] = useState({ projectId: '', customerId: '', name: '' })
  const [copyError, setCopyError] = useState('')

  const selected = customers.find((c) => c.id === selectedCustomerId)

  function addCustomer(event) {
    event.preventDefault()
    if (!customerForm.name.trim()) return setError('نام مشتری را وارد کنید.')
    onChangeCustomers([
      ...customers,
      {
        id: createId(),
        name: customerForm.name.trim(),
        phone: customerForm.phone.trim(),
        address: customerForm.address.trim(),
        createdAt: new Date().toISOString(),
      },
    ])
    setCustomerForm(EMPTY_CUSTOMER)
    setError('')
  }

  function removeCustomer(id) {
    if (!window.confirm('این مشتری و همه‌ی پروژه‌هایش حذف شوند؟')) return
    onChangeCustomers(customers.filter((c) => c.id !== id))
    onChangeProjects(projects.filter((p) => p.customerId !== id))
    if (selectedCustomerId === id) onSelectCustomer(null)
  }

  function addProject(event) {
    event.preventDefault()
    if (!projectName.trim()) return setError('نام پروژه را وارد کنید.')
    onChangeProjects([
      ...projects,
      {
        id: createId(),
        customerId: selected.id,
        name: projectName.trim(),
        style: projectStyle,
        classic: projectClassic,
        createdAt: new Date().toISOString(),
      },
    ])
    setProjectName('')
    setProjectStyle('modern')
    setProjectClassic({ ...DEFAULT_CLASSIC_STYLE })
    setError('')
  }

  function removeProject(id) {
    if (!window.confirm('این پروژه حذف شود؟')) return
    onChangeProjects(projects.filter((p) => p.id !== id))
  }

  const customerName = (id) => {
    const c = customers.find((x) => x.id === id)
    return c ? c.name : 'بدون مشتری'
  }

  // کپی پروژه‌ی انتخاب‌شده زیر مشتری مقصد؛ بعد از کپی، فهرست پروژه‌های همان مشتری باز می‌شود
  function copyToCustomer(event) {
    event.preventDefault()
    const customerId = copy.customerId || (customers[0] && customers[0].id)
    if (!copy.projectId) return setCopyError('اول پروژه‌ای را که می‌خواهید کپی شود انتخاب کنید.')
    if (!customerId) return setCopyError('مشتری مقصد را انتخاب کنید.')
    const id = onCopyProjectTo(copy.projectId, customerId, copy.name)
    if (!id) return setCopyError('کپی انجام نشد؛ مبدأ و مقصد را دوباره انتخاب کنید.')
    setCopy({ projectId: '', customerId, name: '' })
    setCopyError('')
    onSelectCustomer(customerId)
  }

  if (selected) {
    const customerProjects = projects.filter((p) => p.customerId === selected.id)
    return (
      <section>
        <div className="actions">
          <button type="button" onClick={() => onSelectCustomer(null)}>بازگشت به مشتریان</button>
        </div>
        <h2>پروژه‌های {selected.name}</h2>
        {selected.phone && <p className="hint">تلفن: {selected.phone}</p>}
        {selected.address && <p className="hint">آدرس: {selected.address}</p>}

        <form className="card form-grid" onSubmit={addProject}>
          <label>
            نام پروژه
            <input value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder="مثلاً آشپزخانه‌ی واحد ۴" />
          </label>
          <label>
            سبک پروژه
            <select value={projectStyle} onChange={(e) => setProjectStyle(e.target.value)}>
              {PROJECT_STYLES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
          {projectStyle === 'classic' && (
            <DoorDecorFields
              value={projectClassic}
              onChange={(patch) => setProjectClassic((prev) => ({ ...prev, ...patch }))}
            />
          )}
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button type="submit" className="primary">افزودن پروژه</button>
          </div>
        </form>

        {customerProjects.length === 0 ? (
          <p className="hint empty-state">
            <Icon name="info" size={20} />
            این مشتری هنوز پروژه‌ای ندارد؛ با فرم بالا اولین پروژه را بسازید.
          </p>
        ) : (
          <>
            <p className="hint">
              با «کپی» یک نسخه‌ی مستقل از پروژه (با چیدمان، قطعات و ورق‌های همان پروژه) در همین فهرست ساخته می‌شود و بعد
              می‌توانید آن را آزادانه تغییر دهید.
            </p>
            <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>نام پروژه</th>
                  <th>سبک</th>
                  <th>تاریخ ایجاد</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {customerProjects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button type="button" className="link" onClick={() => onOpenProject(p.id)}>{p.name}</button>
                    </td>
                    <td>{styleOf(p) === 'classic' ? 'کلاسیک' : 'مدرن'}</td>
                    <td>{new Date(p.createdAt).toLocaleDateString('fa-IR')}</td>
                    <td className="actions">
                      <button type="button" onClick={() => onCopyProject(p.id)}>کپی</button>
                      <button type="button" className="danger" onClick={() => removeProject(p.id)}>حذف</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    )
  }

  return (
    <section>
      <h2>مشتریان</h2>
      {customers.length === 0 ? (
        <p className="hint empty-state">
          <Icon name="users" size={22} />
          هنوز مشتری‌ای ثبت نشده است؛ از فرم بالا مشتری و پروژه‌ی اول را بسازید.
        </p>
      ) : (
        <p className="hint">روی نام هر مشتری کلیک کنید تا پروژه‌های او را ببینید.</p>
      )}

      <form className="card form-grid" onSubmit={addCustomer}>
        <label>
          نام مشتری
          <input value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} />
        </label>
        <label>
          تلفن
          <input value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} />
        </label>
        <label>
          آدرس
          <input value={customerForm.address} onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })} />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="submit" className="primary">افزودن مشتری</button>
        </div>
      </form>

      {projects.length > 0 && customers.length > 1 && (
        <form className="card form-grid" onSubmit={copyToCustomer}>
          <h3>کپی پروژه برای مشتری دیگر</h3>
          <label>
            پروژه‌ی مبدأ
            <select
              value={copy.projectId}
              onChange={(e) => {
                const project = projects.find((p) => p.id === e.target.value)
                setCopy({
                  ...copy,
                  projectId: e.target.value,
                  name: project ? `${project.name} (کپی)` : copy.name,
                })
                setCopyError('')
              }}
            >
              <option value="">انتخاب کنید…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {customerName(p.customerId)} — {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            مشتری مقصد
            <select
              value={copy.customerId || (customers[0] ? customers[0].id : '')}
              onChange={(e) => {
                setCopy({ ...copy, customerId: e.target.value })
                setCopyError('')
              }}
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label>
            نام پروژه در مقصد
            <input
              value={copy.name}
              onChange={(e) => setCopy({ ...copy, name: e.target.value })}
              placeholder="خالی بگذارید تا «نام پروژه (کپی)» شود"
            />
          </label>
          {copyError && <p className="error">{copyError}</p>}
          <p className="hint">
            چیدمان، قطعه‌ها، ورق‌های انتخاب‌شده و نوارهای لبه‌ی پروژه‌ی مبدأ کپی می‌شوند؛ پروژه‌ی اصلی تغییری نمی‌کند.
          </p>
          <div className="actions">
            <button type="submit" className="primary">کپی برای مشتری مقصد</button>
          </div>
        </form>
      )}

      {customers.length === 0 ? (
        <p className="hint">هنوز مشتری ثبت نشده است.</p>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>نام</th>
                <th>تلفن</th>
                <th>تعداد پروژه</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td>
                    <button type="button" className="link" onClick={() => onSelectCustomer(c.id)}>{c.name}</button>
                  </td>
                  <td>{c.phone}</td>
                  <td>{projects.filter((p) => p.customerId === c.id).length}</td>
                  <td className="actions">
                    <button type="button" className="danger" onClick={() => removeCustomer(c.id)}>حذف</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
