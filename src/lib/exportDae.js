import * as THREE from 'three'

// خروجی DAE (COLLADA 1.4.1) از صحنه‌ی سه‌بعدی برای باز شدن در اسکچ‌آپ.
// صحنه بر حسب میلی‌متر ساخته شده؛ فایل با واحد متر و محور Z بالا نوشته می‌شود (قرارداد اسکچ‌آپ).
const MM_TO_M = 0.001

const num = (v) => {
  const n = Number.isFinite(v) ? v : 0
  const rounded = Math.round(n * 1e6) / 1e6
  return String(rounded === 0 ? 0 : rounded)
}

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// شماره‌ی فارسی برای نام قطعه‌ها در Outliner اسکچ‌آپ («طبقه ۲»)
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const faNum = (n) => String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)])

// سه‌بعدی (Y بالا) → COLLADA (Z بالا). یک چرخش است، پس جهت مثلث‌ها و نرمال‌ها درست می‌ماند.
const vec = (x, y, z) => `${num(x * MM_TO_M)} ${num(-z * MM_TO_M)} ${num(y * MM_TO_M)}`

// ساخت رشته‌ی XML فایل DAE از یک گروه سه‌بعدی.
// names: نگاشت شناسه‌ی ماژول به نام آن، برای نام‌گذاری نودها در اسکچ‌آپ.
export function sceneToDae(root, { title = 'model', names = {} } = {}) {
  root.updateMatrixWorld(true)

  const materials = new Map() // uuid → { symbol, name, color }
  // شناسه‌ی ماژول → { name, pieces: Map(کلید قطعه → { name, parts: Map(matKey → {positions, normals}) }) }
  // هر قطعه (درب، بغل، طبقه، پشت، نمای کشو…) در اسکچ‌آپ یک نود/گروه جدا می‌شود تا کلیک روی آن همان قطعه را انتخاب کند.
  const modules = new Map()
  const p = new THREE.Vector3()
  const n = new THREE.Vector3()
  const normalMatrix = new THREE.Matrix3()

  root.traverse((obj) => {
    if (!obj.isMesh || obj.visible === false || !obj.geometry) return
    let hiddenParent = false
    obj.traverseAncestors((a) => {
      if (a.visible === false) hiddenParent = true
    })
    if (hiddenParent) return
    // دیوارهای نیمه‌شفاف و کف/نشانگرها (بدون نام و ماژول) وارد فایل نمی‌شوند
    if (obj.material && obj.material.transparent) return
    if (obj.userData.placementId === undefined && obj.userData.name === undefined) return

    const geometry = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry
    const position = geometry.getAttribute('position')
    if (!position || position.count === 0) return
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals()
    const normal = geometry.getAttribute('normal')

    // جنس‌های هم‌رنگ یکی می‌شوند تا لیست متریال اسکچ‌آپ کوتاه بماند
    const material = obj.material || null
    const color = (material && material.color) || new THREE.Color(0xcccccc)
    const materialKey = `${color.getHexString()}|${material && material.opacity !== undefined ? material.opacity : 1}`
    if (!materials.has(materialKey)) {
      materials.set(materialKey, {
        symbol: `mat-${materials.size}`,
        name: material && material.name ? material.name : `material-${materials.size}`,
        color: [color.r, color.g, color.b],
      })
    }

    const moduleKey = obj.userData.placementId || 'other'
    if (!modules.has(moduleKey)) {
      modules.set(moduleKey, { name: names[moduleKey] || (obj.userData.placementId ? obj.userData.placementId : 'صفحه، پاخور و تاج'), pieces: new Map() })
    }
    const module = modules.get(moduleKey)
    // تکه‌های یک قطعه (برش‌های کمان یا کنج گرد) کلید یکسان دارند و یک گروه می‌شوند؛
    // بقیه‌ی مش‌ها هرکدام قطعه‌ی جدا هستند.
    const pieceKey = obj.userData.pieceKey || `mesh-${obj.uuid}`
    if (!module.pieces.has(pieceKey)) module.pieces.set(pieceKey, { name: obj.userData.name || null, parts: new Map() })
    const piece = module.pieces.get(pieceKey)
    if (!piece.parts.has(materialKey)) piece.parts.set(materialKey, { positions: [], normals: [] })
    const part = piece.parts.get(materialKey)

    normalMatrix.getNormalMatrix(obj.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(obj.matrixWorld)
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize()
      part.positions.push(vec(p.x, p.y, p.z))
      part.normals.push(`${num(n.x)} ${num(-n.z)} ${num(n.y)}`)
    }

    // فقط هندسه‌ی موقتیِ ساخته‌شده در همین تابع آزاد می‌شود
    if (geometry !== obj.geometry) geometry.dispose()
  })

  const materialList = [...materials.values()]
  const effects = materialList
    .map(
      (m, i) =>
        `<effect id="fx-${i}"><profile_COMMON><technique sid="common"><lambert><diffuse><color sid="diffuse">` +
        `${num(m.color[0])} ${num(m.color[1])} ${num(m.color[2])} 1</color></diffuse></lambert></technique></profile_COMMON></effect>`,
    )
    .join('')
  const materialNodes = materialList
    .map((m, i) => `<material id="${m.symbol}" name="${esc(m.name)}"><instance_effect url="#fx-${i}"/></material>`)
    .join('')

  const geometries = []
  const libraryNodes = []
  const nodes = []

  // اسکچ‌آپ نودی را که مستقیم <instance_geometry> دارد با بقیه ادغام می‌کند و کل مدل یک گروه می‌شود؛
  // تنها راه ساختن گروه/کامپوننت جدا این است که هندسه در <library_nodes> تعریف شود و صحنه با
  // <instance_node> به آن ارجاع بدهد. پس برای هر قطعه یک نود کتابخانه + یک نود نمونه ساخته می‌شود:
  // کلیک روی هر وجه درب/طبقه/بغل همان قطعه را کامل انتخاب می‌کند.
  let gi = 0
  const moduleList = [...modules.values()]
  // نام تکراری ماژول‌ها هم شماره می‌خورد تا در Outliner از هم جدا باشند
  const modTotal = new Map()
  moduleList.forEach((module) => modTotal.set(module.name, (modTotal.get(module.name) || 0) + 1))
  const modSeen = new Map()
  moduleList.forEach((module, mi) => {
    let moduleName = module.name
    if (modTotal.get(module.name) > 1) {
      const k = (modSeen.get(module.name) || 0) + 1
      modSeen.set(module.name, k)
      moduleName = `${module.name} ${faNum(k)}`
    }
    const pieces = [...module.pieces.values()]
      .map((piece) => ({ name: piece.name, entries: [...piece.parts.entries()].filter(([, part]) => part.positions.length > 0) }))
      .filter((piece) => piece.entries.length > 0)
    if (pieces.length === 0) return

    // نام تکراری‌ها شماره می‌خورد: «طبقه ۱»، «طبقه ۲» … تا در Outliner پیدا کردنشان ساده باشد
    const total = new Map()
    pieces.forEach((piece) => total.set(piece.name, (total.get(piece.name) || 0) + 1))
    const seen = new Map()

    const childNodes = pieces.map((piece) => {
      const label = piece.name || 'قطعه'
      let nodeName = label
      if (total.get(piece.name) > 1) {
        const k = (seen.get(label) || 0) + 1
        seen.set(label, k)
        nodeName = `${label} ${faNum(k)}`
      }
      const id = gi++
      const positions = []
      const normals = []
      const triangleSets = []
      let base = 0
      piece.entries.forEach(([materialKey, part]) => {
        const count = part.positions.length
        positions.push(...part.positions)
        normals.push(...part.normals)
        const indices = []
        for (let i = 0; i < count; i++) indices.push(`${base + i} ${base + i}`)
        triangleSets.push(
          `<triangles material="${materials.get(materialKey).symbol}" count="${count / 3}">` +
            `<input semantic="VERTEX" source="#geo-${id}-verts" offset="0"/>` +
            `<input semantic="NORMAL" source="#geo-${id}-nrm" offset="1"/>` +
            `<p>${indices.join(' ')}</p></triangles>`,
        )
        base += count
      })

      geometries.push(
        `<geometry id="geo-${id}" name="${esc(nodeName)}"><mesh>` +
          `<source id="geo-${id}-pos"><float_array id="geo-${id}-pos-array" count="${positions.length * 3}">` +
          `${positions.join(' ')}</float_array><technique_common><accessor source="#geo-${id}-pos-array" ` +
          `count="${positions.length}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/>` +
          `<param name="Z" type="float"/></accessor></technique_common></source>` +
          `<source id="geo-${id}-nrm"><float_array id="geo-${id}-nrm-array" count="${normals.length * 3}">` +
          `${normals.join(' ')}</float_array><technique_common><accessor source="#geo-${id}-nrm-array" ` +
          `count="${normals.length}" stride="3"><param name="X" type="float"/><param name="Y" type="float"/>` +
          `<param name="Z" type="float"/></accessor></technique_common></source>` +
          `<vertices id="geo-${id}-verts"><input semantic="POSITION" source="#geo-${id}-pos"/></vertices>` +
          triangleSets.join('') +
          `</mesh></geometry>`,
      )

      const binds = piece.entries
        .map(([materialKey]) => {
          const symbol = materials.get(materialKey).symbol
          return `<instance_material symbol="${symbol}" target="#${symbol}"/>`
        })
        .join('')
      // هندسه در نود کتابخانه تعریف می‌شود؛ نمونه‌اش در صحنه قرار می‌گیرد
      libraryNodes.push(
        `<node id="lib-${id}" name="${esc(nodeName)}" type="NODE">` +
          `<instance_geometry url="#geo-${id}"><bind_material><technique_common>${binds}` +
          `</technique_common></bind_material></instance_geometry></node>`,
      )
      return (
        `<node id="inst-${id}" name="${esc(nodeName)}" type="NODE">` +
          `<instance_node url="#lib-${id}"/></node>`
      )
    })

    nodes.push(
      `<node id="module-${mi}" name="${esc(moduleName)}" type="NODE">${childNodes.join('')}</node>`,
    )
    // یونیت هم مثل قطعه‌ها در کتابخانه تعریف و در صحنه نمونه می‌شود؛ این‌طور در اسکچ‌آپ
    // یک گروه بیرونی به نام یونیت داریم که با دوبار کلیک واردش می‌شویم و قطعاتش را جدا می‌بینیم.
    const unitLibId = `unitlib-${mi}`
    libraryNodes.push(
      `<node id="${unitLibId}" name="${esc(moduleName)}" type="NODE">${childNodes.join('')}</node>`,
    )
    nodes[nodes.length - 1] =
      `<node id="module-${mi}" name="${esc(moduleName)}" type="NODE">` +
      `<instance_node url="#${unitLibId}"/></node>`
  })

  const now = new Date().toISOString()
  return (
    `<?xml version="1.0" encoding="utf-8"?>\n` +
    `<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">` +
    `<asset><contributor><authoring_tool>Architect Cabinet App</authoring_tool></contributor>` +
    `<created>${now}</created><modified>${now}</modified><unit name="meter" meter="1"/><up_axis>Z_UP</up_axis></asset>` +
    `<library_effects>${effects}</library_effects>` +
    `<library_materials>${materialNodes}</library_materials>` +
    `<library_geometries>${geometries.join('')}</library_geometries>` +
    `<library_nodes>${libraryNodes.join('')}</library_nodes>` +
    `<library_visual_scenes><visual_scene id="scene" name="${esc(title)}">${nodes.join('')}</visual_scene>` +
    `</library_visual_scenes>` +
    `<scene><instance_visual_scene url="#scene"/></scene>` +
    `</COLLADA>`
  )
}

// دانلود فایل DAE در مرورگر. خروجی: اندازه‌ی فایل بر حسب بایت.
export function downloadDae(root, filename, options) {
  const xml = sceneToDae(root, options)
  const safeName = /\.dae$/i.test(filename) ? filename : `${filename}.dae`
  const blob = new Blob([xml], { type: 'model/vnd.collada+xml' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return blob.size
}
