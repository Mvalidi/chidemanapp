import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildExplodedUnit } from '../lib/explode3d.js'
import { num } from '../lib/format.js'

// همان رنگ پس‌زمینه‌ی نمای سه‌بعدی
const BG_COLOR = 0xf1f5f9

// نقشه‌ی انفجاری یک یونیت: بدنه‌ی همان یونیت با فاصله‌ی بین قطعاتش، با شماره‌ی هر قطعه و فهرست شماره‌ها.
// قطعات با ماوس می‌چرخند و زوم می‌شوند و شدت باز شدنشان با لغزنده تنظیم می‌شود.
export default function ExplodedView({
  layout,
  placement,
  bodyThickness = 18,
  gaps,
  ties,
  backGroove,
  handleProfile,
  frameProfile,
  doorDecor = null,
  bodyColor = '',
  facadeColor = '',
  backColor = '',
  sheetColors = {},
}) {
  const hostRef = useRef(null)
  const fitRef = useRef(() => {})
  const balloonRefs = useRef([])
  const [amount, setAmount] = useState(1)

  // نقشه با تغییر ابعاد، جای یونیت، ورق‌ها یا تنظیمات ساخته می‌شود؛ خطای ساخت را
  // ErrorBoundary همین بخش نشان می‌دهد (نه کل برنامه).
  const unit = useMemo(
    () =>
      buildExplodedUnit(layout, placement, {
        thickness: bodyThickness,
        gaps,
        ties,
        backGroove,
        handleProfile,
        frameProfile,
        doorDecor,
        colors: { body: bodyColor, facade: facadeColor, back: backColor, sheetColors },
        amount: 1,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      layout,
      placement.id,
      placement.moduleId,
      placement.wall,
      placement.name,
      placement.width,
      placement.height,
      placement.depth,
      placement.elevation,
      placement.offset,
      placement.insert,
      placement.hasFront,
      placement.hasBack,
      placement.handleType,
      bodyThickness,
      gaps,
      ties,
      backGroove,
      handleProfile,
      frameProfile,
      doorDecor,
      bodyColor,
      facadeColor,
      backColor,
      sheetColors,
    ],
  )

  // آزادکردن هندسه‌های نقشه‌ی قبلی وقتی ابعاد یا ورق‌ها عوض می‌شوند
  useEffect(() => () => unit.dispose(), [unit])

  // لغزنده‌ی شدت باز شدن: قطعات بدون ساختن دوباره‌ی نقشه جابه‌جا می‌شوند
  useEffect(() => {
    unit.setAmount(amount)
  }, [unit, amount])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(BG_COLOR, 1)
    host.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.15))
    const sun = new THREE.DirectionalLight(0xffffff, 1.3)
    sun.position.set(2600, 3800, 3200)
    scene.add(sun)
    scene.add(unit.group)

    const camera = new THREE.PerspectiveCamera(42, 1, 5, 80000)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.12
    controls.rotateSpeed = 0.9
    controls.zoomSpeed = 2
    controls.panSpeed = 1.2

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    // دوربین روی کادر نقشه تنظیم می‌شود؛ جهت دید از سمت درب یونیت است
    const fit = () => {
      const box = unit.bounds()
      if (box.isEmpty()) return
      const center = box.getCenter(new THREE.Vector3())
      const sphere = box.getBoundingSphere(new THREE.Sphere())
      const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.05
      camera.position.copy(center).addScaledVector(unit.viewDir, Math.max(dist, 400))
      controls.target.copy(center)
      controls.update()
    }
    fitRef.current = fit
    fit()

    // شماره‌ی قطعه‌ها روی نقشه: مرکز هر قطعه به مختصات صفحه تبدیل می‌شود
    // بالون‌هایی که روی هم می‌افتند (مثل قطعات نزدیک داخل یک جعبه‌ی کشو) کمی از هم باز می‌شوند
    // تا شماره‌ها خوانا بمانند؛ جابه‌جایی حداکثر چند پیکسل است و از مرکز قطعه دور نمی‌شود.
    const MIN_BALLOON_GAP = 24
    const placeBalloons = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      const pts = []
      unit.parts.forEach((part, i) => {
        const el = balloonRefs.current[i]
        if (!el) return
        const v = part.at.clone().project(camera)
        const visible = v.z > -1 && v.z < 1 && w > 0 && h > 0
        el.style.opacity = visible ? '1' : '0'
        if (!visible) return
        pts.push({ el, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h })
      })
      for (let iter = 0; iter < 4; iter++) {
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const a = pts[i]
            const b = pts[j]
            let dx = b.x - a.x
            let dy = b.y - a.y
            let d = Math.hypot(dx, dy)
            if (d >= MIN_BALLOON_GAP) continue
            if (d < 0.01) {
              dx = 0
              dy = -1
              d = 1
            }
            const push = (MIN_BALLOON_GAP - d) / 2 + 0.5
            const ux = dx / d
            const uy = dy / d
            a.x -= ux * push
            a.y -= uy * push
            b.x += ux * push
            b.y += uy * push
          }
        }
      }
      pts.forEach(({ el, x, y }) => {
        const cx = Math.max(14, Math.min(w - 14, x))
        const cy = Math.max(14, Math.min(h - 14, y))
        el.style.transform = `translate(-50%, -50%) translate(${cx}px, ${cy}px)`
      })
    }

    let raf = 0
    const animate = () => {
      controls.update()
      renderer.render(scene, camera)
      placeBalloons()
      raf = requestAnimationFrame(animate)
    }
    animate()

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      controls.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement)
      balloonRefs.current = []
    }
  }, [unit])

  const parts = unit.parts

  return (
    <div className="card explode-wrap">
      <h3>
        نقشه انفجاری: {placement.name} ({num(placement.width)}×{num(placement.height)}×{num(placement.depth)})
      </h3>
      <p className="hint">
        قطعات این یونیت از هم باز شده‌اند؛ با ماوس بچرخانید و زوم کنید. با لغزنده‌ی «شدت باز شدن» فاصله‌ی قطعات را
        عوض کنید تا داخل بدنه و پشت درب هم دیده شود. شماره‌ی هر قطعه روی نقشه است و نامش در فهرست پایین.
      </p>
      <div className="actions explode-tools">
        <button type="button" onClick={() => fitRef.current()}>
          بازنشانی نما
        </button>
        <label className="explode-range">
          شدت باز شدن
          <input type="range" min="0" max="2" step="0.1" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
          <span>{num(Math.round(amount * 100))}%</span>
        </label>
        <span className="hint">{num(parts.length)} قطعه در این نقشه</span>
      </div>
      <div className="explode3d" ref={hostRef}>
        {parts.map((p, i) => (
          <span key={`${p.index}-${p.name}`} className="explode-balloon" ref={(el) => (balloonRefs.current[i] = el)}>
            {num(p.index)}
          </span>
        ))}
      </div>
      {parts.length > 0 && (
        <div className="explode-legend">
          {parts.map((p) => (
            <span key={`lg-${p.index}-${p.name}`} className="explode-legend-item">
              <i>{num(p.index)}</i>
              {p.name}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
