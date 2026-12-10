// تست‌های واحد منطق برنامه با اجرای مستقیم Node (بدون وابستگی جدید).
// اجرا: npm test  →  node --test tests/
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createDefaultData,
  normalizeData,
  serializeBackup,
  parseBackup,
  DEFAULT_CUT_RULES,
  DEFAULT_COUNTERTOP,
  DEFAULT_PLINTH_SHEET,
  DEFAULT_CROWN_SHEET,
  DEFAULT_GAPS,
  DEFAULT_TIES,
  DEFAULT_PROFILE,
} from '../src/lib/storage.js'
import { createDefaultLayout, validatePlacement, countertopRuns, plinthSheetRuns, withSyncedWalls, leftEdge, wallFrame, crossWallClashes, wallBlockedSpans, adjacentSpans, wallCutRects } from '../src/lib/layout.js'
import { roomGeometry, defaultRoom, movePoint, moveWallParallel, wallBandPoints, setWallLength, setWallAngle, addIndependentWall, setIndependentWall, appendPoint, addFreeWall, closeRoom, openRoom, placementCorners, insertPointOnWall, normalizeRoom, pointInPolygon, wallDirectionLabel, projectPointToWall } from '../src/lib/room.js'
import { jalaliOf, isoOfJalali, jalaliMonthGrid } from '../src/lib/jalali.js'
import { generateParts, sumAreaByMaterial } from '../src/lib/parts.js'
import { buildSheetMap } from '../src/lib/sheets.js'
import { nestParts, aggregateParts, aggregateKey, codesByAggregateKey, bandUsage } from '../src/lib/nesting.js'
import { designChecklist } from '../src/lib/checklist.js'
import { resolveTemplates, applyTemplate, summarize } from '../src/lib/templates.js'
import { buildScene, cameraFor, roomSize, wallSpace } from '../src/lib/scene3d.js'
import { cabinetPieces, createFloor, drawerFrontHeights, floorBands, floorsOf, normalizeFloor } from '../src/lib/cabinet.js'
import { fitLabel } from '../src/lib/format.js'
import { layoutWallLabels } from '../src/lib/roomLabels.js'
import { spreadLabels } from '../src/lib/dimLabels.js'

const INVENTORY = [
  { id: 'b1', name: 'بدنه سفید', thickness: 18, length: 2750, width: 1830, quantity: 4, unitPrice: 1500000, color: '#e8ecf2' },
  { id: 'f1', name: 'نما چوب', thickness: 18, length: 2750, width: 1830, quantity: 2, unitPrice: 2100000, color: '#c8a06a' },
]

const SHEET_MAP = buildSheetMap(INVENTORY, { body: 'b1', facade: 'f1', back: 'b1' }, DEFAULT_CUT_RULES)

// چیدمان نمونه‌ی معتبر: دو کابینت زمینی + یک کابینت هوایی روی دیوار جلو
function sampleLayout() {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  layout.placements = [
    { id: 'p1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'front', offset: 0, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true },
    { id: 'p2', moduleId: 'base-cabinet', name: 'کابینت زمینی ۲', wall: 'front', offset: 600, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true },
    { id: 'p3', moduleId: 'wall-cabinet', name: 'کابینت هوایی ۱', wall: 'front', offset: 0, elevation: 1500, width: 900, height: 720, depth: 320, hasFront: true, hasBack: true },
  ]
  return layout
}

function partsOf(layout) {
  return generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES)
}

function segmentsCrossForTest(a, b) {
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const ab1 = cross(a.from, a.to, b.from)
  const ab2 = cross(a.from, a.to, b.to)
  const ba1 = cross(b.from, b.to, a.from)
  const ba2 = cross(b.from, b.to, a.to)
  return ((ab1 > 0 && ab2 < 0) || (ab1 < 0 && ab2 > 0)) && ((ba1 > 0 && ba2 < 0) || (ba1 < 0 && ba2 > 0))
}

test('داشبورد تاریخ میلادی را درست به شمسی تبدیل می‌کند و تقویم ماهانه می‌سازد', () => {
  assert.deepEqual(jalaliOf('2026-12-09T12:00:00'), { jy: 1405, jm: 9, jd: 18 })
  assert.equal(isoOfJalali(1405, 9, 18), '2026-12-09')
  const grid = jalaliMonthGrid(1405, 9)
  assert.ok(grid.length >= 4 && grid.length <= 6)
  assert.equal(grid.flat().filter(Boolean).length, 30)
})

test('یادآورها در داده‌ی قدیمی هم حفظ و نرمال می‌شوند', () => {
  const data = normalizeData({ customers: [], projects: [], reminders: [{ id: 'r1', title: 'تماس', date: '2026-12-10', time: '10:00' }] })
  assert.equal(data.reminders[0].title, 'تماس')
  assert.equal(data.reminders[0].date, '2026-12-10')
})

test('داده‌ی پیش‌فرض شامل پروفایل کارگاه، کتابخانه و کلیدهای تازه است', () => {
  const data = createDefaultData()
  assert.equal(data.profile.plinth, DEFAULT_PROFILE.plinth)
  assert.deepEqual(data.moduleLibrary, [])
  assert.equal(data.showDimensions, true)
  assert.equal(data.projects.length, 0)
})

test('normalizeData داده‌ی قدیمی را بدون از دست دادن کلید کامل می‌کند', () => {
  const old = { customers: [{ id: 'c1', name: 'قدیمی' }], projects: [], customKey: 5 }
  const data = normalizeData(old)
  assert.equal(data.customers.length, 1)
  assert.equal(data.customKey, 5)
  assert.equal(data.profile.roomHeight, DEFAULT_PROFILE.roomHeight)
  assert.equal(data.gaps.door, DEFAULT_GAPS.door)
})

test('فایل پشتیبان رفت و برگشت دارد و فایل نامعتبر رد می‌شود', () => {
  const data = normalizeData({ customers: [{ id: 'c1', name: 'مشتری' }], projects: [{ id: 'p1', customerId: 'c1', name: 'پ' }] })
  const text = serializeBackup(data)
  assert.ok(text.includes('architect-cabinet'))
  const back = parseBackup(text)
  assert.equal(back.customers.length, 1)
  assert.equal(back.projects.length, 1)
  assert.throws(() => parseBackup('[]'))
  assert.throws(() => parseBackup('{}'))
  assert.throws(() => parseBackup('not json'))
})

test('چیدمان تازه ارتفاع اتاق و پاخور را از پروفایل کارگاه می‌گیرد', () => {
  const layout = createDefaultLayout({ roomHeight: 2500, plinth: 150, crown: 40 })
  assert.equal(layout.roomHeight, 2500)
  assert.equal(layout.plinth, 150)
  assert.equal(layout.crown, 40)
  assert.deepEqual(layout.placements, [])
  const broken = createDefaultLayout({ roomHeight: 'x', plinth: -5 })
  assert.equal(broken.roomHeight, 2700)
  assert.equal(broken.plinth, 0)
})

test('اعتبارسنجی جای ماژول، هم‌پوشانی و بیرون‌زدگی را می‌گیرد', () => {
  const layout = sampleLayout()
  const overlapping = { id: 'x', moduleId: 'base-cabinet', name: 'هم‌پوشان', wall: 'front', offset: 300, elevation: 0, width: 600, height: 720, depth: 560 }
  assert.match(validatePlacement(overlapping, layout), /هم‌پوشانی/)
  assert.equal(validatePlacement(layout.placements[0], layout, 'p1'), null)
  const outside = { ...layout.placements[2], id: 'y', offset: 2400, width: 900 }
  assert.equal(validatePlacement(outside, layout), null)
  assert.match(designChecklist({ ...layout, placements: [outside] })[0].text, /از طول دیوار بیرون زده/)
})

test('دیوار مستقل مدل ۴ سمت داخل درست دارد و کابینت را پشت‌ورو نمی‌کند', () => {
  const layout = {
    ...sampleLayout(),
    room: {
      points: [
        { id: 'a', x: 0, y: 3000 }, { id: 'b', x: 3000, y: 3000 }, { id: 'c', x: 3000, y: 0 },
        { id: 'd', x: 2159, y: 6 }, { id: 'e', x: 1310, y: 770 }, { id: 'f', x: 530, y: 770 },
        { id: 'g', x: 20, y: 20 },
      ],
      walls: [
        { id: 'front', name: 'جلو', from: 0, to: 1 },
        { id: 'right', name: 'راست', from: 2, to: 1 },
        { id: 'back', name: 'پشت', from: 2, to: 3 },
        { id: 'independent', from: 5, to: 4 },
        { id: 'left-free', from: 6, to: 0 },
      ],
      closed: false,
      flip: false,
    },
    placements: [],
  }
  const geo = roomGeometry(layout.room)
  const frame = geo.byId.independent
  assert.ok(frame.inward.y > 0)
  const space = wallSpace(layout, 'independent')
  assert.equal(space.sw, -1)
  const shape = buildScene({ ...layout, placements: [{ id: 'm4', moduleId: 'base-cabinet', name: 'زمینی', wall: 'independent', offset: 0, elevation: 0, width: 600, height: 720, depth: 560, floors: [createFloor(560)] }] }, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  assert.ok(shape.children.length > 1)
})

test('بیرون‌زدگی عمقی ماژول در نمای سه‌بعدی clamp نمی‌شود و هشدار می‌گیرد', () => {
  const layout = sampleLayout()
  const outside = { ...layout.placements[0], id: 'depth-outside', setback: 3000, depth: 560 }
  assert.equal(validatePlacement(outside, layout, 'p1'), null)
  assert.ok(designChecklist({ ...layout, placements: [outside] }).some((item) => item.key === 'depth-overflow-depth-outside'))
  const content = buildScene({ ...layout, placements: [outside] }, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  assert.ok(content.children.length > 1)
})

test('همه‌ی الگوهای پیش‌فرض داخل دیوار، بدون هم‌پوشانی و زیر سقف‌اند', () => {
  const templates = resolveTemplates()
  assert.equal(templates.length, 18)
  templates.forEach((tpl) => {
    const layout = tpl.preview
    assert.ok(layout.placements.length > 0, `${tpl.name} بدون ماژول است`)
    layout.placements.forEach((p) => {
      assert.equal(validatePlacement(p, layout, p.id), null, `${tpl.name} → ${p.name}`)
      const lift = p.moduleId === 'base-cabinet' ? layout.plinth || 0 : 0
      assert.ok((p.elevation || 0) + p.height + lift <= layout.roomHeight, `${tpl.name} → ${p.name} از سقف بیرون است`)
    })
    assert.equal(summarize(layout).modules, layout.placements.length)
  })
})

test('applyTemplate شناسه‌های تازه می‌دهد و چیدمان پایه را دست‌نخورده نگه می‌دارد', () => {
  const base = createDefaultLayout()
  const templates = resolveTemplates()
  const first = applyTemplate(base, templates[0].preview)
  assert.equal(base.placements.length, 0)
  assert.ok(first.placements.length > 0)
  const ids = new Set(first.placements.map((p) => p.id))
  assert.equal(ids.size, first.placements.length)
  assert.equal(first.roomHeight, templates[0].preview.roomHeight)
})

test('قطعات از چیدمان ساخته می‌شوند و روی ورق می‌نشینند', () => {
  const layout = sampleLayout()
  const parts = partsOf(layout)
  assert.ok(parts.length > 10)
  const areas = sumAreaByMaterial(parts)
  assert.ok(areas.body > 0)
  assert.ok(areas.facade > 0)
  assert.equal(countertopRuns(layout, DEFAULT_COUNTERTOP).length, 1)
  assert.equal(plinthSheetRuns(layout, DEFAULT_PLINTH_SHEET).length, 1)

  const nest = nestParts(parts, SHEET_MAP)
  assert.ok(nest.totals.sheetCount > 0)
  assert.ok(nest.totals.usedArea > 0)
  assert.ok(nest.totals.wastePercent >= 0 && nest.totals.wastePercent < 100)
  nest.materials.forEach((m) => m.sheets.forEach((sheet) => assert.ok(Array.isArray(sheet.cuts) && sheet.cuts.length > 0)))

  const agg = aggregateParts(parts)
  const totalPieces = agg.reduce((s, row) => s + row.count, 0)
  assert.equal(totalPieces, parts.reduce((s, p) => s + Math.max(1, Math.round(p.quantity || 1)), 0))
})

test('چیدن قطعات با دو جهت‌گیری، برش معتبر و کد یکتا می‌دهد', () => {
  const layout = sampleLayout()
  const parts = partsOf(layout)
  const nest = nestParts(parts, SHEET_MAP)
  const codes = new Set()
  nest.materials.forEach((m) => {

test('دیوار کشیده‌شده داخل اتاق بازه‌ی دیوار میزبان را مسدود می‌کند و دیوار مرز روبه‌رو نه', () => {
  const base = createDefaultLayout()
  const room = addFreeWall(base.room, { x: 1000, y: 2700 }, { x: 2000, y: 2700 })
  const layout = withSyncedWalls({ ...base, room, placements: [] })
  const spans = wallBlockedSpans(layout, 'front')
  assert.equal(spans.length, 1)
  assert.ok(spans[0].from <= 1000 && spans[0].to >= 2000)

  const blocked = { id: 'blocked', moduleId: 'base-cabinet', wall: 'front', offset: 1000, elevation: 0, width: 500, height: 720, depth: 560 }
  assert.match(validatePlacement(blocked, layout, null, { blockedSpans: spans }), /اشغال شده/)

  // ماژول کم‌عمق که به جسم دیوار نمی‌رسد، مجاز است
  const shallow = { ...blocked, id: 'shallow', setback: 0, depth: 150, elevation: 0, height: 300 }
  assert.equal(validatePlacement(shallow, layout, null, { blockedSpans: spans }), null)

  // دیوار روبه‌روی اتاق (مرز) بازه‌ی اشغال‌شده نمی‌سازد
  assert.deepEqual(wallBlockedSpans({ ...layout, room: base.room }, 'front'), [])
})

    const frame = SHEET_MAP.byMaterial[m.material]
    m.sheets.forEach((sheet) =>
      sheet.placements.forEach((p) => {
        assert.ok(p.x >= 0 && p.y >= 0)
        assert.ok(p.x + p.w <= frame.length + 0.001)
        assert.ok(p.y + p.h <= frame.width + 0.001)
        codes.add(p.code)
      }),
    )
  })
  assert.equal(codes.size, nest.materials.reduce((s, m) => s + m.partCount, 0))
  assert.ok(bandUsage(nest, [], {}, 0).find((b) => b.key === 'facade').meters > 0)
})


test('چک‌لیست طرح سالم خطا ندارد و مشکلات واقعی را می‌گیرد', () => {
  const opts = { bodyThickness: 18, countertop: DEFAULT_COUNTERTOP, gaps: DEFAULT_GAPS }
  const clean = designChecklist(sampleLayout(), opts)
  assert.equal(clean.filter((i) => i.level === 'error').length, 0)

  const hoodLayout = sampleLayout()
  hoodLayout.placements.push({ id: 'h1', moduleId: 'hood', name: 'هود', wall: 'front', offset: 2600, elevation: 1600, width: 600, height: 500, depth: 500 })
  const hoodWarn = designChecklist(hoodLayout, opts)
  assert.ok(hoodWarn.some((i) => i.key === 'hood-alone-h1' && i.level === 'warn'))

  const badLayout = sampleLayout()
  badLayout.placements[1] = { ...badLayout.placements[1], offset: 300 }
  assert.ok(designChecklist(badLayout, opts).some((i) => i.level === 'error'))

  const wallOverflow = sampleLayout()
  wallOverflow.placements[0] = { ...wallOverflow.placements[0], offset: 2700 }
  assert.ok(designChecklist(wallOverflow, opts).some((i) => i.key === 'wall-overflow-p1' && i.level === 'warn'))
})

test('پاخور تنها یک نوار پیوسته برای کابینت‌های زمینی همان دیوار می‌سازد', () => {
  const layout = sampleLayout()
  const run = plinthSheetRuns(layout, DEFAULT_PLINTH_SHEET)[0]
  assert.equal(run.wall, 'front')
  assert.equal(run.length, 1200)
  assert.equal(run.height, layout.plinth)
})


test('عقب‌نشینی از دیوار، ماژول را داخل اتاق جابه‌جا می‌کند و از اتاق بیرون نمی‌زند', () => {
  const layout = sampleLayout()
  const target = { ...layout.placements[2], id: 'island', setback: 400 }
  layout.placements = [target]
  const content = buildScene(
    layout,
    { front: false, back: true, left: true, right: true },
    18,
    DEFAULT_COUNTERTOP,
    DEFAULT_PLINTH_SHEET,
    DEFAULT_CROWN_SHEET,
    [],
    {},
    DEFAULT_GAPS,
    DEFAULT_TIES,
  )
  let minZ = Infinity
  let maxZ = -Infinity
  content.traverse((obj) => {
    if (!obj.isMesh || obj.userData.placementId !== 'island' || !obj.geometry.parameters) return
    const depth = obj.geometry.parameters.depth || 0
    minZ = Math.min(minZ, obj.position.z - depth / 2)
    maxZ = Math.max(maxZ, obj.position.z + depth / 2)
  })
  assert.ok(Number.isFinite(minZ), 'قطعه‌ای برای ماژول ساخته نشد')
  assert.ok(minZ >= 395, `قطعه از دیوار عقب‌تر نرفته است (minZ=${minZ})`)
  assert.ok(maxZ <= layout.walls.left + 1, 'قطعه از عمق اتاق بیرون زده است')
  // بدون عقب‌نشینی، ماژول به دیوار می‌چسبد
  const flush = buildScene(
    { ...layout, placements: [{ ...target, setback: 0 }] },
    { front: false, back: true, left: true, right: true },
    18,
    DEFAULT_COUNTERTOP,
    DEFAULT_PLINTH_SHEET,
    DEFAULT_CROWN_SHEET,
    [],
    {},
    DEFAULT_GAPS,
    DEFAULT_TIES,
  )
  let flushMin = Infinity
  flush.traverse((obj) => {
    if (!obj.isMesh || obj.userData.placementId !== 'island' || !obj.geometry.parameters) return
    flushMin = Math.min(flushMin, obj.position.z - (obj.geometry.parameters.depth || 0) / 2)
  })
  assert.ok(flushMin < 5, `ماژول بدون عقب‌نشینی باید روی دیوار باشد (minZ=${flushMin})`)
})

test('ارتفاع کشوها با قاعده‌ی استاندارد، مساوی و دستی محاسبه می‌شود', () => {
  // استاندارد: کشوی بالایی ۱۴۰ و بقیه هم‌اندازه (یونیت ۷۰۰ میلی‌متری)
  assert.deepEqual(drawerFrontHeights({ drawerCount: 1 }, 700, 1), [700])
  assert.deepEqual(drawerFrontHeights({ drawerCount: 2 }, 700, 2), [140, 560])
  assert.deepEqual(drawerFrontHeights({ drawerCount: 3 }, 700, 3), [140, 280, 280])
  assert.deepEqual(drawerFrontHeights({ drawerHeightMode: 'equal', drawerCount: 3 }, 700, 3), [233, 233, 234])
  // طبقه‌ی کوتاه: کشوی بالایی از میانگین بیشتر نمی‌شود
  assert.deepEqual(drawerFrontHeights({ drawerCount: 2 }, 200, 2), [100, 100])

  // دستی: اعداد کاربر حفظ می‌شود و اختلاف به کشوی پایینی می‌رسد
  const custom = drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 3, drawerHeights: [120, 200, 300] }, 700, 3)
  assert.deepEqual(custom.slice(0, 2), [120, 200])
  assert.equal(custom.reduce((a, b) => a + b, 0), 700)
  // دستی بزرگ‌تر از فضا: کل فضا پر می‌شود و نسبت‌ها حفظ می‌شوند
  const big = drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 2, drawerHeights: [500, 700] }, 700, 2)
  assert.equal(big.reduce((a, b) => a + b, 0), 700)
  assert.ok(big[1] > big[0])
  // کم‌ترین ارتفاع مجاز رعایت می‌شود
  const tiny = drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 2, drawerHeights: [10, 10] }, 700, 2)
  assert.equal(tiny.reduce((a, b) => a + b, 0), 700)
  assert.ok(tiny.every((h) => h >= 60))
})

test('نمای کشوها و جعبه‌ی هر کشو از ارتفاع‌های همان طبقه پیروی می‌کند', () => {
  const floor = { ...createFloor(560), id: 'f1', mode: 'drawer', drawerCount: 3 }
  const p = { id: 'p1', moduleId: 'base-cabinet', width: 600, height: 700, depth: 560, hasFront: true, hasBack: true, floors: [floor] }
  const bands = floorBands(p, 18)
  assert.equal(bands.length, 1)
  assert.equal(Math.round(bands[0].height), 700)

  const { pieces } = cabinetPieces(p, 18)
  const fronts = pieces.filter((pc) => pc.kind === 'drawerFront').sort((a, b) => a.v[0] - b.v[0])
  assert.equal(fronts.length, 3)
  const heights = fronts.map((pc) => Math.round(pc.v[1] - pc.v[0]))
  // از پایین به بالا: کشوی پایینی بلندترین و بالایی کوتاه‌ترین (استاندارد)
  assert.ok(heights[0] >= heights[1] && heights[1] > heights[2])
  assert.ok(heights[2] <= 150, `کشوی بالایی باید کوتاه باشد (${heights[2]})`)

  // جعبه‌ی هر کشو داخل فضای همان کشو می‌ماند
  const sides = pieces.filter((pc) => pc.kind === 'drawerSideLeft').sort((a, b) => a.v[0] - b.v[0])
  assert.equal(sides.length, 3)
  assert.ok(sides[0].v[0] >= 0 && sides[2].v[1] <= 700)
  assert.ok(sides[0].v[1] - sides[0].v[0] > sides[2].v[1] - sides[2].v[0], 'بغل جعبه‌ی کشوی پایینی بلندتر است')

  // حالت دستی: ارتفاع نمای کشوها همان اعداد کاربر است (با احتساب درز)
  const manual = { ...p, floors: [{ ...floor, drawerHeightMode: 'custom', drawerHeights: [150, 250, 300] }] }
  const manualFronts = cabinetPieces(manual, 18).pieces.filter((pc) => pc.kind === 'drawerFront').sort((a, b) => a.v[0] - b.v[0])
  const manualHeights = manualFronts.map((pc) => Math.round(pc.v[1] - pc.v[0]))
  // اعداد دستی از بالا به پایین است و خروجی از پایین به بالا، پس برعکس می‌شود
  const gap = 300 - manualHeights[0]
  assert.ok(gap > 0)
  assert.deepEqual(manualHeights.map((h) => h + gap), [300, 250, 150])
})


test('کد قطعه‌های چیده‌شده به ردیف‌های هم‌اندازه‌ی لیست برش وصل می‌شوند', () => {
  const layout = sampleLayout()
  const parts = partsOf(layout)
  const nest = nestParts(parts, SHEET_MAP)
  const aggregated = aggregateParts(parts)
  const codes = codesByAggregateKey(nest)
  const placed = nest.materials.reduce((s, m) => s + m.partCount, 0)
  let matched = 0
  aggregated.forEach((row) => {
    const list = codes.get(aggregateKey(row)) || []
    matched += list.length
    // تعداد کدهای هر ردیف همان تعداد قطعه‌ی همان ردیف است
    assert.equal(list.length, list.length ? row.count : 0)
  })
  assert.equal(matched, placed, 'همه‌ی قطعه‌های چیده‌شده کد و ردیف دارند')
  // هر ردیف تجمیعی با تعداد بزرگ‌تر از صفر باید کد داشته باشد
  aggregated.forEach((row) => assert.ok((codes.get(aggregateKey(row)) || []).length > 0))
  const allCodes = aggregated.flatMap((row) => codes.get(aggregateKey(row)) || [])
  assert.equal(new Set(allCodes).size, placed, 'کدها یکتا هستند و تکرار نمی‌شوند')
})

test('نام ماژول در کادر باریک دو خط می‌شود و از عرض کادر بیرون نمی‌زند', () => {
  const wide = fitLabel('کابینت زمینی سینک', 900, 90)
  assert.equal(wide.lines.length, 1)
  assert.ok(wide.size <= 90)
  const narrow = fitLabel('کابینت زمینی سینک', 320, 90)
  assert.equal(narrow.lines.length, 2)
  narrow.lines.forEach((line) => assert.ok(narrow.size * line.length * 0.6 <= 320))
  const tiny = fitLabel('کابینت', 120, 90)
  assert.ok(tiny.size > 0 && tiny.size < 40)
})

test('کف پروژه‌ی مدل ۷ با دیوارهای مستقل، مثلث بیرونی و گپ داخلی ندارد', () => {
  const layout = {
    ...sampleLayout(),
    room: {
      points: [

        { id: 'pt-1', x: 0, y: 3000 }, { id: 'pt-2', x: 3000, y: 3000 },
        { id: 'pt-3', x: 3000, y: 0 }, { id: 'p4', x: 2465, y: 0 },
        { id: 'p5', x: 2459, y: 900 }, { id: 'p6', x: 1491, y: 0 },
        { id: 'p7', x: 1479, y: 900 }, { id: 'p8', x: 2460, y: 900 },
        { id: 'p9', x: 1480, y: 900 }, { id: 'p10', x: 1077, y: 0 },
        { id: 'p11', x: 1080, y: -500 }, { id: 'p12', x: 468, y: 0 },
        { id: 'p13', x: 470, y: -500 }, { id: 'p14', x: 470, y: -500 },
        { id: 'p15', x: 1080, y: -500 }, { id: 'p16', x: 1080, y: 0 },
        { id: 'p17', x: 30, y: 0 }, { id: 'p18', x: 470, y: 0 },
        { id: 'p19', x: 30, y: 0 }, { id: 'p20', x: 0, y: 3000 },
        { id: 'p21', x: 1490, y: 0 }, { id: 'p22', x: 1080, y: 0 },
        { id: 'p23', x: -110, y: 990 }, { id: 'p24', x: 480, y: 990 },
        { id: 'p25', x: 480, y: 1560 }, { id: 'p26', x: 480, y: 990 },
        { id: 'p27', x: 480, y: 1560 }, { id: 'p28', x: -200, y: 1570 },
      ],
      walls: [
        { id: 'front', name: 'جلو', from: 0, to: 1 }, { id: 'right', name: 'راست', from: 2, to: 1 },
        { id: 'w1', from: 3, to: 4 }, { id: 'w2', from: 5, to: 6 },
        { id: 'w3', from: 7, to: 8 }, { id: 'w4', from: 9, to: 10 },
        { id: 'w5', from: 11, to: 12 }, { id: 'w6', from: 13, to: 14 },
        { id: 'back', name: 'پشت', from: 2, to: 3 }, { id: 'w7', from: 16, to: 17 },
        { id: 'w8', from: 18, to: 19 }, { id: 'w9', from: 20, to: 21 },
        { id: 'w10', from: 22, to: 23 }, { id: 'w11', from: 24, to: 25 },
        { id: 'w12', from: 26, to: 27 },
      ],
      closed: false,
      flip: false,
    },
    placements: [],
  }
  const content = buildScene(layout, { front: false }, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  assert.equal(content.children.some((child) => child.isMesh && child.geometry.type === 'ShapeGeometry'), false)
  assert.ok(content.children.some((child) => child.type === 'GridHelper'))
})

test('نمای سه‌بعدی بدون کف خاکستری، شبکه و ماژول‌ها را حفظ می‌کند', () => {
  const layout = sampleLayout()
  const content = buildScene(layout, { back: true, right: true, left: true }, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  assert.equal(content.children.some((child) => child.isMesh && child.geometry.type === 'ShapeGeometry'), false)
  assert.ok(content.children.some((child) => child.type === 'GridHelper'))
  assert.ok(content.children.length > 1)
})

test('جهت‌های استاندارد دیوار در همه‌ی نماها نام ثابت دارند', () => {
  assert.deepEqual(['front', 'right', 'left', 'back'].map(wallDirectionLabel), ['روبه‌رو', 'راست', 'چپ', 'پشت'])
  const labels = roomGeometry(defaultRoom(3000, 2000)).walls.map((wall) => wall.label)
  assert.deepEqual(labels, ['روبه‌رو', 'پشت', 'راست', 'چپ'])
})

test('جهت دیوارهای نقشه با گروه‌های نمای سه‌بعدی یکسان است', () => {
  const layout = createDefaultLayout()
  const geo = roomGeometry(layout.room)
  geo.walls.forEach((wall) => {
    const space = wallSpace(layout, wall.id)
    const endX = space.origin.x + Math.cos(space.theta) * space.length
    const endZ = space.origin.z - Math.sin(space.theta) * space.length
    const expectedZ = roomSize(layout).maxY - wall.to.y
    assert.ok(Math.abs(endX - wall.to.x) < 0.001, `${wall.id}: محور طول x جابه‌جا شده`)
    assert.ok(Math.abs(endZ - expectedZ) < 0.001, `${wall.id}: محور طول z برعکس شده`)
  })
})

test('دوربین نمای روبه‌رو با مبدأ واقعی اتاق هم‌راستا می‌ماند', () => {
  const layout = createDefaultLayout()
  const shifted = { ...layout, room: { ...layout.room, points: layout.room.points.map((p) => ({ ...p, x: p.x + 1200, y: p.y - 800 })) } }
  const room = roomSize(shifted)
  const cam = cameraFor('front', room, 1.6)
  assert.equal(cam.target[0], room.minX + room.W / 2)
  assert.equal(cam.target[2], 0)
  assert.equal(room.minX, 1200)
  assert.equal(room.minY, -800)
})

test('ماژول‌های کابینتی و طبقه‌های ناقص خطای mode نمی‌دهند', () => {
  const wardrobe = { moduleId: 'wardrobe-wall', depth: 600, height: 2400, floors: undefined }
  assert.deepEqual(floorsOf(wardrobe), [])
  assert.doesNotThrow(() => floorBands(wardrobe, 18))

  const incomplete = { moduleId: 'wall-cabinet', depth: 320, height: 720, floors: [undefined, { id: 'f2' }] }
  const floors = floorsOf(incomplete)
  assert.equal(floors.length, 2)
  assert.ok(floors.every((floor) => floor && typeof floor.mode === 'string'))
  assert.equal(normalizeFloor(null, 320).mode, 'door')
  assert.doesNotThrow(() => floorBands(incomplete, 18))
  assert.doesNotThrow(() => cabinetPieces(incomplete, 18))
})


test('نمای روبه‌رو با پیش‌آمدگی کابینت‌ها دورتر می‌رود تا لبه‌ها در کادر بمانند', () => {
  const room = { W: 3600, D: 3000, H: 2700 }
  const flat = cameraFor('front', room, 1400 / 900, { inset: 0 })
  const deep = cameraFor('front', room, 1400 / 900, { inset: 620 })
  assert.ok(deep.position[2] > flat.position[2] + 600)
  const wider = cameraFor('front', room, 1400 / 900, { inset: 620, pad: 1.6 })
  assert.ok(wider.position[2] > deep.position[2])
})

// ---------- اتاق با دیوارهای آزاد (زاویه‌ی دلخواه) ----------

test('پروژه‌ی قدیمی با چهار طول دیوار به اتاق چندضلعی مهاجرت می‌کند', () => {
  // پروژه‌ی قدیمی: هندسه‌ی اتاق ندارد و فقط چهار طول دیوار دارد
  const legacy = createDefaultLayout()
  delete legacy.room
  const layout = withSyncedWalls({ ...legacy, walls: { front: 4200, back: 4200, right: 3000, left: 3000 } })
  assert.equal(layout.room.walls.length, 4)
  const geo = roomGeometry(layout.room)
  assert.equal(Math.round(geo.byId.front.length), 4200)
  assert.equal(Math.round(geo.byId.left.length), 3000)
  assert.equal(geo.area, 4200 * 3000)
  // مبدأ شمارش offset دیوارها همان نسخه‌ی قبلی است: جلو از چپ، پشت از راست، راست از گوشه‌ی پشت، چپ از گوشه‌ی جلو
  assert.ok(geo.byId.front.dir.x === 1 && geo.byId.front.dir.y === 0)
  assert.ok(geo.byId.back.dir.x === -1)
  assert.ok(geo.byId.right.dir.y === 1)
  assert.ok(geo.byId.left.dir.y === -1)
})

test('نرمال داخلی هر دیوار به سمت داخل اتاق است، حتی اگر اتاق برعکس کشیده شود', () => {
  const room = defaultRoom(4000, 3000)
  const reversed = { ...room, points: [...room.points].reverse() }
  const geo = roomGeometry(reversed)
  geo.walls.forEach((wall) => {
    const mid = { x: (wall.from.x + wall.to.x) / 2, y: (wall.from.y + wall.to.y) / 2 }
    const inside = { x: mid.x + wall.inward.x * 100, y: mid.y + wall.inward.y * 100 }
    // نقطه‌ی کمی داخل باید داخل چندضلعی باشد
    const hits = geo.points.reduce((acc, p, i) => {
      const q = geo.points[(i + 1) % geo.points.length]
      if (p.y > inside.y !== q.y > inside.y && inside.x < ((q.x - p.x) * (inside.y - p.y)) / (q.y - p.y) + p.x) return acc + 1
      return acc
    }, 0)
    assert.equal(hits % 2, 1, `دیوار ${wall.id} نرمال داخلی درست ندارد`)
  })
})

test('ماژول روی دیوار مورب با دستگاه محلی همان دیوار می‌نشیند', () => {
  let room = defaultRoom(4000, 3000)
  room = movePoint(room, 2, { x: 2600, y: 700 })
  const layout = withSyncedWalls({ ...createDefaultLayout(), room, placements: [] })
  const frame = wallFrame(layout, 'right')
  assert.ok(Math.abs(frame.angle) > 10) // دیوار راست مورب شد
  const placement = { id: 'x', moduleId: 'base-cabinet', name: 'B', wall: 'right', width: 600, height: 720, depth: 560, offset: 0, elevation: 0 }
  const corners = placementCorners(frame, leftEdge(placement, frame.length), 600, 0, 560)
  // دو گوشه‌ی پشتی باید روی خط دیوار باشند
  const onLine = corners.slice(0, 2).every((c) => Math.abs((c.x - frame.from.x) * frame.inward.x + (c.y - frame.from.y) * frame.inward.y) < 1)
  assert.ok(onLine)
  // ارتفاع (عمق) هر گوشه در راستای نرمال داخلی ۵۶۰ است
  const depths = corners.slice(2).map((c) => (c.x - frame.from.x) * frame.inward.x + (c.y - frame.from.y) * frame.inward.y)
  depths.forEach((d) => assert.ok(Math.abs(d - 560) < 1))
})

test('شکستن دیوار نقطه را در ترتیب درست می‌گذارد و نرمال همه‌ی دیوارها داخل می‌ماند', () => {
  const base = defaultRoom(4000, 3000)
  const rooms = {
    'ساعتگرد': base,
    'پادساعتگرد': {
      ...base,
      points: [...base.points].reverse(),
      walls: base.walls.map((w) => ({ ...w, from: base.points.length - 1 - w.to, to: base.points.length - 1 - w.from })),
    },
  }
  Object.values(rooms).forEach((room) => {
    room.walls.forEach((wall) => {
      const split = insertPointOnWall(room, wall.id, 0.5)
      // تعداد نقطه‌ها و دیوارها یکی زیاد می‌شود و چندضلعی همچنان یک حلقه‌ی بسته است
      assert.equal(split.points.length, room.points.length + 1)
      assert.equal(split.walls.length, room.walls.length + 1)
      const geo = roomGeometry(split)
      assert.equal(geo.area, roomGeometry(room).area, 'شکستن دیوار مساحت اتاق را عوض نمی‌کند')
      // نرمال داخلی هر دیوار باید به سمت داخل اتاق باشد (نقطه‌ی کمی جلوتر داخل چندضلعی)
      geo.walls.forEach((w) => {
        const mid = { x: (w.from.x + w.to.x) / 2 + w.inward.x * 15, y: (w.from.y + w.to.y) / 2 + w.inward.y * 15 }
        assert.ok(pointInPolygon(geo.points, mid), `دیوار ${w.id} بعد از شکستن نرمال داخلی ندارد`)
      })
    })
  })
})

test('شکستن دیوار در محل دلخواه، نسبت قطعه‌ها را حفظ می‌کند', () => {
  const room = defaultRoom(4000, 3000)
  const split = insertPointOnWall(room, 'front', 0.25)
  const point = split.points.find((p) => p.id !== 'pt-1' && p.id !== 'pt-2' && p.id !== 'pt-3' && p.id !== 'pt-4')
  assert.equal(point.x, 1000)
  assert.equal(point.y, 3000)
  assert.equal(roomGeometry(split).area, roomGeometry(room).area)
})

test('ترسیم آزاد هر دو نقطه را به یک دیوار مستقل تبدیل می‌کند', () => {
  const room = addFreeWall(defaultRoom(4000, 3000), { x: 500, y: 500 }, { x: 1700, y: 900 })
  const wall = room.walls[room.walls.length - 1]
  assert.equal(room.closed, false)
  assert.deepEqual(room.points[wall.from], { ...room.points[wall.from], x: 500, y: 500 })
  assert.deepEqual(room.points[wall.to], { ...room.points[wall.to], x: 1700, y: 900 })
  assert.equal(wall.to - wall.from, 1)
  assert.equal(room.walls.filter((candidate) => candidate.from === wall.from || candidate.to === wall.to).length, 1)
})

test('اتاق قدیمی با نقطه‌ی چسبیده به انتهای فهرست ترمیم می‌شود و ماژولش روبه‌روی اتاق است', () => {
  // خروجی نسخه‌ی قبلی «شکستن دیوار»: نقطه‌ی تازه به انتهای فهرست اضافه شده بود
  const base = defaultRoom(4000, 3000)
  const broken = {
    points: [...base.points.map((p) => ({ ...p })), { id: 'pt-new', x: 2000, y: 3000 }],
    walls: [
      { id: 'front', name: 'جلو', from: 0, to: 4, thickness: 100 },
      { id: 'w-new', name: '', from: 4, to: 1, thickness: 100 },
      { id: 'back', name: 'پشت', from: 2, to: 3, thickness: 100 },
      { id: 'right', name: 'راست', from: 2, to: 1, thickness: 100 },
      { id: 'left', name: 'چپ', from: 0, to: 3, thickness: 100 },
    ],
    closed: true,
    flip: false,
  }
  const geo = roomGeometry(normalizeRoom({ room: broken }))
  assert.equal(geo.area, 4000 * 3000, 'مساحت اتاق نباید با ترمیم عوض شود')
  geo.walls.forEach((w) => {
    const mid = { x: (w.from.x + w.to.x) / 2 + w.inward.x * 15, y: (w.from.y + w.to.y) / 2 + w.inward.y * 15 }
    assert.ok(pointInPolygon(geo.points, mid), `دیوار ${w.id} نرمال داخلی ندارد`)
  })
  const frame = wallFrame({ room: geo.room }, 'front')
  const corners = placementCorners(frame, 200, 600, 500, 560)
  corners.forEach((c) => assert.ok(pointInPolygon(geo.points, c), 'ماژول باید داخل اتاق بماند نه پشت دیوار'))
})

test('صفحه و پاخور از مانع دیوار جلوآمده عبور نمی‌کنند و به چند قطعه تقسیم می‌شوند', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    room: {
      points: [
        { id: 'a', x: 0, y: 3000 }, { id: 'b', x: 3000, y: 3000 }, { id: 'c', x: 3000, y: 0 }, { id: 'd', x: 0, y: 0 },
        { id: 'e', x: 0, y: 1000 }, { id: 'f', x: 200, y: 1000 }, { id: 'g', x: 200, y: 2000 }, { id: 'h', x: 0, y: 2000 },
      ],
      walls: [
        { id: 'front', from: 0, to: 1, thickness: 100 }, { id: 'back', from: 2, to: 3, thickness: 100 },
        { id: 'right', from: 2, to: 1, thickness: 100 }, { id: 'left', from: 0, to: 3, thickness: 100 },
        { id: 'obstacle-a', from: 4, to: 5, thickness: 100 }, { id: 'obstacle-b', from: 5, to: 6, thickness: 100 }, { id: 'obstacle-c', from: 6, to: 7, thickness: 100 },
      ],
      closed: false,
      flip: false,
    },
    placements: [{ id: 'base-a', moduleId: 'base-cabinet', name: 'زمینی آزمایشی', wall: 'left', offset: 0, elevation: 0, width: 3000, height: 720, depth: 600 }],
  })
  const cuts = wallCutRects(layout, 'left', 0, 3000, 0, 600, { removeFullDepth: true })
  assert.deepEqual(cuts.map((r) => [Math.round(r.u0), Math.round(r.u1)]), [[0, 900], [2100, 3000]])
  assert.deepEqual(countertopRuns(layout, DEFAULT_COUNTERTOP).map((r) => Math.round(r.length)), [900, 900])
  assert.equal(plinthSheetRuns(layout, DEFAULT_PLINTH_SHEET).length, 2)
})

test('کابینت هوایی روی مانع، پنل کاملِ عبورکننده تولید نمی‌کند', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    room: {
      points: [
        { id: 'a', x: 0, y: 3000 }, { id: 'b', x: 3000, y: 3000 }, { id: 'c', x: 3000, y: 0 }, { id: 'd', x: 0, y: 0 },
        { id: 'e', x: 0, y: 1000 }, { id: 'f', x: 200, y: 1000 }, { id: 'g', x: 200, y: 2000 }, { id: 'h', x: 0, y: 2000 },
      ],
      walls: [
        { id: 'front', from: 0, to: 1, thickness: 100 }, { id: 'back', from: 2, to: 3, thickness: 100 },
        { id: 'right', from: 2, to: 1, thickness: 100 }, { id: 'left', from: 0, to: 3, thickness: 100 },
        { id: 'obstacle-a', from: 4, to: 5, thickness: 100 }, { id: 'obstacle-b', from: 5, to: 6, thickness: 100 }, { id: 'obstacle-c', from: 6, to: 7, thickness: 100 },
      ],
      closed: false,
      flip: false,
    },
    placements: [{ id: 'wall-a', moduleId: 'wall-cabinet', name: 'هوایی آزمایشی', wall: 'left', offset: 0, elevation: 1500, width: 3000, height: 700, depth: 600, hasFront: true, hasBack: true }],
  })
  const parts = partsOf(layout).filter((p) => p.sourceId === 'wall-a')
  const floors = parts.filter((p) => p.partName === 'کف')
  assert.ok(floors.length > 1, 'کف کابینت هوایی باید در محل مانع به چند قطعه تقسیم شود')
  assert.ok(floors.every((p) => p.length < 3000), 'هیچ قطعه‌ی کامل نباید از مانع عبور کند')
})


test('برچسب طول و زاویه‌ی دیوارها روی نقشه‌ی اتاق روی هم نمی‌افتد', () => {
  const polygon = (pts, closed = true) => ({
    points: pts.map((p, i) => ({ id: `p${i}`, x: p[0], y: p[1] })),
    walls: pts
      .map((_, i) => ({ id: `w${i}`, name: `دیوار ${i + 1}`, from: i, to: (i + 1) % pts.length, thickness: 100 }))
      .slice(0, closed ? pts.length : pts.length - 1),
    closed,
    flip: false,
  })
  const ngon = (n, r) =>
    Array.from({ length: n }, (_, i) => {
      const a = (Math.PI * 2 * i) / n
      return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]
    })
  const rooms = [
    defaultRoom(3000, 3000),
    polygon(ngon(8, 700)), // اتاق تنگ با هشت دیوار کوتاه
    polygon(ngon(8, 380)),
    polygon([[0, 0], [900, 200], [300, 800]]),
    // دیوارهای تودرتو و کوتاه کنار هم
    polygon([[0, 0], [3000, 0], [3000, 500], [600, 500], [600, 1000], [3000, 1000], [3000, 1500], [0, 1500]]),
    polygon([[0, 0], [4000, 0], [4000, 4000], [700, 4000], [700, 800], [3200, 800]], false),
  ]
  rooms.forEach((room) => {
    const geo = roomGeometry(room)
    const labels = [...layoutWallLabels(geo).values()]
    for (let i = 0; i < labels.length; i += 1) {
      for (let j = i + 1; j < labels.length; j += 1) {
        const a = labels[i]
        const b = labels[j]
        const overlap = a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY
        assert.ok(!overlap, `برچسب ${a.text} و ${b.text} روی هم افتادند`)
      }
    }
    // هر برچسب باید بیرون دیوار خودش (سمت بیرون اتاق) بنشیند
    geo.walls.forEach((wall) => {
      const label = layoutWallLabels(geo).get(wall.id)
      if (!label) return
      const side =
        (label.cx - (wall.from.x + wall.to.x) / 2) * wall.inward.x +
        (label.cy - (wall.from.y + wall.to.y) / 2) * wall.inward.y
      assert.ok(side < 0, `برچسب دیوار ${wall.id} داخل اتاق افتاد`)
    })
  })
})

test('ابعاد مدل سه‌بعدی: برچسب‌های روی هم‌افتاده از هم جدا می‌شوند', () => {
  // ۱۲ دیوار که در نمای ایزومتریک تقریباً روی یک نقطه می‌افتند
  const stacked = Array.from({ length: 12 }, (_, i) => ({ key: `wall-${i}`, x: 200 + (i % 2), y: 150, w: 46, h: 20 }))
  const placed = spreadLabels(stacked, { width: 800, height: 600 })
  assert.equal(placed.length, 12)
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i]
      const b = placed[j]
      const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2
      assert.ok(!overlap, `برچسب ${a.key} و ${b.key} روی هم افتادند`)
    }
  }
  // از لنگرگاه خودش زیاد دور نشود و از کادر مدل بیرون نزند
  placed.forEach((item) => {
    assert.ok(Math.hypot(item.x - item.anchorX, item.y - item.anchorY) <= 140.5, `برچسب ${item.key} خیلی دور شد`)
    assert.ok(item.x >= item.w / 2 && item.x <= 800 - item.w / 2, `برچسب ${item.key} از کادر بیرون زد`)
    assert.ok(item.y >= item.h / 2 && item.y <= 600 - item.h / 2, `برچسب ${item.key} از کادر بیرون زد`)
  })
  // برچسب‌های دور از هم دست‌نخورده می‌مانند
  const apart = spreadLabels(
    [
      { key: 'a', x: 100, y: 100, w: 40, h: 20 },
      { key: 'b', x: 400, y: 300, w: 40, h: 20 },
    ],
    { width: 800, height: 600 },
  )
  assert.equal(apart[0].x, 100)
  assert.equal(apart[0].y, 100)
  assert.equal(apart[0].shift, 0)
})

test('دیوار مستقل روی ضلع مادر، طول و فاصله‌ی مستقل دارد', () => {
  const room = defaultRoom(3000, 3000)
  const withSegment = addIndependentWall(room, 'front', { startGap: 500, length: 1200 })
  const stored = withSegment.walls.find((wall) => wall.hostWall === 'front')
  assert.ok(stored)
  assert.equal(stored.startGap, 500)
  assert.equal(stored.segmentLength, 1200)
  const geo = roomGeometry(withSegment)
  const frame = geo.byId[stored.id]
  assert.equal(Math.round(frame.length), 1200)
  assert.equal(Math.round(frame.from.x), 500)
  assert.equal(Math.round(frame.from.y), 3000)
  assert.equal(Math.round(frame.to.x), 1700)
  const changed = setIndependentWall(withSegment, stored.id, { startGap: 900, length: 1500 })
  const changedFrame = roomGeometry(changed).byId[stored.id]
  assert.equal(Math.round(changedFrame.length), 1500)
  assert.equal(Math.round(changedFrame.from.x), 900)
  assert.equal(Math.round(changedFrame.to.x), 2400)
  assert.equal(roomGeometry(changed).byId.front.length, 3000)
})

test('ترسیم آزاد نقطه را روی خط سطح داخلی دیوار snap می‌کند و طول/زاویه دقیق است', () => {
  const frame = roomGeometry(defaultRoom(3000, 2000)).byId.front
  const point = projectPointToWall(frame, { x: 1380, y: 1940 })
  assert.equal(Math.round(point.x), 1380)
  assert.equal(Math.round(point.y), 2000)
  assert.equal(Math.round(point.offset), 1380)
  const start = { x: 500, y: 2000 }
  assert.equal(Math.round(Math.hypot(point.x - start.x, point.y - start.y)), 880)
  assert.equal(Math.round(Math.atan2(point.y - start.y, point.x - start.x) * 180 / Math.PI), 0)
})

test('ترسیم آزاد با شناسه‌ی نقطه، رأس موجود را دوباره استفاده می‌کند و اتصال حفظ می‌شود', () => {
  const base = defaultRoom(3000, 2000)
  const next = addFreeWall(base, { x: 0, y: 2000, pointIndex: 0 }, { x: 1500, y: 1200 })
  const wall = next.walls.at(-1)
  assert.equal(wall.from, 0)
  assert.equal(next.points.length, base.points.length + 1)

  const joined = addFreeWall(next, { x: 1500, y: 1200, pointIndex: wall.to }, { x: 2600, y: 900, pointIndex: 2 })
  const second = joined.walls.at(-1)
  assert.equal(second.from, wall.to)
  assert.equal(second.to, 2)
  assert.equal(joined.points.length, next.points.length)
})

test('یونیت دیوار مجاور محدوده‌ی زرد می‌سازد و تداخل عمقی را رد می‌کند', () => {
  const base = createDefaultLayout()
  const side = { id: 'side', name: 'یونیت کناری', moduleId: 'base-cabinet', wall: 'right', offset: 0, elevation: 0, width: 600, height: 720, depth: 560 }
  const layout = { ...base, placements: [side] }
  const spans = adjacentSpans(layout, 'front')
  assert.equal(spans.length, 1)
  assert.ok(spans[0].width > 0 && spans[0].height === 720 && spans[0].depthTo > 5)

  const clash = { id: 'front-clash', name: 'یونیت روبه‌رو', moduleId: 'base-cabinet', wall: 'front', offset: 2400, elevation: 0, width: 600, height: 720, depth: 560 }
  // زرد هشدار عمقی است؛ قفل قطعی فقط برای هاشور قرمزِ جسم دیوار است.
  assert.equal(validatePlacement(clash, layout, null, { adjacentSpans: spans }), null)

  const separate = { ...clash, id: 'front-high', elevation: 900 }
  assert.equal(validatePlacement(separate, layout, null, { adjacentSpans: spans }), null)
})

test('لبه‌ی بیرونی ضخامت دیوارها در گوشه با تقاطع واقعی به هم می‌رسد', () => {
  const geo = roomGeometry(defaultRoom(3000, 3000))
  const band = wallBandPoints(geo.byId.front, geo.walls)
  assert.equal(Math.round(band[0].x), -100)
  assert.equal(Math.round(band[0].y), 3100)
  assert.equal(Math.round(band[1].x), 3100)
  assert.equal(Math.round(band[1].y), 3100)
})

test('جابجایی آزاد موازی دیوار، هر دو سر و دیوارهای متصل را هماهنگ می‌کند', () => {
  const room = moveWallParallel(defaultRoom(3000, 3000), 'front', { dx: 120, dy: -200 })
  const geo = roomGeometry(room)
  assert.equal(geo.byId.front.from.x, 120)
  assert.equal(geo.byId.front.to.x, 3120)
  assert.equal(geo.byId.front.from.y, 2800)
  assert.equal(geo.byId.front.to.y, 2800)
  assert.equal(Math.round(geo.byId.front.length), 3000)
  assert.equal(Math.round(geo.byId.left.length), Math.round(Math.hypot(120, 2800)))
  assert.equal(Math.round(geo.byId.right.length), Math.round(Math.hypot(120, 2800)))
  assert.equal(geo.byId.back.from.y, 0)
  assert.equal(geo.byId.back.to.y, 0)
})

test('دیوار هنگام نزدیک‌شدن به دیوار مقابل از آن عبور نمی‌کند', () => {
  const moved = moveWallParallel(defaultRoom(3000, 3000), 'front', { dx: 0, dy: -4000 })
  const geo = roomGeometry(moved)
  assert.ok(geo.byId.front.from.y > 0)
  assert.ok(geo.byId.front.to.y > 0)
  assert.ok(geo.byId.front.from.y < 3000)
  assert.equal(Math.round(geo.byId.front.length), 3000)
})

test('جابه‌جایی مرحله‌ای نزدیک مرز برخورد نوسان نمی‌کند و امکان برگشت دارد', () => {
  const blocked = moveWallParallel(defaultRoom(3000, 3000), 'front', { dx: 0, dy: -4000 })
  const blockedY = roomGeometry(blocked).byId.front.from.y
  const backedOff = moveWallParallel(blocked, 'front', { dx: 0, dy: 100 })
  assert.ok(roomGeometry(backedOff).byId.front.from.y > blockedY)
  const stable = moveWallParallel(blocked, 'front', { dx: 0, dy: 0 })
  assert.equal(roomGeometry(stable).byId.front.from.y, blockedY)
})

test('دیوار آزاد پس از چند تغییر اندازه و زاویه از دیوار بسته عبور نمی‌کند', () => {
  let room = addFreeWall(defaultRoom(3000, 3000), { x: 500, y: 1500 }, { x: 2500, y: 1500 })
  const freeId = room.walls[room.walls.length - 1].id
  room = setWallLength(room, freeId, 2600)
  room = setWallAngle(room, freeId, 90)
  room = setWallLength(room, freeId, 4000)
  room = setWallAngle(room, freeId, 0)
  const frame = roomGeometry(room).byId[freeId]
  assert.ok(frame.from.y >= 0 && frame.to.y <= 3000)
  assert.ok(frame.length < 4000)
  const front = roomGeometry(room).byId.front
  assert.ok(!segmentsCrossForTest(frame, front))
})

test('ویرایش اتاق: طول و زاویه‌ی دیوار و بستن زنجیره', () => {
  let room = defaultRoom(3000, 3000)
  room = setWallLength(room, 'front', 3600)
  assert.ok(Math.abs(roomGeometry(room).byId.front.length - 3600) < 2)
  room = setWallAngle(room, 'front', 20)
  const angled = roomGeometry(room).byId.front
  assert.ok(Math.abs(angled.length - 3600) < 2)
  assert.ok(Math.abs(angled.angle - 20) < 0.5)

  // زنجیره‌ی باز و بسته
  let chain = defaultRoom(3000, 3000)
  chain = openRoom(chain)
  assert.equal(chain.closed, false)
  assert.equal(chain.walls.length, 3)
  chain = appendPoint(chain, { x: 0, y: -1500 })
  chain = appendPoint(chain, { x: -1800, y: -1500 })
  chain = closeRoom(chain)
  assert.equal(chain.closed, true)
  assert.equal(chain.points.length, 6)
  assert.equal(chain.walls.length, 6)
  const poly = roomGeometry(chain)
  assert.ok(poly.area > 0)
  // همه‌ی دیوارها طول مثبت دارند و نرمال داخلی واحد است
  poly.walls.forEach((w) => {
    assert.ok(w.length > 100)
    assert.ok(Math.abs(Math.hypot(w.inward.x, w.inward.y) - 1) < 1e-6)
  })
})

test('برخورد دو ماژول در گوشه‌ی دو دیوار مختلف پیدا می‌شود', () => {
  const layout = withSyncedWalls({ ...createDefaultLayout(), placements: [] })
  const base = { moduleId: 'base-cabinet', name: 'B', height: 720, depth: 560, elevation: 0 }
  const clash = {
    ...layout,
    placements: [
      { ...base, id: 'a', wall: 'front', width: 600, offset: 0 },
      { ...base, id: 'b', wall: 'left', width: 600, offset: 0 },
    ],
  }
  assert.equal(crossWallClashes(clash).length, 1)
  const apart = {
    ...layout,
    placements: [
      { ...base, id: 'a', wall: 'front', width: 600, offset: 0 },
      { ...base, id: 'b', wall: 'left', width: 600, offset: 1200 },
    ],
  }
  assert.equal(crossWallClashes(apart).length, 0)
})
