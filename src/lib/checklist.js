// چک‌لیست طراحی: هشدارهایی که یک طراح باتجربه پیش از تحویل نقشه نگاه می‌کند.
// خطا = چیزی که باید درست شود (مثل بیرون‌زدگی از دیوار)؛ هشدار = چیزی که ممکن است اشتباه باشد.
// این تابع فقط می‌خواند و هیچ‌چیز را تغییر نمی‌دهد.
import { wallsOf, wallLabel as labelOfWall, crossWallClashes, roomGeometry, leftEdge, actualBottom, validatePlacement, isBuiltModule, boxPanels, wallBlockedSpans, adjacentSpans, TOWER_BOX_IDS, towerCompartments, EXTRA_PANEL_IDS, isCoffeeBar } from './layout.js'
import { boxInsertDef, boxInsertTopDef } from './modules.js'
import { cabinetPieces, isCabinetModule, coffeeNicheSpace } from './cabinet.js'

const mm = (v) => Math.round(Number(v) || 0)

// فاصله‌ی توصیه‌شده‌ی پایین هود تا روی گاز، و فضای آزاد جلوی کشو (mm)
const HOOD_CLEARANCE_MIN = 650
const DRAWER_PULL = 450

export function designChecklist(layout, { bodyThickness = 18, countertop = null, gaps, ties = null } = {}) {
  const out = []
  const placements = Array.isArray(layout && layout.placements) ? layout.placements : []
  const wallLabel = (id) => labelOfWall(layout, id)

  if (placements.length === 0) {
    out.push({ level: 'info', key: 'empty', text: 'هنوز ماژولی چیده نشده است.' })
    return out
  }

  placements.forEach((p) => {
    // بیرون‌زدگی از طول/عمق دیوار مجاز است، اما باید به‌صورت هشدار دیده شود.
    const frame = roomGeometry(layout.room).byId[p.wall]
    const left = frame ? leftEdge(p, frame.length) : 0
    const horizontal = Math.max(0, -left, left + Number(p.width || 0) - (frame ? frame.length : 0))
    if (horizontal > 0) {
      out.push({
        level: 'warn',
        key: `wall-overflow-${p.id}`,
        moduleId: p.id,
        text: `${p.name} (دیوار ${wallLabel(p.wall)}): ${mm(horizontal)} mm از طول دیوار بیرون زده است.`,
      })
    }
    const depth = Math.max(0, Number(p.setback) || 0) + Math.max(0, Number(p.depth) || 0)
    if (frame && depth > frame.maxDepth + 1) {
      out.push({
        level: 'warn',
        key: `depth-overflow-${p.id}`,
        moduleId: p.id,
        text: `${p.name} (دیوار ${wallLabel(p.wall)}): ${mm(depth - frame.maxDepth)} mm از عمق داخلی دیوار بیرون زده است.`,
      })
    }
    // خودِ ماژول از مقایسه‌ی هم‌پوشانی کنار گذاشته می‌شود
    const error = validatePlacement(p, layout, p.id, { blockedSpans: wallBlockedSpans(layout, p.wall), adjacentSpans: adjacentSpans(layout, p.wall) })
    if (error) {
      out.push({
        level: 'error',
        key: `invalid-${p.id}`,
        moduleId: p.id,
        text: `${p.name} (دیوار ${wallLabel(p.wall)}): ${error}`,
      })
    }
  })

  // هود باید بالای گاز باشد و فاصله‌اش کافی باشد
  const hoods = placements.filter((p) => p.moduleId === 'hood')
  const stoves = placements.filter((p) => p.moduleId === 'standing-stove' || p.moduleId === 'countertop-stove')
  hoods.forEach((hood) => {
    const hoodCenter = leftEdge(hood, layout.walls[hood.wall]) + hood.width / 2
    const near = stoves
      .filter((s) => s.wall === hood.wall)
      .map((s) => ({ s, center: leftEdge(s, layout.walls[s.wall]) + s.width / 2 }))
      .filter(({ center }) => Math.abs(center - hoodCenter) < Math.max(hood.width, 600))
      .sort((a, b) => Math.abs(a.center - hoodCenter) - Math.abs(b.center - hoodCenter))
    if (!near.length) {
      out.push({
        level: 'warn',
        key: `hood-alone-${hood.id}`,
        moduleId: hood.id,
        text: `${hood.name} (دیوار ${wallLabel(hood.wall)}): گازی زیر هود پیدا نشد؛ جای هود را بررسی کنید.`,
      })
      return
    }
    const stove = near[0].s
    const clearance = actualBottom(hood, layout) - (actualBottom(stove, layout) + stove.height)
    if (clearance < HOOD_CLEARANCE_MIN) {
      out.push({
        level: 'warn',
        key: `hood-clearance-${hood.id}`,
        moduleId: hood.id,
        text: `${hood.name}: فاصله تا روی گاز ${mm(clearance)} mm است؛ حداقل ${HOOD_CLEARANCE_MIN} mm لازم است.`,
      })
    }
  })

  // لوازم داخل باکس باید جا شوند. ماژول دوطبقه‌ی باکس فر دو لوازم دارد: فر در طبقه‌ی پایین و
  // ماکروویو در طبقه‌ی بالا؛ ارتفاع هر طبقه از قیدهای همان ماژول حساب می‌شود.
  placements.forEach((p) => {
    const pn = boxPanels(layout, p)
    const insideWidth = p.width - (pn.sides ? 2 * (Number(pn.sideThickness) || bodyThickness) : 0)
    const areas = TOWER_BOX_IDS.includes(p.moduleId)
      ? (() => {
          const comp = towerCompartments(p, bodyThickness, ties)
          return [
            { insert: boxInsertDef(p), height: comp.lower.height, where: 'طبقه‌ی پایین' },
            { insert: boxInsertTopDef(p), height: comp.upper.height, where: 'طبقه‌ی بالا' },
          ]
        })()
      : isCoffeeBar(p.moduleId)
        ? (() => {
            // لوازم داخل نیچ کافی بار باید در ارتفاع همان نیچ (زیر اولین قفسه) جا شود
            const space = coffeeNicheSpace(p, layout.walls[p.wall] || 0, bodyThickness, pn)
            return [{ insert: boxInsertDef(p), height: space ? space.height : p.height, where: 'نیچ کافی بار' }]
          })()
        : [{ insert: boxInsertDef(p), height: p.height, where: '' }]
    areas.forEach(({ insert, height, where }) => {
      if (!insert) return
      const suffix = where ? `-${where}` : ''
      const place = where ? ` (${where})` : ''
      if (insert.width > insideWidth + 1) {
        out.push({
          level: 'warn',
          key: `insert-width-${p.id}${suffix}`,
          moduleId: p.id,
          text: `${p.name}${place}: عرض ${insert.name} (${mm(insert.width)}) از فضای داخلی باکس (${mm(insideWidth)}) بیشتر است.`,
        })
      }
      if (insert.height > height + 1) {
        out.push({
          level: 'warn',
          key: `insert-height-${p.id}${suffix}`,
          moduleId: p.id,
          text: `${p.name}${place}: ارتفاع ${insert.name} (${mm(insert.height)}) از ارتفاع فضای ${where ? 'همین طبقه' : 'باکس'} (${mm(height)}) بیشتر است.`,
        })
      }
    })
  })

  // صفحه‌ی کابینتی باید دست‌کم به اندازه‌ی عمق کابینت زمینی باشد
  const baseDepths = placements
    .filter((p) => isBuiltModule(p.moduleId) && p.moduleId !== 'wall-cabinet' && !EXTRA_PANEL_IDS.includes(p.moduleId))
    .map((p) => p.depth)
  if (countertop && baseDepths.length) {
    const deepest = Math.max(...baseDepths)
    if (countertop.depth + 1 < deepest) {
      out.push({
        level: 'warn',
        key: 'countertop-depth',
        text: `عمق صفحه‌ی کابینتی (${mm(countertop.depth)}) از عمق کابینت (${mm(deepest)}) کمتر است؛ صفحه روی بدنه نمی‌نشیند.`,
      })
    }
  }

  // کابینت‌های کم‌عمق با کشو: ریل و جعبه جا نمی‌شود
  const tooShallow = placements.filter((p) => ['base-cabinet', 'tall-cabinet'].includes(p.moduleId) && p.depth < 350)
  if (tooShallow.length) {
    out.push({
      level: 'warn',
      key: 'shallow-drawers',
      text: `${tooShallow.length} کابینت عمق کمتر از ۳۵۰ mm دارند؛ اگر کشو دارند، ریل و جعبه جا نمی‌شود.`,
    })
  }

  // تاج کابینت هوایی نباید از سقف بیرون بزند
  if ((layout.crown || 0) > 0) {
    placements
      .filter((p) => p.moduleId === 'wall-cabinet')
      .forEach((p) => {
        const top = actualBottom(p, layout) + p.height + layout.crown
        if (top > layout.roomHeight) {
          out.push({
            level: 'error',
            key: `crown-${p.id}`,
            moduleId: p.id,
            text: `${p.name}: با تاج، بالای کابینت ${mm(top)} mm می‌شود و از سقف (${mm(layout.roomHeight)}) بیرون می‌زند.`,
          })
        }
      })
  }

  // دیواری که ماژول دارد نباید طول صفر داشته باشد
  wallsOf(layout).forEach((w) => {
    const items = placements.filter((p) => p.wall === w.id)
    if (items.length && !(layout.walls[w.id] > 0)) {
      out.push({ level: 'error', key: `wall-${w.id}`, text: `دیوار ${w.label} طول ندارد ولی ${items.length} ماژول روی آن است.` })
    }
  })

  // برخورد واقعی ماژول‌های دو دیوار مختلف: در گوشه‌ی غیر ۹۰ درجه یا اتاق مورب پیش می‌آید
  crossWallClashes(layout).forEach((c) => {
    out.push({
      level: 'error',
      key: `cross-${c.a}-${c.b}`,
      text: `${c.labelA} و ${c.labelB} در گوشه روی هم می‌افتند؛ یکی را کمی عقب‌تر یا کوتاه‌تر کنید.`,
    })
  })

  // فضای باز شدن کشو در اتاق کم‌عمق. کشو فقط در کابینت‌های طبقه‌دار (زمینی/هوایی) معنی دارد؛
  // کمد ایستاده و کمد دیواری طبقه‌بندی کابینتی ندارند و نباید قطعه‌سازِ کابینت صدا زده شود.
  const roomDepth = Number(roomGeometry(layout.room).bounds.D) || 0
  const hasDrawers = placements.some((p) => {
    if (!isCabinetModule(p.moduleId)) return false
    const pieces = cabinetPieces(p, bodyThickness, gaps)
    return pieces.pieces.some((pc) => pc.kind === 'drawerFront')
  })
  if (hasDrawers && roomDepth > 0 && roomDepth < DRAWER_PULL + 600) {
    out.push({
      level: 'info',
      key: 'narrow-room',
      text: `عمق اتاق ${mm(roomDepth)} mm است؛ برای باز شدن کامل کشوها (${DRAWER_PULL} mm) فضای کافی در نظر بگیرید.`,
    })
  }

  return out
}

// شمارش هشدارها برای نشان دادن روی نوار کنار
export function checklistSummary(items) {
  const list = Array.isArray(items) ? items : []
  return {
    errors: list.filter((i) => i.level === 'error').length,
    warns: list.filter((i) => i.level === 'warn').length,
    infos: list.filter((i) => i.level === 'info').length,
    total: list.length,
  }
}

