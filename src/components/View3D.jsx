import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { DEFAULT_WOOD, prepareWoodImages } from '../lib/woodTextures.js'
import { ENV_PRESETS, envPresetOf } from '../lib/renderEnvs.js'
import { SPIN_VIDEO, pickSpinVideoMime, spinQualityFor, spinVideoExt } from '../lib/spinVideo.js'
import { VIEWS, roomSize, cameraFor, buildScene, hiddenWallsOf, wallsKey, placementWorldBox } from '../lib/scene3d.js'
import { roomGeometry, wallDirectionLabel } from '../lib/room.js'
import HardwareLegend from './HardwareLegend.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'
import { MATERIAL_LABELS } from '../lib/parts.js'
import { GRAIN_OPTIONS } from '../lib/sheets.js'
import { downloadDae } from '../lib/exportDae.js'
import {
  buildSketchupModel,
  sketchupModelJson,
  parseSketchupEdits,
  applySketchupEdits,
  removeCustomGeometry,
  customGeometryUnits,
  downloadTextFile,
} from '../lib/sketchupBridge.js'
import sketchupScript from '../../sketchup/chideman_sketchup.rb?raw'
import { DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE } from '../lib/storage.js'
import { arcDescriptor } from '../lib/curve.js'
import { bandMeters, canonicalEdges, edgeLabel } from '../lib/nesting.js'
import { isApplianceModule } from '../lib/modules.js'
import EdgePicker from './EdgePicker.jsx'
import ExplodedView from './ExplodedView.jsx'
import Icon from './Icon.jsx'
import { num } from '../lib/format.js'
import { spreadLabels } from '../lib/dimLabels.js'

const BG_COLOR = 0xf1f5f9
// آرایه‌ی ثابت (نه [] تازه در هر رندر) تا افکت دیکد عکس‌های چوب بی‌پایان تکرار نشود
const NO_WOOD_IMAGES = []
const NO_SAVED_VIEWS = []

// کلیک چپ در هر حالت چه کاری کند. کلیک راست برعکس آن است.
const MODES = {
  move: { label: 'حرکت', left: THREE.MOUSE.PAN, right: THREE.MOUSE.ROTATE },
  rotate: { label: 'چرخش', left: THREE.MOUSE.ROTATE, right: THREE.MOUSE.PAN },
}

// کمرنگ‌کردن درب‌ها (و لبه‌هایشان) تا یونیت‌های داخلی دیده شوند
function fadeDoors(content, faded) {
  if (!content) return
  content.traverse((obj) => {
    if (!obj.userData.isDoor || !obj.material) return
    obj.material.transparent = faded
    obj.material.opacity = faded ? 0.1 : 1
    obj.material.depthWrite = !faded
    obj.material.needsUpdate = true
  })
}

// رنگ یونیت انتخاب‌شده: قطعه‌های همان یونیت آبی می‌شوند تا معلوم باشد کدام یونیت باز است.
// متریال هر قطعه جداست، پس تغییر رنگ فقط روی همان یونیت می‌ماند؛ رنگ اصلی در userData نگه داشته می‌شود.
const PICK_COLOR = 0x2563eb
const PICK_TINT = new THREE.Color(0x3b82f6)
function highlightPlacement(content, placementId) {
  if (!content) return
  content.traverse((obj) => {
    const mat = obj.material
    const id = obj.userData ? obj.userData.placementId : undefined
    // فقط قطعه‌های ماژول‌ها (نه کف، دیوار و نقاط یراق) رنگ می‌گیرند
    if (!mat || id === undefined || id === null) return
    const on = Boolean(placementId) && id === placementId
    if (mat.isLineBasicMaterial) {
      if (obj.userData.baseLineColor === undefined) obj.userData.baseLineColor = mat.color.getHex()
      mat.color.setHex(on ? PICK_COLOR : obj.userData.baseLineColor)
      return
    }
    if (!mat.isMeshStandardMaterial) return
    if (obj.userData.baseColor === undefined) obj.userData.baseColor = mat.color.getHex()
    mat.color.setHex(obj.userData.baseColor)
    if (on) mat.color.lerp(PICK_TINT, 0.5)
    mat.emissive.setHex(on ? PICK_COLOR : 0x000000)
    mat.emissiveIntensity = on ? 0.3 : 1
  })
}

// پاک‌کردن و ساختن دوباره‌ی اشیای صحنه با وضعیت دیوارهای پنهان‌شده
function rebuild(engine, hidden) {
  const old = engine.scene.getObjectByName('content')
  if (old) {
    engine.scene.remove(old)
    old.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) obj.material.dispose()
    })
  }
  const content = buildScene(engine.layout, hidden, engine.bodyThickness, engine.countertop, engine.plinthSheet, engine.crownSheet, engine.markers, {
    body: engine.bodyColor,
    facade: engine.facadeColor,
    back: engine.backColor,
    sheetColors: engine.sheetColors,
  }, engine.gaps, engine.ties, { onlyCountertop: Boolean(engine.sheetOnly), backGroove: engine.backGroove, handleProfile: engine.handleProfile, frameProfile: engine.frameProfile, crownProfile: engine.crownProfile, plinthProfile: engine.plinthProfile, doorDecor: engine.doorDecor, wood: { slots: engine.wood, images: engine.woodImages } })
  content.name = 'content'
  fadeDoors(content, engine.doorsFaded)
  highlightPlacement(content, engine.picked)
  engine.scene.add(content)
  engine.hiddenKey = wallsKey(hidden)
}

// دیواری که دوربین پشت آن است، خودکار پنهان می‌شود
function refreshWalls(engine) {
  if (!engine.layout) return
  const hidden = engine.fixedWalls ? {} : hiddenWallsOf(engine.camera.position.toArray(), roomSize(engine.layout))
  if (wallsKey(hidden) !== engine.hiddenKey) rebuild(engine, hidden)
}

// ساخت رندرر، برچسب‌ها، صحنه، دوربین و کنترل‌ها. onPick وقتی کلیک روی ماژول باشد صدا زده می‌شود.
function createEngine(container, onPick) {
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  // رندر واقع‌گرا: tone mapping فیلمی (رنگ‌های روشن نسوزند و سایه‌ها نرم شوند)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.setClearColor(BG_COLOR, 1)
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, 1, 10, 100000)
  const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.1)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xffffff, 1.2)
  sun.position.set(3000, 5000, 4000)
  sun.castShadow = true
  // سایه‌ی نرم با کادر بزرگ (اتاق تا چند متر)؛ بدون این کادر سایه‌ها فقط گوشه‌ی صحنه می‌افتادند
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -8000
  sun.shadow.camera.right = 8000
  sun.shadow.camera.top = 8000
  sun.shadow.camera.bottom = -8000
  sun.shadow.camera.near = 100
  sun.shadow.camera.far = 30000
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 20
  scene.add(sun)
  // نور محیطی استودیو: بازتاب و روشنایی نرم همه‌طرفه — بیشترین سهم را در «عکس‌گونه» شدن رندر دارد
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const envMap = pmrem.fromScene(roomEnv, 0.04).texture
  if (roomEnv.dispose) roomEnv.dispose()
  pmrem.dispose()
  scene.environment = envMap
  scene.environmentIntensity = 0.5

  const controls = new OrbitControls(camera, renderer.domElement)
  // حرکت نرم‌تر و پاسخ سریع‌تر به ماوس
  controls.enableDamping = true
  controls.dampingFactor = 0.12
  controls.rotateSpeed = 0.9
  controls.zoomSpeed = 2.2
  controls.panSpeed = 1.4

  const engine = {
    renderer,
    scene,
    camera,
    controls,
    layout: null,
    hiddenKey: null,
    doorsFaded: false,
    picked: null,
    realistic: true,
    envPreset: 'studio',
  }
  // نور و پس‌زمینه از ترکیب «کیفیت رندر» (واقع‌گرا/سریع) و «محیط رندر» (روشن/شب/گالری) حساب می‌شود
  engine.applyLighting = () => {
    const preset = envPresetOf(engine.envPreset)
    renderer.setClearColor(preset.bg, 1)
    if (engine.realistic !== false) {
      scene.environment = envMap
      scene.environmentIntensity = preset.env
      sun.color.setHex(preset.sun)
      sun.intensity = preset.sunI
      hemi.color.setHex(preset.sky)
      hemi.groundColor.setHex(preset.ground)
      hemi.intensity = preset.hemiI
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = preset.exposure
    } else {
      // حالت سریع: همان نور و رنگ ساده‌ی قبلی (محیط فقط پس‌زمینه را عوض می‌کند)
      scene.environment = null
      scene.environmentIntensity = 0
      sun.color.setHex(0xffffff)
      sun.intensity = 1.2
      hemi.color.setHex(0xffffff)
      hemi.groundColor.setHex(0x94a3b8)
      hemi.intensity = 1.1
      renderer.toneMapping = THREE.NoToneMapping
      renderer.toneMappingExposure = 1
    }
  }
  // کیفیت رندر: واقع‌گرا (نور محیطی + سایه‌ی نرم + tone mapping) یا سریع (فقط رنگ ساده)
  engine.setRealistic = (on) => {
    engine.realistic = Boolean(on)
    engine.applyLighting()
  }
  // محیط رندر: روشن/شب/گالری
  engine.setEnvironment = (id) => {
    engine.envPreset = envPresetOf(id).id
    engine.applyLighting()
  }

  const resize = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  engine.resize = resize
  const observer = new ResizeObserver(resize)
  observer.observe(container)

  // کلیک بدون حرکت روی یک ماژول: شناسه‌ی آن به onPick داده می‌شود
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let downAt = null
  const onDown = (e) => {
    downAt = { x: e.clientX, y: e.clientY }
  }
  const onUp = (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const content = scene.getObjectByName('content')
    // recursive: هر ماژول داخل گروه محلی دیوار خودش است، پس باید داخل گروه‌ها هم جست‌وجو شود
    const hit = content && raycaster.intersectObjects(content.children, true).find((i) => i.object.userData.placementId)
    onPick(hit ? hit.object.userData.placementId : null)
  }
  renderer.domElement.addEventListener('pointerdown', onDown)
  renderer.domElement.addEventListener('pointerup', onUp)

  let frame
  const animate = () => {
    if (!engine.suspend) {
      controls.update()
      refreshWalls(engine)
      renderer.render(scene, camera)
    }
    frame = requestAnimationFrame(animate)
  }
  animate()

  engine.dispose = () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    renderer.domElement.removeEventListener('pointerdown', onDown)
    renderer.domElement.removeEventListener('pointerup', onUp)
    controls.dispose()
    renderer.dispose()
    if (envMap) envMap.dispose()
    container.removeChild(renderer.domElement)
  }
  return engine
}

// ریز قطعات یک یونیت: فقط قطعاتی که از همین ماژول ساخته شده‌اند (sourceId)
// ورودی عددی درجا: با Enter یا خروج از کادر ثبت می‌شود و مقدار نامعتبر برمی‌گردد.
// مقدار اولیه از prop خوانده می‌شود؛ کلید این کامپوننت در جدول با مقدار همراه است تا پس از تغییر از جای دیگر بازنشانی شود.
function NumberCell({ value, onCommit, min = 1, max = null }) {
  const [draft, setDraft] = useState(() => String(num(value)))
  function commit() {
    let n = Math.round(Number(draft) * 10) / 10
    if (max !== null && n > max) n = max
    if (!Number.isFinite(n) || n < min || n === value) {
      setDraft(String(num(value)))
      return
    }
    onCommit(n)
  }
  return (
    <input
      className="inline-number"
      type="number"
      min={min}
      max={max ?? undefined}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}

// ریز قطعات یونیت انتخاب‌شده. ستون‌ها همان ستون‌های جدول «پروژه و قطعات» است و
// طول، عرض، نوع ورق و رگه همان‌جا قابل ویرایش‌اند و روی قطعه‌های پروژه ذخیره می‌شوند.
function UnitParts({ placement, parts, onPartUpdate, onPartRemove }) {
  // داده‌ی قدیمی ممکن است ردیف ناقص داشته باشد؛ همان ردیف‌ها نباید کل بخش را از کار بیندازند
  const rows = (Array.isArray(parts) ? parts : []).filter((p) => p && p.sourceId === placement.id)
  const totalArea = rows.reduce((s, p) => s + (p.length * p.width * p.quantity) / 1e6, 0)
  // وجه‌های نوار هر قطعه: مقدار ذخیره‌شده روی قطعه، وگرنه پیش‌فرض همان نوع ورق
  const edgesOf = (p) => canonicalEdges(p.edges, p.material)
  const totalBand = rows.reduce(
    (s, p) => s + bandMeters(edgesOf(p), p.length, p.width) * Math.max(1, p.quantity || 1),
    0,
  )

  return (
    <div className="card table-wrap">
      <h3>
        ریز قطعات: {placement.name} ({num(placement.width)}×{num(placement.height)}×{num(placement.depth)})
      </h3>
      {rows.length === 0 ? (
        <p className="hint">
          {isApplianceModule(placement.moduleId)
            ? 'این ماژول لوازم خانگی است (یخچال، گاز، سینک، هود، فر، ظرفشویی یا لباسشویی)؛ قطعه‌ی ورقی ندارد و در لیست برش نمی‌آید. فقط ابعاد و جای آن در چیدمان اثر دارد.'
            : 'برای این یونیت قطعه‌ای ثبت نشده است. در بخش «پروژه و قطعات» لیست را از چیدمان بازتولید کنید.'}
        </p>
      ) : (
        <>
          <p className="hint">
            {rows.length} ردیف قطعه · {num(rows.reduce((s, p) => s + (p.quantity || 1), 0))} قطعه · مساحت {totalArea.toFixed(2)} متر مربع
            · نوار لبه {totalBand.toFixed(2)} متر
            · طول و عرض و نوع ورق و رگه و تعداد وجه نوار را همین‌جا عوض کنید؛ در لیست برش، پیش‌فاکتور و «پروژه و قطعات» هم اعمال می‌شود.
          </p>
          <p className="hint">
            وجه نوار: روی مستطیل هر قطعه همان لبه‌ای را که نوار می‌خورد روشن کنید — بالا «جلو» و پایین «پشت» (لبه‌های
            طول)، چپ و راست «کنار چپ» و «کنار راست» (لبه‌های عرض). درب و کشوی نما پیش‌فرض دور تا دور، بدنه فقط جلو و
            پشت بدون نوار است؛ متراژ هر ردیف زیر همان پیکر نوشته شده است.
          </p>
          <table>
            <thead>
              <tr>
                <th>ماژول</th>
                <th>قطعه</th>
                <th>طول (mm)</th>
                <th>عرض (mm)</th>
                <th>تعداد</th>
                <th>نوع ورق</th>
                <th>رگه قطعه</th>
                <th>وجه نوار</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>{p.moduleName}</td>
                  <td>
                    {p.partName}
                    {p.arc && (
                      <span className="hint arc-tag">
                        کمان R{num(p.arc.radius)} · {num(p.arc.angle)}° · طول کمان {num(p.arc.arcLength)} · سمت{' '}
                        {p.arc.side === 'left' ? 'چپ' : 'راست'}
                      </span>
                    )}
                    {p.notches?.length > 0 && <span className="hint arc-tag">دوربرش ستون: {p.notches.map((n) => `${num(n.to - n.from)}×${num(n.depthTo - n.depthFrom)} mm`).join('، ')}</span>}
                  </td>
                  <td>
                    <NumberCell
                      key={`len-${p.id}-${p.length}`}
                      value={p.length}
                      onCommit={(n) => onPartUpdate(p.id, { length: n })}
                    />
                  </td>
                  <td>
                    <NumberCell
                      key={`wid-${p.id}-${p.width}`}
                      value={p.width}
                      onCommit={(n) => onPartUpdate(p.id, { width: n })}
                    />
                  </td>
                  <td>{num(p.quantity)}</td>
                  <td>
                    <select
                      className="inline-select"
                      value={p.material}
                      onChange={(e) => onPartUpdate(p.id, { material: e.target.value })}
                    >
                      {Object.entries(MATERIAL_LABELS).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      className="inline-select"
                      value={p.grain || 'none'}
                      onChange={(e) => onPartUpdate(p.id, { grain: e.target.value })}
                    >
                      {GRAIN_OPTIONS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <EdgePicker
                      compact
                      value={p.edges}
                      material={p.material}
                      onChange={(edges) => onPartUpdate(p.id, { edges })}
                    />
                    <span className="hint band-meters">
                      {edgeLabel(p.edges, p.material)} · {bandMeters(edgesOf(p), p.length, p.width).toFixed(2)} م
                    </span>
                  </td>
                  <td className="actions">
                    <button type="button" className="danger" onClick={() => onPartRemove(p.id)}>
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}

export default function View3D({
  layout,
  bodyThickness,
  countertop,
  plinthSheet,
  crownSheet,
  onEditPlacement,
  onLayoutChange = () => {},
  hardwareMarks = [],
  bodyColor = '',
  facadeColor = '',
  backColor = '',
  sheetColors = {},
  parts = [],
  onPartsChange = () => {},
  projectName = '',
  gaps = DEFAULT_GAPS,
  ties = DEFAULT_TIES,
  backGroove = DEFAULT_BACK_GROOVE,
  handleProfile = DEFAULT_HANDLE_PROFILE,
  frameProfile = DEFAULT_FRAME_PROFILE,
  // پروفیل تزئینی از سبک پروژه می‌آید (App می‌فرستد)؛ null یعنی ورق ساده‌ی تاج/پاخور
  crownProfile = null,
  plinthProfile = null,
  // عرض قاب درب قابدار (سبک کلاسیک، فاز ۲)؛ ۰ یعنی درب صاف
  doorDecor = null,
  // بافت چوب پروژه (سه اسلات نما/بدنه/صفحه) + عکس‌های کتابخانه‌ی چوب برای «رندر واقع‌گرا»
  wood = DEFAULT_WOOD,
  woodImages = NO_WOOD_IMAGES,
  // نماهای ذخیره‌شده‌ی همین پروژه: [{ id, name, position:[x,y,z], target:[x,y,z], env }]
  savedViews = NO_SAVED_VIEWS,
  onSavedViewsChange = null,
  showHardware = true,
  onToggleHardware = () => {},
}) {
  const containerRef = useRef(null)
  const engineRef = useRef(null)
  const [view, setView] = useState('iso')
  const [mode, setMode] = useState('rotate')
  const [picked, setPicked] = useState(null)
  // شناسه‌ی یونیتی که ریز قطعاتش باز است (فقط وقتی با ماژول انتخاب‌شده یکی باشد نمایش داده می‌شود)
  const [partsId, setPartsId] = useState(null)
  // شناسه‌ی یونیتی که نقشه‌ی انفجاری‌اش باز است
  const [explodeId, setExplodeId] = useState(null)
  const [doorsFaded, setDoorsFaded] = useState(false)
  // پیام کوتاه بعد از خروجی گرفتن
  const [exportInfo, setExportInfo] = useState('')
  // حالت ارائه: بدون نوار و دکمه، چرخش آرام خودکار و پس‌زمینه‌ی روشن (برای نشان دادن به مشتری)
  const [present, setPresent] = useState(false)
  // نمایش ابعاد روی مدل (طول دیوارها + ابعاد یونیت انتخاب‌شده)
  const [showDims, setShowDims] = useState(true)
  const [fixedWalls, setFixedWalls] = useState(false)
  // «نمایش خام صفحه»: فقط صفحه‌ی کابینتی با حفره‌های سینک/گاز و دوربرش ستون دیده می‌شود
  const [sheetOnly, setSheetOnly] = useState(false)
  // کیفیت رندر: واقع‌گرا (نور محیطی استودیو، سایه‌ی نرم، tone mapping فیلمی) یا سریع
  const [realistic, setRealistic] = useState(true)
  // با دیکد شدن عکس‌های چوب یک بار زیاد می‌شود تا صحنه با بافت دوباره ساخته شود
  const [woodTick, setWoodTick] = useState(0)
  // محیط رندر: روشن/شب/گالری (با هر «نمای ذخیره‌شده» هم برمی‌گردد)
  const [envPreset, setEnvPreset] = useState('studio')
  const dimRefs = useRef({})
  const leaderRefs = useRef({})

  // موتور سه‌بعدی یک بار ساخته می‌شود و با خروج از صفحه پاک می‌شود
  useEffect(() => {
    const engine = createEngine(containerRef.current, setPicked)
    engineRef.current = engine
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [])

  // کیفیت رندر با دکمه‌ی «رندر واقع‌گرا» عوض می‌شود
  useEffect(() => {
    const engine = engineRef.current
    if (engine && engine.setRealistic) engine.setRealistic(realistic)
  }, [realistic])

  // محیط رندر (روشن/شب/گالری)
  useEffect(() => {
    const engine = engineRef.current
    if (engine && engine.setEnvironment) engine.setEnvironment(envPreset)
  }, [envPreset])

  // نماهای ذخیره‌شده: ذخیره‌ی نمای فعلی، پریدن به نما، حذف نما
  function saveCurrentView() {
    const engine = engineRef.current
    if (!engine || !onSavedViewsChange) return
    const name = window.prompt('نام این نما (مثلاً «نمای روبه‌روی مشتری»):', `نمای ${savedViews.length + 1}`)
    if (name === null) return
    const entry = {
      id: `v${Date.now().toString(36)}`,
      name: String(name || '').trim() || `نمای ${savedViews.length + 1}`,
      position: engine.camera.position.toArray().map((n) => Math.round(n)),
      target: engine.controls.target.toArray().map((n) => Math.round(n)),
      env: engine.envPreset || 'studio',
    }
    onSavedViewsChange([...(savedViews || []), entry])
    setExportInfo(`نما ذخیره شد: ${entry.name}`)
  }

  function goToSavedView(entry) {
    const engine = engineRef.current
    if (!engine || !entry || !Array.isArray(entry.position) || !Array.isArray(entry.target)) return
    engine.camera.position.set(...entry.position)
    engine.controls.target.set(...entry.target)
    engine.controls.update()
    if (entry.env) setEnvPreset(entry.env)
    setPresent(false)
  }

  function removeSavedView(id) {
    if (!onSavedViewsChange) return
    onSavedViewsChange((savedViews || []).filter((v) => v.id !== id))
  }

  // عکس‌های کتابخانه‌ی چوب باید قبل از ساخت صحنه در حافظه دیکد شده باشند
  useEffect(() => {
    let cancelled = false
    prepareWoodImages(woodImages).then(() => {
      if (!cancelled) setWoodTick((n) => n + 1)
    })
    return () => {
      cancelled = true
    }
  }, [woodImages])

  // با تغییر چیدمان یا نما، دوربین و صحنه به‌روز می‌شوند
  useEffect(() => {
    const engine = engineRef.current
    const room = roomSize(layout)
    // نسبت کادر برای حساب‌کردن فاصله‌ی دوربین (روی صفحه‌های پهن، نما بُرش نمی‌خورد)
    const cam = cameraFor(view, room, engine && engine.camera ? engine.camera.aspect : 1.6)
    engine.layout = layout
    engine.fixedWalls = fixedWalls
    engine.bodyThickness = bodyThickness
    engine.countertop = countertop
    engine.plinthSheet = plinthSheet
    engine.crownSheet = crownSheet
    engine.markers = hardwareMarks
    engine.bodyColor = bodyColor
    engine.facadeColor = facadeColor
    engine.backColor = backColor
    engine.sheetColors = sheetColors
    engine.gaps = gaps
    engine.ties = ties
    engine.backGroove = backGroove
    engine.handleProfile = handleProfile
    engine.frameProfile = frameProfile
    engine.crownProfile = crownProfile
    engine.plinthProfile = plinthProfile
    engine.doorDecor = doorDecor
    engine.wood = wood
    engine.woodImages = woodImages
    engine.sheetOnly = sheetOnly
    engine.camera.position.set(...cam.position)
    engine.controls.target.set(...cam.target)
    engine.controls.update()
    const hidden = fixedWalls ? {} : hiddenWallsOf(cam.position, room)
    rebuild(engine, hidden)
  }, [layout, view, fixedWalls, sheetOnly, bodyThickness, countertop, plinthSheet, crownSheet, hardwareMarks, bodyColor, facadeColor, backColor, sheetColors, gaps, ties, backGroove, handleProfile, frameProfile, crownProfile, plinthProfile, doorDecor, wood, woodImages, woodTick])

  // تغییر کارکرد کلیک چپ
  useEffect(() => {
    engineRef.current.controls.mouseButtons = {
      LEFT: MODES[mode].left,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: MODES[mode].right,
    }
  }, [mode])

  // حالت ارائه: چرخش آرام خودکار
  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    engine.controls.autoRotate = present
    engine.controls.autoRotateSpeed = 0.6
  }, [present])

  // ابعاد روی مدل: مختصات دنیای هر برچسب (طول هر دیوار اتاق + ابعاد یونیت انتخاب‌شده)
  const dimSpecs = useMemo(() => {
    if (!showDims || !layout) return []
    const room = roomSize(layout)
    const H = layout.roomHeight
    const geo = roomGeometry(layout.room)
    const specs = geo.walls.map((wall) => {
      const mid = { x: (wall.from.x + wall.to.x) / 2, y: (wall.from.y + wall.to.y) / 2 }
      const off = Math.max(0, wall.thickness) + 220
      return {
        key: `wall-${wall.id}`,
        text: `${wallDirectionLabel(wall.id) || wall.label} · ${Math.round(wall.length)} mm`,
        pos: [mid.x - wall.inward.x * off, H + 220, room.maxY - mid.y + wall.inward.y * off],
      }
    })
    const target = layout.placements.find((p) => p.id === picked)
    if (target) {
      const box = placementWorldBox(layout, target)
      if (box) {
        const [cw, ch, cd] = box.size
        const [cx, cy, cz] = box.center
        const [wx, wy, wz] = box.widthDir
        const [hx, hy, hz] = box.heightDir
        const [dx, dy, dz] = box.depthDir
        specs.push({ key: 'w', text: `عرض ${Math.round(cw)}`, pos: [cx - wx * (cw / 2 + 260), cy + wy * (cw / 2 + 260), cz - wz * (cw / 2 + 260)] })
        specs.push({ key: 'h', text: `ارتفاع ${Math.round(ch)}`, pos: [cx + hx * (ch / 2 + 260), cy + hy * (ch / 2 + 260), cz + hz * (ch / 2 + 260)] })
        specs.push({ key: 'd', text: `عمق ${Math.round(cd)}`, pos: [cx + dx * 40, cy + dy * 40 + ch / 2 + 160, cz + dz * 40] })
      }
    }
    return specs
  }, [layout, picked, showDims])

  // هر فریم: مختصات سه‌بعدی برچسب‌ها به مختصات صفحه تبدیل می‌شود (بدون رندر مجدد React).
  // اعداد روی صفحه پخش می‌شوند تا در پلان‌های پر از دیوار روی هم نیفتند و یک خط راهنمای نازک
  // هر عدد را به وسط دیوار خودش وصل می‌کند.
  useEffect(() => {
    const engine = engineRef.current
    if (!engine || !dimSpecs.length) return undefined
    const vector = new THREE.Vector3()
    const sizes = {}
    let frame = 0
    const tick = () => {
      const rect = engine.renderer.domElement.getBoundingClientRect()
      // اول اندازه‌ها خوانده می‌شود و بعد نوشته؛ تا هر فریم چیدمان صفحه چند بار باطل نشود
      const items = dimSpecs.map((spec) => {
        const el = dimRefs.current[spec.key]
        if (!el) return null
        if (!sizes[spec.key]) sizes[spec.key] = { w: el.offsetWidth || 40, h: el.offsetHeight || 18 }
        vector.set(spec.pos[0], spec.pos[1], spec.pos[2]).project(engine.camera)
        return {
          key: spec.key,
          el,
          hidden: vector.z >= 1,
          x: (vector.x * 0.5 + 0.5) * rect.width,
          y: (-vector.y * 0.5 + 0.5) * rect.height,
          w: sizes[spec.key].w,
          h: sizes[spec.key].h,
        }
      }).filter(Boolean)
      const shown = items.filter((item) => !item.hidden)
      const placed = new Map(
        spreadLabels(
          shown.map((item) => ({ key: item.key, x: item.x, y: item.y, w: item.w, h: item.h })),
          { width: rect.width, height: rect.height },
        ).map((item) => [item.key, item]),
      )
      items.forEach((item) => {
        const leader = leaderRefs.current[item.key]
        const spot = item.hidden ? null : placed.get(item.key)
        if (!spot) {
          item.el.style.opacity = '0'
          if (leader) leader.style.opacity = '0'
          return
        }
        item.el.style.opacity = '1'
        item.el.style.transform = `translate(-50%, -50%) translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px)`
        item.el.style.zIndex = spot.shift > 12 ? '4' : '3'
        if (leader) {
          leader.setAttribute('x1', String(Math.round(item.x)))
          leader.setAttribute('y1', String(Math.round(item.y)))
          leader.setAttribute('x2', String(Math.round(spot.x)))
          leader.setAttribute('y2', String(Math.round(spot.y)))
          leader.style.opacity = spot.shift > 6 ? '0.7' : '0'
        }
      })
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [dimSpecs])

  // رندر و ذخیره‌ی عکس با کیفیت بالا: سه برابر رزولوشن نمایش، با نور محیطی/سایه‌ی نرم
  // (حتی اگر حالت سریع روشن باشد، عکس خروجی همیشه واقع‌گرا گرفته می‌شود)
  function saveShot() {
    const engine = engineRef.current
    if (!engine) return
    const previous = engine.renderer.getPixelRatio()
    const wasRealistic = engine.realistic !== false
    engine.renderer.setPixelRatio(Math.max(3, previous))
    engine.setRealistic(true) // عکس خروجی همیشه واقع‌گرا و با همان محیط انتخاب‌شده است
    engine.renderer.render(engine.scene, engine.camera)
    let url = ''
    try {
      url = engine.renderer.domElement.toDataURL('image/png')
    } catch {
      url = ''
    }
    engine.renderer.setPixelRatio(previous)
    engine.setRealistic(wasRealistic)
    engine.renderer.render(engine.scene, engine.camera)
    if (!url) {
      setExportInfo('عکس گرفته نشد؛ دوباره تلاش کنید.')
      return
    }
    const link = document.createElement('a')
    link.href = url
    link.download = `${(projectName || 'cabinet').replace(/\s+/g, '-')}-3d.png`
    link.click()
    setExportInfo('عکس سه‌بعدی ذخیره شد.')
  }

  // چرخش ۳۶۰ درجه: ویدیوی کوتاه و آرام (پیش‌فرض ۱۲ ثانیه برای یک دور کامل) از دوربین که دور
  // کابینت می‌چرخد؛ با MediaRecorder از خود بوم سه‌بعدی ضبط می‌شود (اول MP4/H.264، بعد WebM).
  // کیفیت (۱۹۲۰×۱۰۸۰ یا پایین‌تر) بر اساس سرعت رندر همین دستگاه انتخاب می‌شود تا ویدیو روان بماند.
  async function exportSpin() {
    const engine = engineRef.current
    if (!engine || !engine.layout) return
    const canvas = engine.renderer.domElement
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportInfo('این نسخه ضبط ویدیو را پشتیبانی نمی‌کند.')
      return
    }
    const mime = pickSpinVideoMime((type) => MediaRecorder.isTypeSupported(type))
    if (!mime) {
      setExportInfo('ضبط ویدیو در این نسخه پشتیبانی نمی‌شود.')
      return
    }
    setExportInfo('در حال ساخت ویدیوی چرخش ۳۶۰ درجه…')
    // یک لحظه صبر تا پیام روی صفحه بیاید
    await new Promise((resolve) => setTimeout(resolve, 40))
    const room = roomSize(engine.layout)
    const prevPos = engine.camera.position.clone()
    const prevTarget = engine.controls.target.clone()
    const prevAspect = engine.camera.aspect
    const prevRatio = engine.renderer.getPixelRatio()
    const prevFixed = engine.fixedWalls
    const wasRealistic = engine.realistic !== false
    engine.suspend = true
    engine.fixedWalls = false
    engine.setRealistic(true)
    engine.renderer.setPixelRatio(1)
    const offset = prevPos.clone().sub(prevTarget)
    const place = (angle) => {
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      engine.camera.position.set(
        prevTarget.x + offset.x * cos + offset.z * sin,
        prevTarget.y + offset.y,
        prevTarget.z - offset.x * sin + offset.z * cos,
      )
      engine.camera.lookAt(prevTarget)
    }
    // دیوارهای پشت دوربین این زاویه پنهان/آشکار می‌شوند (چند بار در طول یک دور کامل)
    const showWalls = () => {
      const hidden = hiddenWallsOf(engine.camera.position.toArray(), room)
      if (wallsKey(hidden) !== engine.hiddenKey) rebuild(engine, hidden)
    }
    const sizeFor = (q) => {
      engine.renderer.setSize(q.width, q.height, false)
      engine.camera.aspect = q.width / q.height
      engine.camera.updateProjectionMatrix()
    }
    let chunks = []
    try {
      // انتخاب کیفیت: چند فریم آزمایشی در ۱۰۸۰p رندر و زمان‌گیری می‌شود
      place(0)
      showWalls()
      const q0 = spinQualityFor(0)
      sizeFor(q0)
      engine.renderer.render(engine.scene, engine.camera)
      const t0 = performance.now()
      for (let i = 0; i < 4; i++) engine.renderer.render(engine.scene, engine.camera)
      const msPerFrame = (performance.now() - t0) / 4
      const quality = spinQualityFor(msPerFrame)
      sizeFor(quality)
      engine.renderer.render(engine.scene, engine.camera)
      // شروع ضبط از همین بوم؛ نرخ بیت بالا برای کیفیت خوب
      const stream = canvas.captureStream(SPIN_VIDEO.fps)
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: quality.bitrate })
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) chunks.push(event.data)
      }
      const stopped = new Promise((resolve) => {
        recorder.onstop = resolve
      })
      recorder.start()
      await new Promise((resolve) => {
        const start = performance.now()
        const total = SPIN_VIDEO.durationSec * 1000
        const tick = () => {
          const t = Math.min(1, (performance.now() - start) / total)
          place(t * Math.PI * 2)
          showWalls()
          engine.renderer.render(engine.scene, engine.camera)
          if (t < 1) requestAnimationFrame(tick)
          else resolve()
        }
        requestAnimationFrame(tick)
      })
      // کمی صبر تا آخرین فریم‌ها ثبت شوند
      await new Promise((resolve) => setTimeout(resolve, 250))
      recorder.stop()
      await stopped
      stream.getTracks().forEach((track) => track.stop())
    } finally {
      // برگرداندن دوربین، اندازه‌ی رندرر، دیوارها و حلقه‌ی رندر به حالت قبل
      engine.camera.position.copy(prevPos)
      engine.controls.target.copy(prevTarget)
      engine.camera.aspect = prevAspect
      engine.camera.updateProjectionMatrix()
      engine.renderer.setPixelRatio(prevRatio)
      engine.setRealistic(wasRealistic)
      engine.resize()
      engine.fixedWalls = prevFixed
      engine.controls.update()
      rebuild(engine, prevFixed ? {} : hiddenWallsOf(prevPos.toArray(), room))
      engine.suspend = false
      engine.renderer.render(engine.scene, engine.camera)
    }
    if (!chunks.length) {
      setExportInfo('ویدیو ساخته نشد؛ دوباره تلاش کنید.')
      return
    }
    const blob = new Blob(chunks, { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${(projectName || 'cabinet').replace(/\s+/g, '-')}-360.${spinVideoExt(mime)}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    const mb = Math.round((blob.size / 1024 / 1024) * 10) / 10
    setExportInfo(`ویدیوی چرخش ۳۶۰ درجه ساخته شد (${SPIN_VIDEO.durationSec} ثانیه، ${mb} مگابایت).`)
  }

  // یونیت انتخاب‌شده (کلیک روی مدل) با رنگ آبی مشخص می‌شود
  useEffect(() => {
    const engine = engineRef.current
    engine.picked = picked
    highlightPlacement(engine.scene.getObjectByName('content'), picked)
  }, [picked])

  // کمرنگ‌کردن همه‌ی درب‌ها برای دیدن دقیق یونیت‌ها
  useEffect(() => {
    const engine = engineRef.current
    engine.doorsFaded = doorsFaded
    fadeDoors(engine.scene.getObjectByName('content'), doorsFaded)
  }, [doorsFaded])

  const pickedPlacement = picked ? layout.placements.find((p) => p.id === picked) : null

  // ویرایش قطعه از جدول «ریز قطعات یونیت»: روی قطعه‌های پروژه ذخیره می‌شود و
  // لیست برش، پیش‌فاکتور و بخش «پروژه و قطعات» هم همان را می‌بینند.
  function updatePart(id, patch) {
    onPartsChange(
      parts.map((p) => {
        if (p.id !== id) return p
        const next = { ...p, ...patch }
        // با تغییر ابعاد، شکل کمانی قطعه‌ی کنج گرد هم بازسازی می‌شود
        if (next.arc && ('length' in patch || 'width' in patch)) {
          next.arc = arcDescriptor(next.arc, next.length, next.width)
        }
        return next
      }),
    )
  }

  function removePart(id) {
    if (!window.confirm('این قطعه از لیست قطعه‌های پروژه حذف شود؟')) return
    onPartsChange(parts.filter((p) => p.id !== id))
  }

  const skpInputRef = useRef(null)
  const customUnits = customGeometryUnits(layout)

  // صحنه‌ی کامل مدل برای خروجی‌ها (دیوارهای پنهان‌شده‌ی دوربین هم می‌آیند)
  function buildFullScene() {
    const engine = engineRef.current
    if (!engine || !engine.layout) return null
    return buildScene(
      engine.layout,
      {},
      engine.bodyThickness,
      engine.countertop,
      engine.plinthSheet,
      engine.crownSheet,
      engine.markers,
      {
        body: engine.bodyColor,
        facade: engine.facadeColor,
        back: engine.backColor,
        sheetColors: engine.sheetColors,
      },
      engine.gaps,
      engine.ties,
      { backGroove: engine.backGroove, handleProfile: engine.handleProfile, frameProfile: engine.frameProfile, crownProfile: engine.crownProfile, plinthProfile: engine.plinthProfile, doorDecor: engine.doorDecor, wood: { slots: engine.wood, images: engine.woodImages } },
    )
  }
  function disposeScene(content) {
    content.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) obj.material.dispose()
    })
  }

  // خروجی DAE برای اسکچ‌آپ: کل مدل ساخته می‌شود و فایل با واحد متر و محور Z بالا ذخیره می‌شود.
  function exportDae() {
    const engine = engineRef.current
    if (!engine || !engine.layout) return
    const content = buildFullScene()
    if (!content) return
    const names = Object.fromEntries(engine.layout.placements.map((pl) => [pl.id, pl.name]))
    const size = downloadDae(content, projectName ? `${projectName}-3d` : 'cabinet-3d', {
      title: projectName || 'cabinet',
      names,
    })
    // هندسه و جنس‌های موقتی همین خروجی آزاد می‌شوند
    disposeScene(content)
    setExportInfo(`فایل DAE ساخته شد (${Math.max(1, Math.round(size / 1024))} کیلوبایت).`)
  }

  // خروجی JSON برای اسکریپت اسکچ‌آپ: هر یونیت با گروه/قطعه‌ها و مختصات محلی
  function exportSketchupJson() {
    const engine = engineRef.current
    if (!engine || !engine.layout) return
    const content = buildFullScene()
    if (!content) return
    const names = Object.fromEntries(engine.layout.placements.map((pl) => [pl.id, pl.name]))
    const model = buildSketchupModel(engine.layout, content, { title: projectName || 'cabinet', names })
    disposeScene(content)
    const size = downloadTextFile(projectName ? `${projectName}-sketchup.json` : 'cabinet-sketchup.json', sketchupModelJson(model))
    setExportInfo(
      `فایل JSON اسکچ‌آپ ساخته شد (${model.units.length} یونیت، ${Math.max(1, Math.round(size / 1024))} کیلوبایت).`,
    )
  }

  // دانلود اسکریپت Ruby اسکچ‌آپ (ورود مدل و خروجی تغییرات)
  function downloadSketchupScript() {
    const size = downloadTextFile('chideman_sketchup.rb', sketchupScript, 'text/plain')
    setExportInfo(`اسکریپت اسکچ‌آپ دانلود شد (${Math.max(1, Math.round(size / 1024))} کیلوبایت).`)
  }

  // بارگذاری فایل تغییرات اسکچ‌آپ: هندسه‌ی دستی روی همان یونیت‌ها می‌نشیند
  function importSketchupEdits(event) {
    const file = event.target.files && event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (!layout) return
    file
      .text()
      .then((text) => {
        const edits = parseSketchupEdits(text)
        // هندسه‌ی فعلی چیدمان (همان چیزی که به اسکچ‌آپ داده شده) برای تشخیص یونیت‌های تغییرکرده
        const content = buildFullScene()
        if (!content) return
        const names = Object.fromEntries(layout.placements.map((pl) => [pl.id, pl.name]))
        const baseline = buildSketchupModel(layout, content, { title: projectName || 'cabinet', names })
        disposeScene(content)
        const result = applySketchupEdits(layout, edits, { baseline })
        const parts = []
        if (result.applied.length) parts.push(`${result.applied.length} یونیت تغییرکرده اعمال شد`)
        if (result.unchanged.length) parts.push(`${result.unchanged.length} یونیت بدون تغییر ماند`)
        if (result.skipped.length) parts.push(`${result.skipped.length} یونیت ناشناخته نادیده گرفته شد`)
        if (!result.applied.length) {
          setExportInfo(parts.length ? `هیچ یونیتی تغییر نکرده بود؛ ${parts.join(' · ')}.` : 'یونیتی برای اعمال پیدا نشد.')
          return
        }
        onLayoutChange(result.layout)
        setExportInfo(`${parts.join(' · ')}.`)
      })
      .catch((err) => {
        setExportInfo(`خطا در بارگذاری فایل اسکچ‌آپ: ${err.message || err}`)
      })
  }

  function clearSketchupGeometry(placementId) {
    if (!layout) return
    onLayoutChange(removeCustomGeometry(layout, placementId))
    setExportInfo('هندسه‌ی اسکچ‌آپ این یونیت حذف شد و به حالت پارامتریک برگشت.')
  }

  return (
    <section>
      <h2>نمای سه‌بعدی</h2>
      <p className="hint">
        نما را از دکمه‌های زیر عوض کنید؛ رفتار کلیک چپ (حرکت/چرخش) را از نوار گوشه‌ی بالا-چپ خود نقشه. کلیک راست
        برعکس کلیک چپ عمل می‌کند و چرخ ماوس زوم است. روی هر ماژول کلیک کنید تا گزینه‌ی ویرایش آن نمایش داده شود.
      </p>

      <div className="actions tabs">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" className={v.id === view ? 'primary' : ''} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </div>

      <div className="actions tabs">
        <button type="button" className={doorsFaded ? 'primary' : ''} onClick={() => setDoorsFaded((v) => !v)}>
          {doorsFaded ? 'نماها کمرنگ هستند (برای برگشت کلیک کنید)' : 'کمرنگ کردن درب‌ها و کشوها'}
        </button>
        <button type="button" className={showDims ? 'primary' : ''} onClick={() => setShowDims((v) => !v)}>
          <Icon name="measure" size={15} />
          ابعاد روی مدل
        </button>
        <button type="button" className={fixedWalls ? 'primary' : ''} onClick={() => setFixedWalls((v) => !v)}>
          {fixedWalls ? 'دیوارها ثابت هستند' : 'دیوارها خودکار پنهان شوند'}
        </button>
        <button
          type="button"
          className={sheetOnly ? 'primary' : ''}
          onClick={() => {
            setSheetOnly((v) => {
              const next = !v
              // با روشن‌شدن، نمای «بالا» انتخاب می‌شود تا سطح صفحه و برش‌ها از روبرو دیده شوند
              if (next) setView('top')
              return next
            })
          }}
        >
          {sheetOnly ? 'نمایش کامل مدل' : 'فقط صفحه‌کابینتی (نمایش خام)'}
        </button>
        <button type="button" className={realistic ? 'primary' : ''} onClick={() => setRealistic((v) => !v)}>
          {realistic ? 'رندر واقع‌گرا روشن است' : 'رندر واقع‌گرا (نور محیطی و بافت چوب)'}
        </button>
        <label className="view3d-env">
          محیط رندر
          <select value={envPreset} onChange={(e) => setEnvPreset(e.target.value)}>
            {ENV_PRESETS.map((e) => (
              <option key={e.id} value={e.id}>{e.label}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={saveShot}>
          <Icon name="camera" size={15} />
          رندر و ذخیره‌ی عکس (PNG با کیفیت)
        </button>
        <button type="button" onClick={exportSpin}>
          <Icon name="refresh" size={15} />
          چرخش ۳۶۰° (ویدیو برای واتس‌اپ)
        </button>
        <button type="button" className={present ? 'primary' : ''} onClick={() => setPresent((v) => !v)}>
          <Icon name="expand" size={15} />
          {present ? 'خروج از حالت ارائه' : 'حالت ارائه'}
        </button>
        <button type="button" onClick={exportDae}>
          دانلود خروجی DAE (اسکچ‌آپ)
        </button>
        <button type="button" onClick={exportSketchupJson}>
          خروجی JSON برای اسکچ‌آپ
        </button>
        <button type="button" onClick={downloadSketchupScript}>
          دانلود اسکریپت اسکچ‌آپ (.rb)
        </button>
        <button type="button" onClick={() => skpInputRef.current && skpInputRef.current.click()}>
          بارگذاری تغییرات اسکچ‌آپ (JSON)
        </button>
        <input
          ref={skpInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: 'none' }}
          onChange={importSketchupEdits}
        />
      </div>
      <div className="actions tabs saved-views no-print">
        {onSavedViewsChange && (
          <button type="button" onClick={saveCurrentView}>
            <Icon name="camera" size={15} />
            ذخیره‌ی این نما
          </button>
        )}
        {(savedViews || []).map((v) => (
          <span className="saved-view" key={v.id}>
            <button type="button" onClick={() => goToSavedView(v)} title="رفتن به این نما">
              {v.name}
            </button>
            {onSavedViewsChange && (
              <button type="button" className="saved-view-x" onClick={() => removeSavedView(v.id)} title="حذف این نما">
                ×
              </button>
            )}
          </span>
        ))}
        {(savedViews || []).length === 0 && onSavedViewsChange && (
          <span className="hint">نما را بچرخانید و «ذخیره‌ی این نما» را بزنید تا بعداً با یک کلیک همان زاویه برگردد.</span>
        )}
      </div>
      {customUnits.length > 0 && (
        <div className="card">
          <p className="hint">
            یونیت‌هایی که هندسه‌ی آن‌ها از اسکچ‌آپ برگشته (به‌جای قطعات پارامتریک، همان هندسه‌ی دستی نمایش داده
            می‌شود؛ لیست برش و ابعاد همان حالت پارامتریک می‌ماند):
          </p>
          <ul>
            {customUnits.map((u) => (
              <li key={u.id}>
                <strong>{u.name}</strong>
                <span className="hint"> · {num(u.triangles)} مثلث</span>{' '}
                <button type="button" className="danger" onClick={() => clearSketchupGeometry(u.id)}>
                  حذف هندسه‌ی اسکچ‌آپ
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="check">
        <input type="checkbox" checked={showHardware} onChange={(e) => onToggleHardware(e.target.checked)} />
        نمایش یراق‌آلات روی مدل سه‌بعدی (کره‌های رنگی لولا، دستگیره، ریل و پایه)
      </label>
      <p className="hint">
        در حالت «دیوارها ثابت هستند» همه‌ی دیوارها هنگام چرخش دیده می‌شوند؛ در حالت خودکار دیوار پشت دوربین برای دیدن داخل اتاق پنهان می‌شود.
        خروجی DAE کل مدل را با واحد متر و رنگ قطعات ذخیره می‌کند؛ در اسکچ‌آپ از File → Import → Collada (.dae) باز کنید.
        برای گروه‌بندی مطمئن یونیت‌ها و برگرداندن تغییرات، مسیر JSON + اسکریپت اسکچ‌آپ را استفاده کنید:
        <br />
        ۱) «خروجی JSON برای اسکچ‌آپ» را بگیرید. ۲) «دانلود اسکریپت اسکچ‌آپ (.rb)» را بگیرید.
        <br />
        ۳) در اسکچ‌آپ (دسکتاپ): Extensions → Developer → Ruby Console و بعد
        <code>load 'مسیر/chideman_sketchup.rb'</code>؛ از منوی Extensions → «چیدمان» → «ورود مدل چیدمان» فایل JSON را
        باز کنید. هر یونیت یک گروه با نام خودش می‌شود (کابینت زمینی ۱، کابینت هوایی ۱، باکس یخچال و...) و داخلش
        قطعات (کف، سقف، بغل، درب، ...) گروه‌های جدا دارند.
        <br />
        ۴) هر تغییری خواستید بدهید (مثلاً بالای یونیت را قوس دهید) و بعد از همان منو «خروجی تغییرات (JSON)» را
        بگیرید؛ ۵) این‌جا دکمه‌ی «بارگذاری تغییرات اسکچ‌آپ (JSON)» را بزنید تا همان شکل دقیق روی همان یونیت در
        چیدمان، نمای سه‌بعدی، نقشه‌ی دوبعدی و نقشه‌ی انفجاری اعمال شود. فقط یونیت‌هایی که واقعاً تغییر کرده‌اند
        به هندسه‌ی دستی تبدیل می‌شوند؛ بقیه پارامتریک می‌مانند.
        {exportInfo ? ` ${exportInfo}` : ''}
      </p>

      <div className={`card view3d${present ? ' is-present' : ''}`} ref={containerRef}>
        {showDims && dimSpecs.length > 0 && (
          <div className="view3d-dims" aria-hidden="true">
            <svg className="dim-leaders">
              {dimSpecs.map((spec) => (
                <line
                  key={`leader-${spec.key}`}
                  ref={(el) => {
                    leaderRefs.current[spec.key] = el
                  }}
                />
              ))}
            </svg>
            {dimSpecs.map((spec) => (
              <span
                key={spec.key}
                className={`dim-tag${spec.key.length === 1 ? ' is-unit' : ''}`}
                ref={(el) => {
                  dimRefs.current[spec.key] = el
                }}
              >
                {spec.text}
              </span>
            ))}
          </div>
        )}
        {present && (
          <button type="button" className="present-exit no-print" onClick={() => setPresent(false)}>
            <Icon name="expand" size={15} />
            خروج از ارائه
          </button>
        )}
        {/* نوار روی نقشه: سمت چپ رفتار کلیک چپ، سمت راست کارت انتخاب یونیت.
            اگر جا کم بیاید (پنجره‌ی باریک یا فضای محیط کار حرفه‌ای) کارت به خط بعد می‌رود. */}
        <div className="view3d-overlay no-print">
          <div className="view3d-tools">
            <div className="view3d-tools-row" role="group" aria-label="رفتار کلیک چپ">
              <span className="view3d-tools-label">کلیک چپ:</span>
              {Object.entries(MODES).map(([id, m]) => (
                <button
                  key={id}
                  type="button"
                  className={id === mode ? 'active' : ''}
                  onClick={() => setMode(id)}
                  title={`کلیک چپ: ${m.label}`}
                  aria-pressed={id === mode}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        {pickedPlacement && (
          <div className="pick-card">
            <span>
              {pickedPlacement.name} ({num(pickedPlacement.width)}×{num(pickedPlacement.height)}×{num(pickedPlacement.depth)})
            </span>
            <button type="button" className="primary" onClick={() => onEditPlacement(pickedPlacement.id)}>
              ویرایش در طراحی
            </button>
            <button type="button" className={partsId === pickedPlacement.id ? 'primary' : ''} onClick={() => setPartsId(partsId === pickedPlacement.id ? null : pickedPlacement.id)}>
              نمایش ریز قطعات یونیت
            </button>
            <button type="button" className={explodeId === pickedPlacement.id ? 'primary' : ''} onClick={() => setExplodeId(explodeId === pickedPlacement.id ? null : pickedPlacement.id)}>
              نقشه انفجاری
            </button>
            <button type="button" onClick={() => { setPicked(null); setPartsId(null); setExplodeId(null) }}>بستن</button>
            <span className="pick-hint">یونیت انتخاب‌شده در مدل آبی است</span>
          </div>
        )}
        </div>
      </div>
      {pickedPlacement && explodeId === pickedPlacement.id && (
        <ErrorBoundary key={`explode-${pickedPlacement.id}`} title={`نقشه انفجاری «${pickedPlacement.name}» نمایش داده نشد`}>
          <ExplodedView
            layout={layout}
            placement={pickedPlacement}
            bodyThickness={bodyThickness}
            gaps={gaps}
            ties={ties}
            backGroove={backGroove}
            handleProfile={handleProfile}
            frameProfile={frameProfile}
            doorDecor={doorDecor}
            bodyColor={bodyColor}
            facadeColor={facadeColor}
            backColor={backColor}
            sheetColors={sheetColors}
          />
        </ErrorBoundary>
      )}
      {pickedPlacement && partsId === pickedPlacement.id && (
        <ErrorBoundary key={pickedPlacement.id} title={`ریز قطعات «${pickedPlacement.name}» نمایش داده نشد`}>
          <UnitParts
            placement={pickedPlacement}
            parts={parts}
            onPartUpdate={updatePart}
            onPartRemove={removePart}
          />
        </ErrorBoundary>
      )}
      <HardwareLegend markers={hardwareMarks} />
    </section>
  )
}
