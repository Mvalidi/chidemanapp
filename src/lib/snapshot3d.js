// عکس‌های سه‌بعدی برای «سند تأیید طرح»: صحنه یک بار ساخته و از دو نما رندر می‌شود
// و به شکل dataURL برمی‌گردد تا مستقیم در HTML/PDF بیاید (بدون دخالت کاربر).
import * as THREE from 'three'
import { roomSize, cameraFor, buildScene, hiddenWallsOf } from './scene3d.js'
import { roomGeometry } from './room.js'

const BG_COLOR = 0xf1f5f9

export function renderLayoutViews({
  layout,
  bodyThickness = 18,
  countertop,
  plinthSheet,
  crownSheet,
  colors = {},
  gaps,
  ties,
  backGroove,
  handleProfile,
  frameProfile,
  crownProfile,
  plinthProfile,
  doorDecor = null,
  views = ['iso', 'front'],
  width = 1400,
  height = 900,
  // حاشیه‌ی کادر و «دورتر شدن» نمای روبه‌رو (۱ = خودکار، بیشتر = دورتر)
  pad = 1.25,
  frontPad = null,
  // دیواری که نمای روبه‌رو از آن گرفته می‌شود؛ پیش‌فرض دیواری با بیشترین ماژول
  focusWall = null,
} = {}) {
  if (!layout || typeof document === 'undefined') return {}
  let renderer = null
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  } catch {
    return {}
  }
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.shadowMap.enabled = true
  renderer.setClearColor(BG_COLOR, 1)

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.1))
  const sun = new THREE.DirectionalLight(0xffffff, 1.2)
  sun.position.set(3000, 5000, 4000)
  sun.castShadow = true
  scene.add(sun)

  const room = roomSize(layout)
  const camera = new THREE.PerspectiveCamera(45, width / height, 10, 100000)
  const out = {}

  // پیش‌آمدگی ماژول‌های هر دیوار از دیوار (به‌همراه صفحه‌ی کابینتی): دوربین باید این فاصله را
  // هم حساب کند، وگرنه کابینت‌هایی که به دوربین نزدیک‌ترند از لبه‌ی کادر بیرون می‌زنند.
  const wallInset = (wall) => {
    let max = 0
    ;(layout.placements || []).forEach((p) => {
      if (p.wall !== wall) return
      max = Math.max(max, Number(p.depth) || 0)
      if (p.moduleId === 'base-cabinet' && countertop) max = Math.max(max, Number(countertop.depth) || 0)
    })
    return max
  }

  // دیوار نمای روبه‌رو: صریح یا دیواری با بیشترین ماژول (برای اتاق با هر زاویه‌ای)
  const geo = roomGeometry(layout.room)
  const picked =
    (focusWall && geo.byId[focusWall]) ||
    geo.walls.reduce((best, w) => {
      const count = (layout.placements || []).filter((p) => p.wall === w.id).length
      if (!best) return { wall: w, score: count }
      return count > best.score ? { wall: w, score: count } : best
    }, null)?.wall ||
    null

  views.forEach((view) => {
    const wallView = view === 'front' || view === 'wall'
    const frame = wallView ? picked : null
    const shot = wallView && frame
      ? cameraFor('wall', room, width / height, {
          pad: Number(frontPad) > 0 ? Number(frontPad) : pad,
          inset: wallInset(frame.id),
          frame,
          height: layout.roomHeight,
          maxY: room.maxY,
        })
      : cameraFor(view, room, width / height, {
          pad,
          inset: ['front', 'back', 'left', 'right'].includes(view) ? wallInset(view) : 0,
        })
    camera.position.set(shot.position[0], shot.position[1], shot.position[2])
    camera.lookAt(shot.target[0], shot.target[1], shot.target[2])
    // در نمای دیوار فقط همان دیوار و ماژول‌هایش می‌مانند تا دیوارهای کنار با پرسپکتیو
    // لبه‌ی کادر را نبرند؛ پلان کامل اتاق در نمای ایزومتریک است.
    let hidden = hiddenWallsOf(shot.position, room)
    let shown = layout
    if (frame) {
      hidden = {}
      geo.walls.forEach((w) => {
        hidden[w.id] = w.id !== frame.id
      })
      shown = { ...layout, placements: (layout.placements || []).filter((p) => p.wall === frame.id) }
    }
    const content = buildScene(
      shown,
      hidden,
      bodyThickness,
      countertop,
      plinthSheet,
      crownSheet,
      [],
      colors,
      gaps,
      ties,
      { backGroove, handleProfile, frameProfile, crownProfile, plinthProfile, doorDecor },
    )
    scene.add(content)
    renderer.render(scene, camera)
    try {
      out[view] = renderer.domElement.toDataURL('image/png')
    } catch {
      out[view] = ''
    }
    scene.remove(content)
    content.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
      if (obj.material) obj.material.dispose()
    })
  })

  renderer.dispose()
  return out
}
