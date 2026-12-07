import { useCallback, useEffect, useRef, useState } from 'react'
import Layout from './Layout.jsx'
import View3D from './View3D.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import Icon from './Icon.jsx'
import { DEFAULT_SPLIT, MAX_SPLIT, MIN_SPLIT, readProSplit, saveProSplit } from '../lib/theme.js'

// محیط کار حرفه‌ای: مثل نرم‌افزارهای سه‌بعدی، دو فضای کاری روی یک صفحه —
// سمت راست «طراحی چیدمان» (نقشه‌ی دوبعدی + فرم ماژول) و سمت چپ «نمای سه‌بعدی».
// هر دو همان بخش‌های اصلی برنامه‌اند (Layout و View3D) با همان props، پس قواعد و
// حالت‌هایشان یکی است؛ فقط کنار هم دیده می‌شوند.
// بین دو فضا یک دستگیره است: با کشیدن (یا کلیدهای چپ/راست روی آن) عرض‌ها عوض می‌شود
// و در همین دستگاه ذخیره می‌ماند. هر فضا هم دکمه‌ی «تمام‌صفحه» دارد.
const clamp = (v) => Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, v))

export default function ProWorkspace({ layoutProps, view3dProps }) {
  const wrapRef = useRef(null)
  const [split, setSplit] = useState(() => readProSplit())
  // فضایی که تمام‌صفحه شده است: 'layout' | 'view' | null
  const [maxPane, setMaxPane] = useState(null)
  const dragging = useRef(false)

  // آخرین عرض انتخاب‌شده در همین دستگاه ذخیره می‌شود
  useEffect(() => {
    saveProSplit(split)
  }, [split])

  // کشیدن دستگیره: نسبت از موقعیت ماوس روی کل محیط کار حساب می‌شود (راست‌به‌چپ)
  const moveTo = useCallback((clientX) => {
    const rect = wrapRef.current ? wrapRef.current.getBoundingClientRect() : null
    if (!rect || !rect.width) return
    setSplit(clamp(((rect.right - clientX) / rect.width) * 100))
  }, [])

  useEffect(() => {
    const onMove = (e) => {
      if (!dragging.current) return
      e.preventDefault()
      moveTo(e.clientX)
    }
    const onUp = () => {
      dragging.current = false
      document.body.classList.remove('pro-resizing')
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      document.body.classList.remove('pro-resizing')
    }
  }, [moveTo])

  function startDrag(e) {
    if (e.button !== undefined && e.button !== 0) return
    dragging.current = true
    document.body.classList.add('pro-resizing')
    moveTo(e.clientX)
  }

  // کلیدهای جهت‌دار روی دستگیره: چپ/راست = باریک‌تر/پهن‌تر شدن فضای نقشه
  function onKeyDown(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const step = e.shiftKey ? 10 : 2
    setSplit((v) => clamp(v + (e.key === 'ArrowRight' ? step : -step)))
  }

// عرض فضای نقشه با یک متغیر CSS به شبکه داده می‌شود تا در عرض‌های کم هم
  // قاعده‌های واکنش‌گرا بتوانند یک‌ستونی‌اش کنند
  const gridStyle = { '--pro-split': `${split}%` }

  return (
    <div className="pro-workspace" ref={wrapRef} style={gridStyle} data-max={maxPane || ''}>
      {maxPane !== 'view' && (
        <section className={`pro-pane pro-pane-layout${maxPane === 'layout' ? ' is-max' : ''}`}>
          <header className="pro-pane-head">
            <span className="pro-pane-title">
              <Icon name="plan" size={15} />
              طراحی چیدمان
            </span>
            <span className="pro-pane-tools">
              <button
                type="button"
                title={maxPane === 'layout' ? 'برگشت به دو فضا' : 'تمام‌صفحه‌ی نقشه'}
                onClick={() => setMaxPane(maxPane === 'layout' ? null : 'layout')}
              >
                <Icon name={maxPane === 'layout' ? 'copy' : 'screens'} size={14} />
                {maxPane === 'layout' ? 'دو فضا' : 'تمام‌صفحه'}
              </button>
            </span>
          </header>
          <div className="pro-pane-body">
            <ErrorBoundary key="pro-layout" title="فضای طراحی چیدمان نمایش داده نشد">
              <Layout {...layoutProps} />
            </ErrorBoundary>
          </div>
        </section>
      )}

      {maxPane === null && (
        <div
          className="pro-divider"
          role="separator"
          aria-orientation="vertical"
          aria-label="تغییر عرض دو فضا"
          aria-valuenow={Math.round(split)}
          aria-valuemin={MIN_SPLIT}
          aria-valuemax={MAX_SPLIT}
          tabIndex={0}
          onPointerDown={startDrag}
          onKeyDown={onKeyDown}
          onDoubleClick={() => setSplit(DEFAULT_SPLIT)}
          title="برای تغییر عرض بکشید؛ دوبار کلیک = نصف‌نصف"
        >
          <span />
        </div>
      )}

      {maxPane !== 'layout' && (
        <section className={`pro-pane pro-pane-view${maxPane === 'view' ? ' is-max' : ''}`}>
          <header className="pro-pane-head">
            <span className="pro-pane-title">
              <Icon name="cube" size={15} />
              نمای سه‌بعدی
            </span>
            <span className="pro-pane-tools">
              <button
                type="button"
                title={maxPane === 'view' ? 'برگشت به دو فضا' : 'تمام‌صفحه‌ی نمای سه‌بعدی'}
                onClick={() => setMaxPane(maxPane === 'view' ? null : 'view')}
              >
                <Icon name={maxPane === 'view' ? 'copy' : 'screens'} size={14} />
                {maxPane === 'view' ? 'دو فضا' : 'تمام‌صفحه'}
              </button>
            </span>
          </header>
          <div className="pro-pane-body">
            <ErrorBoundary key="pro-view" title="فضای نمای سه‌بعدی نمایش داده نشد">
              <View3D {...view3dProps} />
            </ErrorBoundary>
          </div>
        </section>
      )}
    </div>
  )
}
