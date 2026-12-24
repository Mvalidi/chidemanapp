import { estimateRows } from '../lib/estimate.js'
import { num } from '../lib/format.js'
import Icon from './Icon.jsx'

// قیمت ورق‌ها: خالی/۰ یعنی «قیمت موجودی انبار»، عدد مثبت = قیمت دستی همین پیش‌فاکتور
// (material = نوع ورق که قیمت پیش‌فرضش از انبار خوانده می‌شود)
const FIELDS = [
  { key: 'bodySheetPrice', label: 'قیمت هر ورق بدنه (تومان)', material: 'body' },
  { key: 'facadeSheetPrice', label: 'قیمت هر ورق نما (تومان)', material: 'facade' },
  { key: 'wagePerMeter', label: 'دستمزد ساخت هر متر (تومان)' },
  { key: 'installPerMeter', label: 'نصب هر متر (تومان)' },
  { key: 'transport', label: 'حمل (تومان)' },
  { key: 'profitPercent', label: 'درصد سود' },
]

const fmt = (n) => Math.round(n).toLocaleString('fa-IR')
const m2 = (n) => n.toFixed(2)
// تاریخ یک بار هنگام باز شدن برنامه خوانده می‌شود (خواندن Date داخل رندر مجاز نیست)
const TODAY = new Date().toLocaleDateString('fa-IR')

// نتیجه و پیش‌فاکتور: متراژ از چیدمان، ورق‌ها از لیست برش، یراق از قواعد موجودی انبار
export default function Invoice({
  layout,
  parts,
  sheetMap,
  countertop,
  plinthSheet,
  crownSheet,
  crownProfile,
  plinthProfile,
  hardwareList,
  estimate,
  cnc,
  cncUsage,
  edgeBands,
  edgeBandIds,
  onEstimateChange,
  projectName,
  customerName,
}) {
  const calc = estimateRows({
    layout,
    parts,
    sheetMap,
    countertop,
    plinthSheet,
    crownSheet,
    crownProfile,
    plinthProfile,
    hardwareList,
    estimate,
    cnc,
    cncUsage,
    edgeBands,
    edgeBandIds,
  })

  function setField(key, raw) {
    onEstimateChange({ ...estimate, [key]: Math.max(0, Number(raw) || 0) })
  }

  return (
    <section>
      <h2>نتیجه و پیش‌فاکتور</h2>
      <p className="hint">
        متراژ از چیدمان، تعداد ورق از «لیست برش»، و یراق‌آلات از قواعد «موجودی انبار» محاسبه می‌شود. قیمت ورق بدنه و نما به‌طور
        پیش‌فرض از قیمت ثبت‌شده‌ی همان ورق در «موجودی انبار» خوانده می‌شود؛ اگر در کادر قیمت ورق عددی بنویسید، همان عدد برای این
        پیش‌فاکتور حساب می‌شود و با خالی‌کردن کادر دوباره به قیمت انبار برمی‌گردد. قیمت صفحه‌ی کابینتی، پاخور و تاج هم از تنظیمات
        «موجودی انبار» می‌آید.
      </p>

      <div className="card invoice-head">
        <span>پروژه: {projectName}</span>
        <span>مشتری: {customerName || '—'}</span>
        <span>تاریخ: {TODAY}</span>
      </div>

      <div className="card form-grid no-print">
        {FIELDS.map((f) => {
          const info = f.material ? calc.sheetPrices[f.material] : null
          const manual = Number(estimate[f.key]) > 0
          return (
            <label key={f.key}>
              {f.label}
              <input
                type="number"
                min="0"
                value={manual || !info ? num(estimate[f.key]) : ''}
                placeholder={info ? (info.auto > 0 ? `انبار: ${info.auto.toLocaleString('fa-IR')}` : 'قیمت موجودی انبار') : undefined}
                onChange={(e) => setField(f.key, e.target.value)}
              />
              {info && (
                <span className="hint">
                  {manual
                    ? 'قیمت دستی همین پیش‌فاکتور'
                    : info.auto > 0
                      ? `از موجودی انبار${info.name ? ` · ${info.name}` : ''}`
                      : 'ورق این نوع در «لیست برش» انتخاب نشده است'}
                </span>
              )}
            </label>
          )
        })}
      </div>

      {parts.length === 0 && (
        <p className="hint">
          لیست قطعات خالی است؛ هزینه‌ی ورق‌های بدنه و نما صفر می‌شود. اول در بخش «پروژه و قطعات» لیست را تولید کنید.
        </p>
      )}

      <h3>متراژ پروژه</h3>
      <div className="card table-wrap">
        <table>
          <tbody>
            <tr>
              <th>کابینت زمینی</th>
              <td>{m2(calc.meters.base)} متر</td>
              <th>کابینت هوایی</th>
              <td>{m2(calc.meters.wall)} متر</td>
            </tr>
            <tr>
              <th>کمد و سایر بدنه‌ها</th>
              <td>{m2(calc.meters.other)} متر</td>
              <th>جمع طول کابینت</th>
              <td>{m2(calc.meters.total)} متر</td>
            </tr>
            <tr>
              <th>صفحه‌ی کابینتی</th>
              <td>{m2(calc.meters.countertop)} متر</td>
              <th>تعداد ورق بدنه / نما</th>
              <td>
                {calc.sheets.body} / {calc.sheets.facade} ورق
              </td>
            </tr>
            {(calc.cnc.arc > 0 || calc.cnc.bend > 0) && (
              <tr>
                <th>مسیر CNC</th>
                <td>{m2(calc.cnc.arc)} متر</td>
                <th>خم ورق</th>
                <td>{m2(calc.cnc.bend)} متر</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h3>ریز هزینه‌ها</h3>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>ردیف</th>
              <th>شرح</th>
              <th>مقدار</th>
              <th>واحد</th>
              <th>قیمت واحد (تومان)</th>
              <th>جمع (تومان)</th>
            </tr>
          </thead>
          <tbody>
            {calc.rows.map((r, i) => (
              <tr key={r.key}>
                <td>{i + 1}</td>
                <td>
                  {r.label}
                  {r.detail ? ` — ${r.detail}` : ''}
                </td>
                <td>{r.quantity == null ? '—' : Number.isInteger(r.quantity) ? r.quantity : m2(r.quantity)}</td>
                <td>{r.unit}</td>
                <td>{r.fixed !== undefined ? '—' : fmt(r.unitPrice)}</td>
                <td>{fmt(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card invoice-totals">
        <div className="invoice-total">
          <span>جمع هزینه‌ها</span>
          <span>{fmt(calc.subtotal)} تومان</span>
        </div>
        <div className="invoice-total">
          <span>سود ({num(estimate.profitPercent)}٪)</span>
          <span>{fmt(calc.profit)} تومان</span>
        </div>
        <div className="invoice-total grand">
          <span>مبلغ نهایی</span>
          <span>{fmt(calc.total)} تومان</span>
        </div>
      </div>

      <div className="actions no-print">
        <button type="button" className="primary" onClick={() => window.print()}>
          <Icon name="print" size={15} />
          چاپ پیش‌فاکتور
        </button>
      </div>
    </section>
  )
}
