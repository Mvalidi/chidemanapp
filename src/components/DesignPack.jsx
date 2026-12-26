import { useEffect, useMemo, useState } from 'react'
import { WallElevation, FloorPlan } from './PlanViews.jsx'
import { wallsOf, isBuiltModule } from '../lib/layout.js'
import { nestParts, bandUsage, aggregateParts } from '../lib/nesting.js'
import { MATERIAL_LABELS } from '../lib/parts.js'
import { grainLabel } from '../lib/sheets.js'
import { estimateRows, projectMeters } from '../lib/estimate.js'
import { num, dimText, todayText } from '../lib/format.js'
import { savePagePdf } from '../lib/storage.js'
import { readImageAsDataUrl } from '../lib/imageFile.js'
import { prepareWoodImages } from '../lib/woodTextures.js'
import Icon from './Icon.jsx'

const fmt = (n) => Math.round(n).toLocaleString('fa-IR')

// سند تأیید طرح: چیزی که به مشتری داده می‌شود — نقشه‌ی از بالا، نمای هر دیوار با اندازه‌ها،
// دو عکس سه‌بعدی، خلاصه‌ی قطعات و مبلغ، با جای امضای مشتری.
// همه‌ی صفحه با CSS چاپ (index.css) روی A4 می‌نشیند و در دسکتاپ مستقیم PDF می‌شود.
export default function DesignPack({
  layout,
  parts,
  sheetMap,
  bodyThickness,
  countertop,
  plinthSheet,
  crownSheet,
  gaps,
  ties,
  backGroove,
  handleProfile,
  frameProfile,
  crownProfile,
  plinthProfile,
  doorDecor = null,
  // بافت چوب پروژه و کتابخانه‌ی چوب برای عکس‌های واقع‌گرای سند
  wood = null,
  woodImages = [],
  sheetColors,
  hardwareList,
  estimate,
  cnc,
  cncUsage,
  edgeBands,
  edgeBandIds,
  projectName,
  customerName,
  profile,
  // عکس‌های سه‌بعدی: هر قالبی که کاربر خودش انتخاب کند، جای عکس خودکار می‌نشیند
  packImages,
  onPackImage,
  // «دورتر شدن» نمای روبه‌رو (۱ = خودکار، بیشتر = دورتر)
  packFrontPad,
  onPackFrontPad,
}) {
  const [shots, setShots] = useState({})
  const [shotError, setShotError] = useState(false)
  const custom = packImages || {}
  const customIso = custom.iso || ''
  const customFront = custom.front || ''
  const frontPad = Number(packFrontPad) > 0 ? Number(packFrontPad) : 0

  const wallsWithItems = useMemo(() => wallsOf(layout).filter((w) => layout.placements.some((p) => p.wall === w.id)), [layout])

  const summary = useMemo(() => {
    const nest = nestParts(parts, sheetMap)
    const meters = projectMeters(layout, countertop)
    const built = layout.placements.filter((p) => isBuiltModule(p.moduleId))
    const bands = bandUsage(nest, edgeBands, edgeBandIds, 0).filter((b) => b.meters > 0)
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
    return {
      nest,
      aggregated: aggregateParts(parts),
      meters,
      built: built.length,
      appliances: layout.placements.filter((p) => !isBuiltModule(p.moduleId)).length,
      bands,
      hardware: hardwareList.filter((h) => h.quantity > 0),
      total: calc && calc.total !== undefined ? calc.total : null,
    }
  }, [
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
  ])

  // عکس سه‌بعدی بعد از نمایش صفحه ساخته می‌شود تا باز شدن سند کند نشود.
  // هر قالبی که کاربر عکس خودش را گذاشته باشد ساخته نمی‌شود.
  useEffect(() => {
    const need = ['iso', 'front'].filter((slot) => !(slot === 'iso' ? customIso : customFront))
    if (!need.length) return undefined
    let cancelled = false
    import('../lib/snapshot3d.js')
      .then(async ({ renderLayoutViews }) => {
        if (cancelled) return
        // عکس‌های چوب باید قبل از ساخت صحنه دیکد شده باشند (ساخت صحنه هم‌زمان است)
        if (wood && woodImages.length) {
          try {
            await prepareWoodImages(woodImages)
          } catch {
            // بی‌بافت هم عکس گرفته می‌شود
          }
        }
        const result = renderLayoutViews({
          layout,
          bodyThickness,
          countertop,
          plinthSheet,
          crownSheet,
          crownProfile,
          plinthProfile,
          doorDecor,
          wood: wood ? { slots: wood, images: woodImages } : null,
          colors: { facade: facadeColorOf(sheetColors, layout), sheetColors },
          gaps,
          ties,
          backGroove,
          handleProfile,
          frameProfile,
          views: need,
          frontPad: frontPad > 0 ? frontPad : null,
        })
        if (cancelled) return
        setShots((prev) => ({ ...prev, ...(result || {}) }))
        setShotError(!(result && (result.iso || result.front)))
      })
      .catch(() => {
        if (!cancelled) setShotError(true)
      })
    return () => {
      cancelled = true
    }
  }, [layout, bodyThickness, countertop, plinthSheet, crownSheet, crownProfile, plinthProfile, doorDecor, wood, woodImages, sheetColors, gaps, ties, backGroove, handleProfile, frameProfile, customIso, customFront, frontPad])

  // انتخاب عکس از فایل: کوچک و فشرده می‌شود تا در داده‌ی پروژه بماند
  async function pickShot(slot, event) {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    if (!file || !onPackImage) return
    try {
      const url = await readImageAsDataUrl(file)
      if (url) onPackImage(slot, url)
    } catch {
      setShotError(true)
    }
  }

  return (
    <section className="design-pack">
      <h2 className="no-print">سند تأیید طرح</h2>
      <p className="hint no-print">
        این صفحه همان چیزی است که به مشتری تحویل می‌دهید: نقشه‌ی از بالا، نمای هر دیوار با زنجیره‌ی اندازه، دو عکس سه‌بعدی،
        خلاصه‌ی متریال و مبلغ. با «چاپ / PDF» یک فایل چندصفحه‌ای A4 می‌گیرید.
      </p>

      <div className="actions no-print">
        <button
          type="button"
          className="primary"
          onClick={() => savePagePdf({ name: `سند-تایید-${projectName || 'پروژه'}`, landscape: true })}
        >
          <Icon name="print" size={15} />
          چاپ / PDF
        </button>
        {shotError && !customIso && !customFront && (
          <span className="hint">عکس سه‌بعدی در این دستگاه ساخته نشد؛ می‌توانید در بخش «عکس‌های این بخش» عکس خودتان را انتخاب کنید.</span>
        )}
      </div>

      <div className="card pack-shots no-print">
        <b>عکس‌های این بخش</b>
        <p className="hint">
          دو عکس بالا خودکار از چیدمان ساخته می‌شوند. می‌توانید عکس رندر یا عکس واقعی کار را از فایل انتخاب کنید تا جای
          همان عکس بنشیند، یا نمای روبه‌رو را دورتر/نزدیک‌تر کنید. عکس‌ها همراه پروژه ذخیره می‌شوند.
        </p>
        {[
          { slot: 'iso', title: 'ایزومتریک', custom: customIso },
          { slot: 'front', title: 'روبه‌رو', custom: customFront },
        ].map((row) => (
          <div className="pack-shot-row" key={row.slot}>
            <span className="pack-shot-name">{row.title}</span>
            <label className="pack-shot-pick">
              <Icon name="camera" size={14} />
              {row.custom ? 'تغییر عکس' : 'انتخاب عکس از فایل'}
              <input type="file" accept="image/*" onChange={(e) => pickShot(row.slot, e)} />
            </label>
            {row.custom ? (
              <button type="button" onClick={() => onPackImage && onPackImage(row.slot, '')}>
                برگشت به عکس خودکار
              </button>
            ) : (
              <span className="hint">{shots[row.slot] ? 'عکس خودکار' : shotError ? 'ساخته نشد' : 'در حال ساخت…'}</span>
            )}
            {row.slot === 'front' && !row.custom && (
              <label className="pack-shot-range">
                فاصله‌ی دوربین
                <input
                  type="range"
                  min="0.9"
                  max="2.2"
                  step="0.05"
                  value={frontPad > 0 ? frontPad : 1.25}
                  onChange={(e) => onPackFrontPad && onPackFrontPad(Number(e.target.value))}
                />
                <span className="hint">{num(Math.round((frontPad > 0 ? frontPad : 1.25) * 100))}٪</span>
              </label>
            )}
          </div>
        ))}
        </div>


      <div className="doc-page design-pack-page">
        <header className="doc-head">
          <div>
            <b>{profile && profile.name ? profile.name : 'کارگاه کابینت'}</b>
            <span className="doc-sub">سند تأیید طرح و برآورد</span>
          </div>
          <div className="doc-meta">
            <span>پروژه: {projectName}</span>
            <span>مشتری: {customerName || '—'}</span>
            <span>تاریخ: {todayText()}</span>
          </div>
        </header>

        <h3>۱. نقشه‌ی از بالا</h3>
        <div className="doc-figure doc-figure--plan">
          <FloorPlan layout={layout} />
        </div>

        <h3>۲. نماها با اندازه</h3>
        <div className="doc-figures">
          {wallsWithItems.length === 0 && <p className="hint">ماژولی چیده نشده است.</p>}
          {wallsWithItems.map((w, i) => (
            <div className="doc-figure" key={w.id}>
              <WallElevation layout={layout} wall={w.id} title={`نمای دیوار ${w.label}`} showDims bodyThickness={bodyThickness} />
              {i === 0 && <p className="doc-caption">نماها از داخل اتاق رسم شده‌اند؛ اندازه‌ها به میلی‌متر است.</p>}
            </div>
          ))}
        </div>

        <h3>۳. نمای سه‌بعدی</h3>
        <div className="doc-shots">
          <div className="doc-figure">
            {customIso || shots.iso ? (
              <img src={customIso || shots.iso} alt="نمای ایزومتریک" />
            ) : (
              <div className="doc-placeholder">{shotError ? 'عکسی ساخته نشد' : 'در حال ساخت عکس…'}</div>
            )}
            <p className="doc-caption">ایزومتریک{customIso ? ' (عکس انتخابی)' : ''}</p>
          </div>
          <div className="doc-figure">
            {customFront || shots.front ? (
              <img src={customFront || shots.front} alt="نمای روبه‌رو" />
            ) : (
              <div className="doc-placeholder">{shotError ? 'عکسی ساخته نشد' : 'در حال ساخت عکس…'}</div>
            )}
            <p className="doc-caption">روبه‌رو{customFront ? ' (عکس انتخابی)' : ''}</p>
          </div>
        </div>


        <h3>۴. خلاصه‌ی متریال</h3>
        <div className="table-wrap">
          <table className="doc-table">
            <tbody>
              <tr>
                <th>طول کابینت‌ها</th>
                <td>{num(summary.meters.total)} متر</td>
                <th>صفحه‌ی کابینتی</th>
                <td>{num(summary.meters.countertop)} متر</td>
              </tr>
              <tr>
                <th>تعداد ماژول ساخته‌شده</th>
                <td>{summary.built}</td>
                <th>لوازم خانگی</th>
                <td>{summary.appliances}</td>
              </tr>
              <tr>
                <th>ورق لازم</th>
                <td>{summary.nest.totals.sheetCount} ورق</td>
                <th>متریال خالص</th>
                <td>{num(summary.nest.totals.usedArea)} متر مربع</td>
              </tr>
              <tr>
                <th>نوار لبه</th>
                <td>{num(summary.bands.reduce((s, b) => s + b.meters, 0))} متر</td>
                <th>ضایعات برش</th>
                <td>{num(summary.nest.totals.wastePercent)}٪</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* متریال به تفکیک نوع ورق — همان اعداد «لیست برش کارگاه» */}
        <div className="table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th>نوع ورق</th>
                <th>تعداد قطعه</th>
                <th>تعداد ورق</th>
                <th>مساحت قطعات (m²)</th>
                <th>مساحت ورق‌ها (m²)</th>
                <th>ضایعات</th>
              </tr>
            </thead>
            <tbody>
              {summary.nest.materials.map((m) => (
                <tr key={m.key}>
                  <td>{m.label}</td>
                  <td>{num(m.partCount)}</td>
                  <td>{num(m.sheetCount)}</td>
                  <td>{m.usedArea.toFixed(2)}</td>
                  <td>{m.sheetArea.toFixed(2)}</td>
                  <td>{m.wastePercent.toFixed(1)}٪</td>
                </tr>
              ))}
              <tr>
                <td><strong>جمع</strong></td>
                <td>{num(summary.nest.totals.partCount)}</td>
                <td>{num(summary.nest.totals.sheetCount)}</td>
                <td>{summary.nest.totals.usedArea.toFixed(2)}</td>
                <td>{summary.nest.totals.sheetArea.toFixed(2)}</td>
                <td>{summary.nest.totals.wastePercent.toFixed(1)}٪</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3>۵. ریز قطعات (خلاصه‌ی ابعاد)</h3>
        <p className="doc-caption">
          همان قطعه‌های «پروژه و قطعات» و «لیست برش کارگاه»؛ {num(summary.aggregated.length)} اندازه · جمع{' '}
          {num(summary.aggregated.reduce((s, r) => s + r.count, 0))} قطعه.
        </p>
        <div className="table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th>نوع ورق</th>
                <th>ابعاد (mm)</th>
                <th>تعداد</th>
                <th>وجه نوار</th>
                <th>رگه</th>
                <th>قطعه‌ها</th>
              </tr>
            </thead>
            <tbody>
              {summary.aggregated.map((r) => (
                <tr key={r.key}>
                  <td>{MATERIAL_LABELS[r.material] || r.material}</td>
                  <td>{dimText(r.length, r.width)}</td>
                  <td>{num(r.count)}</td>
                  <td>{r.edgeText}</td>
                  <td>{grainLabel(r.grain)}</td>
                  <td>{[...r.labels].slice(0, 3).join(' · ')}{r.labels.length > 3 ? ' …' : ''}</td>
                </tr>
              ))}
              {summary.aggregated.length === 0 && (
                <tr>
                  <td colSpan={6}>قطعه‌ای در لیست نیست.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {summary.hardware.length > 0 && (
          <>
            <h3>۶. یراق‌آلات</h3>
            <div className="table-wrap">
              <table className="doc-table">
                <thead>
                  <tr>
                    <th>یراق</th>
                    <th>تعداد</th>
                    <th>واحد</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.hardware.map((h) => (
                    <tr key={h.id}>
                      <td>{h.name}</td>
                      <td>{num(h.quantity)}</td>
                      <td>{h.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {summary.total !== null && (
          <div className="doc-total">
            <span>مبلغ برآوردی طبق پیش‌فاکتور</span>
            <b>{fmt(summary.total)} تومان</b>
          </div>
        )}

        <div className="doc-sign">
          <div>
            <span>امضای طراح</span>
            <i />
          </div>
          <div>
            <span>امضای مشتری (تأیید طرح و ابعاد)</span>
            <i />
          </div>
        </div>
      </div>
    </section>
  )
}

// رنگ درب‌ها از ورق نمای پروژه؛ اگر نبود خالی می‌ماند و scene3d رنگ پیش‌فرض را می‌گذارد
function facadeColorOf(sheetColors, layout) {
  const placement = layout.placements.find((p) => p.facadeSheetId)
  if (!placement) return ''
  return sheetColors[placement.facadeSheetId] || ''
}

