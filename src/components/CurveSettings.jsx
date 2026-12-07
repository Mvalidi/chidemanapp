import { num as showNum } from '../lib/format.js'
import { CURVE_SIDES, CORNER_SIDES, DEFAULT_CURVE, DEFAULT_CORNER, CORNER_FLAP, curveInfo, cornerInfo } from '../lib/curve.js'

const num = (raw) => Math.max(0, Number(raw) || 0)
// نمایش عدد با حداکثر دو رقم اعشار در کادرها

// خمیدگی و کنج گرد یک ماژول. هر دو با شعاع و زاویه تعریف می‌شوند.
export default function CurveSettings({ placement, onChange }) {
  const curve = curveInfo(placement)
  const corner = cornerInfo(placement)

  return (
    <>
      <div className="card">
        <h3>ماژول خمیده: {placement.name}</h3>
        <p className="hint">
          راست یا چپ: جلو در پلان قوس می‌گیرد؛ کف، سقف، قفسه و درب‌ها منحنی می‌شوند و جداره‌ی همان سمت پنل خمیده است.
          بالا یا پایین: فقط لبه‌ی درب‌ها قوسی بریده می‌شود (بدون خم). ورق به‌صورت مستطیل دور قطعه حساب می‌شود.
        </p>
        <div className="form-grid">
          <label className="check-label">
            <input type="checkbox" checked={Boolean(placement.curved)} onChange={(e) => onChange({ curved: e.target.checked })} />
            <span>ماژول خمیده است</span>
          </label>
          {curve.on && (
            <>
              <label>
                سمت خمیدگی
                <select value={curve.side} onChange={(e) => onChange({ curveSide: e.target.value })}>
                  {CURVE_SIDES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label>
                شعاع (mm)
                <input type="number" min="0" value={showNum(placement.curveRadius ?? DEFAULT_CURVE.radius)} onChange={(e) => onChange({ curveRadius: num(e.target.value) })} />
              </label>
              <label>
                زاویه (درجه)
                <input type="number" min="0" max="360" value={showNum(placement.curveAngle ?? DEFAULT_CURVE.angle)} onChange={(e) => onChange({ curveAngle: Math.min(360, num(e.target.value)) })} />
              </label>
            </>
          )}
        </div>
        {curve.on && (
          <p className="hint">
            طول کمان هر قطعه: {Math.round(curve.arc)} mm · برآمدگی قوس: {Math.round(curve.bulge)} mm
            {curve.plan ? ' · پنل‌های منحنی خم می‌شوند' : ' · فقط برش CNC، بدون خم'}
          </p>
        )}
      </div>

      <div className="card">
        <h3>کنج گرد: {placement.name}</h3>
        <p className="hint">
          یونیت مثل یونیت ساده می‌ماند (بغل، کف، سقف، قفسه و درب کامل و مستطیلی) و بیرون بغل هر سمت انتخاب‌شده
          یک تکه‌ی صاف موازی بغل اضافه می‌شود: هم‌تراز با رویه‌ی درب و به طول ۸۰ میلی‌متر به سمت عقب.
        </p>
        <div className="form-grid">
          <label className="check-label">
            <input type="checkbox" checked={Boolean(placement.roundedCorner)} onChange={(e) => onChange({ roundedCorner: e.target.checked })} />
            <span>کنج گرد دارد</span>
          </label>
          {corner.on && (
            <>
              <label>
                سمت کنج گرد
                <select value={corner.side} onChange={(e) => onChange({ cornerSide: e.target.value })}>
                  {CORNER_SIDES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label>
                شعاع خم (mm)
                <input type="number" min="1" value={showNum(placement.cornerRadius ?? DEFAULT_CORNER.radius)} onChange={(e) => onChange({ cornerRadius: Math.max(1, num(e.target.value)) })} />
              </label>
            </>
          )}
        </div>
        {corner.on && (
          <p className="hint">
            تکه‌ی صاف: {CORNER_FLAP} میلی‌متر (هم‌تراز درب، به سمت عقب) · سمت: {corner.sideLabel}
          </p>
        )}
      </div>
    </>
  )
}
