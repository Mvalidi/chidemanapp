// تست‌های واحد منطق برنامه با اجرای مستقیم Node (بدون وابستگی جدید).
// اجرا: npm test  →  node --test tests/
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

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
  DEFAULT_BACK_GROOVE,
  DEFAULT_HANDLE_PROFILE,
  DEFAULT_PROFILE,
  handleProfileOf,
} from '../src/lib/storage.js'
import { createDefaultLayout, validatePlacement, countertopRuns, countertopVisualRuns, plinthSheetRuns, withSyncedWalls, syncLayout, fitReturnCabinetSpans, leftEdge, wallFrame, crossWallClashes, wallBlockedSpans, adjacentSpans, wallCutRects, allFillers, fillerRuns, wallFillers, surfaceTopFor, surfaceApplianceElevation, SURFACE_APPLIANCE_RIM, surfaceRimOf } from '../src/lib/layout.js'
import { roomGeometry, defaultRoom, movePoint, moveWallParallel, wallBandPoints, setWallLength, setWallAngle, addIndependentWall, setIndependentWall, appendPoint, addFreeWall, closeRoom, openRoom, placementCorners, insertPointOnWall, normalizeRoom, pointInPolygon, wallDirectionLabel, projectPointToWall, connectedWalls, resizeAttachedWall, addColumn, updateColumn, removeColumn } from '../src/lib/room.js'
import { jalaliOf, isoOfJalali, jalaliMonthGrid } from '../src/lib/jalali.js'
import { generateParts, sumAreaByMaterial, mergeParts } from '../src/lib/parts.js'
import { buildSheetMap } from '../src/lib/sheets.js'
import { nestParts, aggregateParts, aggregateKey, codesByAggregateKey, bandUsage } from '../src/lib/nesting.js'
import { designChecklist } from '../src/lib/checklist.js'
import { resolveTemplates, applyTemplate, summarize } from '../src/lib/templates.js'
import { buildScene, cameraFor, roomSize, wallSpace } from '../src/lib/scene3d.js'
import { cabinetPieces, createFloor, drawerFrontHeights, floorBands, floorsOf, normalizeFloor } from '../src/lib/cabinet.js'
import { buildExplodedUnit } from '../src/lib/explode3d.js'
import { hardwareMarkers } from '../src/lib/hardware.js'
import { DEFAULT_HARDWARE_RULES } from '../src/lib/hardwareConfig.js'
import { snapEdgeToBounds, yellowSpansAt, verticalSnapLevels, YELLOW_RELEASE_PX } from '../src/lib/snap.js'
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


test('دستگیره‌ی مخفی L درب کابینت زمینی را کوتاه می‌کند و دو نوار MDF اضافه می‌کند', () => {
  const base = {
    id: 'h1',
    moduleId: 'base-cabinet',
    name: 'کابینت زمینی',
    wall: 'front',
    offset: 0,
    elevation: 0,
    width: 600,
    height: 720,
    depth: 560,
    hasFront: true,
    hasBack: true,
  }
  const half = DEFAULT_GAPS.door / 2
  const doorOf = (p) => cabinetPieces(p, 18).pieces.find((pc) => pc.kind === 'front')
  const standard = doorOf(base)
  const hidden = doorOf({ ...base, handleType: 'hidden-l' })
  // درب استاندارد تا لبه‌ی بالای بدنه می‌رود و در حالت مخفی ۳۰ میلی‌متر پایین‌تر می‌ایستد
  assert.equal(Math.round(standard.v[1]), 720 - half)
  assert.equal(Math.round(hidden.v[1]), 690 - half)
  assert.equal(Math.round(standard.v[1] - hidden.v[1]), 30)
  // اعداد از تنظیمات پروژه خوانده می‌شوند
  const custom = cabinetPieces({ ...base, handleType: 'hidden-l' }, 18, DEFAULT_GAPS, { ...DEFAULT_HANDLE_PROFILE, baseDoorReduction: 40 }).pieces.find(
    (pc) => pc.kind === 'front',
  )
  assert.equal(Math.round(custom.v[1]), 680 - half)

  // لیست برش: دو نوار L به قطعات کابینت زمینی اضافه می‌شود
  const layout = sampleLayout()
  layout.placements[0].handleType = 'hidden-l'
  const parts = partsOf(layout)
  const strips = parts.filter((p) => p.moduleName === 'کابینت زمینی ۱' && p.partName.startsWith('دستگیره مخفی L'))
  assert.equal(strips.length, 2)
  const vertical = strips.find((p) => p.partName.includes('عمودی'))
  const horizontal = strips.find((p) => p.partName.includes('افقی'))
  assert.equal(Math.round(vertical.width), DEFAULT_HANDLE_PROFILE.baseHeight)
  assert.equal(Math.round(horizontal.width), DEFAULT_HANDLE_PROFILE.projection)
  assert.equal(Math.round(vertical.length), 600 - 2 * 18)

  // کابینت دوم (بدون handleType) دقیقا مثل قبل می‌ماند و قطعه‌ی دستگیره ندارد
  assert.ok(!parts.some((p) => p.moduleName === 'کابینت زمینی ۲' && p.partName.startsWith('دستگیره مخفی L')))
  // قید هر دو کابینت سر جایش است (جلو + دو قید پشتی، یک ردیف با تعداد ۳)
  const ties1 = parts.find((p) => p.moduleName === 'کابینت زمینی ۱' && p.partName === 'قید')
  const ties2 = parts.find((p) => p.moduleName === 'کابینت زمینی ۲' && p.partName === 'قید')
  assert.equal(ties1.quantity, 3)
  assert.equal(ties2.quantity, 3)
})

test('دستگیره‌ی مخفی در کابینت هوایی لبه‌ی پایین درب را از کف بدنه پایین‌تر می‌آورد و پروفیل L ندارد', () => {
  const wall = {
    id: 'h2',
    moduleId: 'wall-cabinet',
    name: 'کابینت هوایی',
    wall: 'front',
    offset: 0,
    elevation: 1500,
    width: 900,
    height: 720,
    depth: 320,
    hasFront: true,
    hasBack: true,
  }
  const half = DEFAULT_GAPS.door / 2
  const doorOf = (p) => cabinetPieces(p, 18).pieces.find((pc) => pc.kind === 'front')
  const standard = doorOf(wall)
  const hidden = doorOf({ ...wall, handleType: 'hidden-l' })
  assert.equal(Math.round(standard.v[0]), half)
  // لبه‌ی پایین درب ۲۰ میلی‌متر پایین‌تر از کف بدنه می‌آید (منهای نصف درز)
  assert.equal(Math.round(hidden.v[0]), -DEFAULT_HANDLE_PROFILE.wallDoorReduction + half)
  assert.equal(Math.round(standard.v[0] - hidden.v[0]), DEFAULT_HANDLE_PROFILE.wallDoorReduction)
  // لبه‌ی بالای درب تغییر نمی‌کند؛ درب فقط از پایین بلندتر شده است
  assert.equal(Math.round(hidden.v[1]), Math.round(standard.v[1]))
  assert.equal(Math.round(hidden.v[1] - hidden.v[0]), Math.round(standard.v[1] - standard.v[0]) + DEFAULT_HANDLE_PROFILE.wallDoorReduction)

  const layout = sampleLayout()
  layout.placements[2].handleType = 'hidden-l'
  const parts = partsOf(layout)
  assert.ok(!parts.some((p) => p.moduleName === 'کابینت هوایی ۱' && p.partName.startsWith('دستگیره مخفی L')))
  const top = parts.find((p) => p.moduleName === 'کابینت هوایی ۱' && p.partName === 'سقف')
  assert.equal(Math.round(top.width), 320)
})

test('دستگیره‌ی مخفی، دستگیره‌ی روکار را از یراق‌آلات کابینت‌های زمینی و هوایی حذف می‌کند', () => {
  const layout = sampleLayout()
  const rules = DEFAULT_HARDWARE_RULES
  const count = (list, type) => list.filter((m) => m.type === type).length
  const before = hardwareMarkers(layout, 18, rules)
  assert.ok(count(before, 'handle') > 0, 'در حالت استاندارد دستگیره وجود دارد')
  const hingesBefore = count(before, 'hinge')
  const railsBefore = count(before, 'rail')

  // گزینه‌ی پروژه‌ای «همه‌ی دستگیره‌ها مخفی» و اعمالش روی همه‌ی کابینت‌ها
  assert.equal(createDefaultLayout().handleAll, false)
  const hiddenLayout = {
    ...layout,
    handleAll: true,
    placements: layout.placements.map((p) =>
      p.moduleId === 'base-cabinet' || p.moduleId === 'wall-cabinet' ? { ...p, handleType: 'hidden-l' } : p,
    ),
  }
  const after = hardwareMarkers(hiddenLayout, 18, rules)
  assert.equal(count(after, 'handle'), 0, 'دستگیره‌ی روکار حذف می‌شود')
  // بقیه‌ی یراق دست‌نخورده می‌ماند
  assert.equal(count(after, 'hinge'), hingesBefore)
  assert.equal(count(after, 'rail'), railsBefore)

  // فقط کابینت زمینی مخفی: دستگیره‌ی هوایی می‌ماند
  const mixed = {
    ...layout,
    placements: layout.placements.map((p) => (p.moduleId === 'base-cabinet' ? { ...p, handleType: 'hidden-l' } : p)),
  }
  const mixedHandles = hardwareMarkers(mixed, 18, rules).filter((m) => m.type === 'handle')
  assert.ok(mixedHandles.length > 0)
  assert.ok(mixedHandles.every((m) => m.wall === 'front'))
  // گزینه‌ی پروژه‌ای با هم‌گام‌سازی چیدمان (syncLayout) از بین نمی‌رود
  assert.equal(syncLayout(hiddenLayout).handleAll, true)
  assert.equal(syncLayout(hiddenLayout).placements[0].handleType, 'hidden-l')
})

test('پروفیل دستگیره‌ی مخفی در داده‌ی پیش‌فرض هست و با مقادیر امن نرمال می‌شود', () => {
  assert.deepEqual(createDefaultData().handleProfile, DEFAULT_HANDLE_PROFILE)
  assert.deepEqual(handleProfileOf({ baseHeight: '60', projection: 0 }), { ...DEFAULT_HANDLE_PROFILE, baseHeight: 60, projection: 1 })
  assert.deepEqual(handleProfileOf({ baseDoorReduction: 0, wallDoorReduction: 0 }), { ...DEFAULT_HANDLE_PROFILE, baseDoorReduction: 0, wallDoorReduction: 0 })
  assert.deepEqual(handleProfileOf(null), DEFAULT_HANDLE_PROFILE)
  const data = normalizeData({ handleProfile: { baseHeight: 55, thickness: 18 } })
  assert.equal(data.handleProfile.baseHeight, 55)
  assert.equal(data.handleProfile.thickness, 18)
  assert.equal(data.handleProfile.projection, DEFAULT_HANDLE_PROFILE.projection)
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

// مساحت وجه بالایی یک مش (برای بررسی برش‌های صفحه در نمای خام، بدون ایمپورت three)
function topFaceArea(mesh) {
  const pos = mesh.geometry.attributes.position
  let area = 0
  for (let i = 0; i < pos.count; i += 3) {
    const ax = pos.getX(i)
    const ay = pos.getY(i)
    const az = pos.getZ(i)
    const bx = pos.getX(i + 1)
    const by = pos.getY(i + 1)
    const bz = pos.getZ(i + 1)
    const cx = pos.getX(i + 2)
    const cy = pos.getY(i + 2)
    const cz = pos.getZ(i + 2)
    const ux = bx - ax
    const uy = by - ay
    const uz = bz - az
    const vx = cx - ax
    const vy = cy - ay
    const vz = cz - az
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    const len = Math.hypot(nx, ny, nz)
    // فقط مثلث‌های افقی که نرمالشان رو به بالا است (بدنه‌ی صفحه، نه دیواره‌ها)
    if (len > 1 && ny / len > 0.9) area += len / 2
  }
  return area
}

test('نمای خام صفحه: برش ستون و دیوار جلوآمده روی خود ورق اعمال می‌شود', () => {
  // ستون روی دیوار روبه‌رو: صفحه‌ی ۱۲۰۰×۶۰۰ باید ۲۰۰×۲۵۰ از لبه‌ی عقب کنده شود
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  layout.room.columns = [{ id: 'c1', wall: 'front', name: 'ستون', offset: 200, width: 200, depth: 250, elevation: 0, height: 2400 }]
  layout.placements = [
    { id: 'b1', moduleId: 'base-cabinet', name: 'زمینی', wall: 'front', offset: 0, elevation: 0, width: 1200, height: 720, depth: 560, hasFront: true, hasBack: true },
  ]
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { onlyCountertop: true })
  const tops = []
  scene.traverse((obj) => {
    if (obj.isMesh && String(obj.userData.name || '').includes('صفحه')) tops.push(obj)
  })
  assert.equal(tops.length, 1)
  const area = topFaceArea(tops[0])
  assert.ok(Math.abs(area - (1200 * 600 - 200 * 250)) < 5000, `مساحت رویه با کنده‌ی ستون: ${Math.round(area)}`)

  // دیوار جلوآمده: همان صفحه به دو تکه‌ی ۹۰۰ میلی‌متری با عمق ۶۰۰ شکسته می‌شود
  const walled = withSyncedWalls({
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
    placements: [{ id: 'base-a', moduleId: 'base-cabinet', name: 'زمینی', wall: 'left', offset: 0, elevation: 0, width: 3000, height: 720, depth: 600 }],
  })
  const rawScene = buildScene(walled, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { onlyCountertop: true })
  const pieces = []
  rawScene.traverse((obj) => {
    if (obj.isMesh && String(obj.userData.name || '').includes('صفحه')) pieces.push(obj)
  })
  assert.equal(pieces.length, 2)
  const wallArea = pieces.reduce((sum, mesh) => sum + topFaceArea(mesh), 0)
  assert.ok(Math.abs(wallArea - 2 * 900 * 600) < 8000, `مساحت دو تکه: ${Math.round(wallArea)}`)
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
  // کمد دیواری/ایستاده طبقه‌ی کابینتی ندارند؛ قطعه‌ساز کابینت نباید خطا بدهد
  const emptyCabinet = cabinetPieces(wardrobe, 18)
  assert.deepEqual(emptyCabinet.pieces, [])
  assert.equal(emptyCabinet.bottomInset, 0)
  assert.doesNotThrow(() => cabinetPieces({ moduleId: 'tall-cabinet', depth: 600, height: 2100 }, 18))

  const incomplete = { moduleId: 'wall-cabinet', depth: 320, height: 720, floors: [undefined, { id: 'f2' }] }
  const floors = floorsOf(incomplete)
  assert.equal(floors.length, 2)
  assert.ok(floors.every((floor) => floor && typeof floor.mode === 'string'))
  assert.equal(normalizeFloor(null, 320).mode, 'door')
  assert.doesNotThrow(() => floorBands(incomplete, 18))
  assert.doesNotThrow(() => cabinetPieces(incomplete, 18))
})


test('بعد از ویرایش دیوار، طول دیوارها هم‌گام می‌شود و محاسبه‌ها با هندسه‌ی تازه انجام می‌شوند', () => {
  const base = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'back', offset: 950, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true },
    ],
  })
  // همان کاری که کشیدن رأس در ویرایشگر اتاق می‌کند: هندسه عوض می‌شود ولی نقشه‌ی طول‌ها کهنه می‌ماند
  const edited = { ...base, room: movePoint(base.room, 2, { x: 2200, y: 700 }) }
  assert.equal(edited.walls.back, base.walls.back, 'نقشه‌ی طول‌ها پیش از هم‌گام‌سازی کهنه است')
  const synced = syncLayout(edited)
  roomGeometry(synced.room).walls.forEach((w) => {
    assert.equal(synced.walls[w.id], Math.round(w.length), `طول دیوار ${w.id} هم‌گام نشد`)
  })
  assert.notEqual(synced.walls.back, edited.walls.back)
  // صفحه‌ی کابینتی و پاخور هم با همان طول تازه بریده می‌شوند
  const runs = countertopRuns(synced, DEFAULT_COUNTERTOP)
  assert.ok(runs.every((r) => r.left + r.length <= synced.walls[r.wall] + 1))
})

test('چک‌لیست طراحی با کمد ایستاده و کمد دیواری بدون طبقه‌ی کابینتی خطا نمی‌دهد', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'wardrobe', moduleId: 'wardrobe-wall', name: 'کمد دیواری', wall: 'front', offset: 0, elevation: 0, width: 1200, height: 2400, depth: 600, hasFront: true, hasBack: true },
      { id: 'tall', moduleId: 'tall-cabinet', name: 'کمد ایستاده', wall: 'front', offset: 1500, elevation: 0, width: 900, height: 2100, depth: 600, hasFront: true, hasBack: true },
    ],
  })
  assert.doesNotThrow(() => designChecklist(layout, { bodyThickness: 18 }))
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
  const trimmed = countertopRuns(layout, { ...DEFAULT_COUNTERTOP, cornerCutMode: 'trim' })
  assert.ok(trimmed.some((r) => Math.round(r.depthFrom) > 0 && Math.round(r.depth) < 600), 'حالت حذف باید قسمت داخل حجم دیوار را از عمق صفحه حذف کند')
  assert.ok(trimmed.every((r) => r.length > 1 && r.depth > 1))
  assert.equal(plinthSheetRuns(layout, DEFAULT_PLINTH_SHEET).length, 1)
})


test('صفحه‌ی بصری سه‌بعدی روی مانع‌ها پیوسته است و عمق کابینت‌های دو طرف را می‌پوشاند', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'base-left', moduleId: 'base-cabinet', name: 'زمینی چپ', wall: 'left', offset: 0, elevation: 0, width: 880, height: 720, depth: 750 },
      { id: 'base-right', moduleId: 'base-cabinet', name: 'زمینی راست', wall: 'left', offset: 2350, elevation: 0, width: 650, height: 720, depth: 740 },
    ],
  })
  const visual = countertopVisualRuns(layout, DEFAULT_COUNTERTOP).find((run) => run.wall === 'left')
  assert.equal(Math.round(visual.left), 0)
  assert.equal(Math.round(visual.length), 3000)
  assert.equal(Math.round(visual.depth), 750)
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


// هندسه‌ی واقعی پروژه‌ی «تست۱»: اتاق ۳۰۰۰×۳۰۰۰ با برجستگی ۱۸۰ میلی‌متری روی دیوار چپ
// (دیوار ۸/۹/۱۰) و دو کابینت زمینی دو طرف برجستگی.
function pilasterLayout() {
  return withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    room: {
      points: [
        { id: 'p1', x: 0, y: 3000 }, { id: 'p2', x: 3000, y: 3000 }, { id: 'p3', x: 3000, y: 0 }, { id: 'p4', x: 0, y: 0 },
        { id: 'p5', x: 0, y: 750 }, { id: 'p6', x: 180, y: 750 }, { id: 'p7', x: 180, y: 2020 }, { id: 'p8', x: -10, y: 2020 },
      ],
      walls: [
        { id: 'front', from: 0, to: 1, thickness: 100 }, { id: 'back', from: 2, to: 3, thickness: 100 },
        { id: 'right', from: 2, to: 1, thickness: 100 }, { id: 'left', from: 0, to: 3, thickness: 100 },
        { id: 'pilaster-side-a', from: 4, to: 5, thickness: 100 }, { id: 'wall-9', from: 5, to: 6, thickness: 100 },
        { id: 'pilaster-side-b', from: 6, to: 7, thickness: 100 },
      ],
      closed: false,
      flip: false,
    },
    placements: [
      { id: 'base-1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'left', offset: 0, elevation: 0, width: 880, height: 720, depth: 750, hasFront: true, hasBack: true },
      { id: 'base-2', moduleId: 'base-cabinet', name: 'کابینت زمینی ۲', wall: 'left', offset: 2350, elevation: 0, width: 650, height: 720, depth: 740, hasFront: true, hasBack: true },
      { id: 'unit-9', moduleId: 'base-cabinet', name: 'کابینت روی دیوار ۹', wall: 'wall-9', offset: 0, elevation: 0, width: 1270, height: 720, depth: 560, hasFront: true, hasBack: true },
    ],
  })
}

test('شکاف کنج دیوار ۹ با پرکن ۱۰۰ میلی‌متری و پنل برگشتی بسته می‌شود', () => {
  const layout = pilasterLayout()
  const fillers = wallFillers(layout, 'wall-9')
  assert.equal(fillers.length, 2, 'دو شکاف دو طرف یونیت دیوار ۹')
  fillers.forEach((f) => assert.equal(Math.round(f.length), 100))
  // خط جلوی دیوار ۹: ۵۶۰ عمق → پرکن ۱۸ میلی‌متری روی همان خط
  fillers.forEach((f) => {
    assert.equal(Math.round(f.depthTo), 560)
    assert.equal(Math.round(f.depthFrom), 542)
    // پنل برگشتی تا کف اتاق (پشت همسایه) ادامه دارد
    assert.ok(f.returnDepth >= 730)
  })
  // شکاف تکراری از طرف کابینت‌های دیوار چپ ساخته نمی‌شود
  assert.equal(allFillers(layout).length, 2)
  const unit = layout.placements.find((p) => p.id === 'unit-9')
  assert.equal(fillerRuns(layout, unit).length, 2)
  // پرکن‌ها یک‌طرف قبل و یک‌طرف بعد از یونیت هستند
  assert.ok(fillers.some((f) => f.left < 0))
  assert.ok(fillers.some((f) => Math.round(f.left) === 1270))
})

test('کابینت کشیده‌شده‌ی دیوار ۹ تا برگشت‌ها filler و برخورد کاذب ندارد', () => {
  const layout = pilasterLayout()
  layout.placements = layout.placements.map((p) => p.id === 'unit-9' ? { ...p, offset: -100, width: 1470 } : p)
  const unit = layout.placements.find((p) => p.id === 'unit-9')
  assert.equal(validatePlacement(unit, layout, unit.id, { blockedSpans: wallBlockedSpans(layout, unit.wall) }), null)
  assert.equal(wallFillers(layout, 'wall-9').length, 0)
  assert.equal(allFillers(layout).length, 0)
  assert.deepEqual(crossWallClashes(layout), [])

test('عرض کابینت‌های ۳ از طول دیوار ۹ و ضخامت برگشت‌های دو طرف محاسبه می‌شود', () => {
  const layout = pilasterLayout()
  layout.placements = layout.placements.map((p) =>
    p.id === 'unit-9'
      ? [{ ...p, name: 'کابینت زمینی ۳' }, { ...p, id: 'air-9', name: 'کابینت هوایی ۳', moduleId: 'wall-cabinet', depth: 320, elevation: 1450 }]
      : p,
  ).flat()
  layout.room.walls[4].thickness = 80
  layout.room.walls[6].thickness = 120
  const fitted = fitReturnCabinetSpans(layout)
  const targets = fitted.placements.filter((p) => p.name === 'کابینت زمینی ۳' || p.name === 'کابینت هوایی ۳')
  assert.equal(targets.length, 2)
  targets.forEach((p) => {
    assert.equal(p.offset, -80)
    assert.equal(p.width, 1470)
  })
})

test('کابینت زمینی ۳ در اتاق بسته کابینت عادی است و به‌اشتباه کشیده نمی‌شود', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'base-1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'back', offset: 950, elevation: 0, width: 600, height: 720, depth: 560 },
      { id: 'base-2', moduleId: 'base-cabinet', name: 'کابینت زمینی ۲', wall: 'back', offset: 2200, elevation: 0, width: 600, height: 720, depth: 560 },
      { id: 'base-3', moduleId: 'base-cabinet', name: 'کابینت زمینی ۳', wall: 'back', offset: 2800, elevation: 0, width: 600, height: 720, depth: 560 },
    ],
  })
  const fitted = fitReturnCabinetSpans(layout)
  const third = fitted.placements.find((p) => p.id === 'base-3')
  assert.equal(third.offset, 2800)
  assert.equal(third.width, 600)
})

  const parts = partsOf(layout).filter((p) => p.moduleName === 'پرکن کنج')
  assert.equal(parts.length, 0)
})

test('پرکن و پنل برگشتی در لیست قطعات و در سه‌بعدی ساخته می‌شوند', () => {
  const layout = pilasterLayout()
  const parts = partsOf(layout)
  const fillers = parts.filter((p) => p.moduleName === 'پرکن کنج')
  assert.equal(fillers.length, 4, 'دو پرکن + دو پنل برگشتی')
  assert.ok(fillers.filter((p) => p.partName.startsWith('پرکن')).every((p) => p.width === 100))
  assert.ok(fillers.filter((p) => p.partName.startsWith('پنل برگشتی')).every((p) => p.width >= 730))
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const named = []
  scene.traverse((node) => {
    if (node.userData && node.userData.name) named.push(node.userData.name)
  })
  assert.ok(named.includes('پرکن'))
  assert.ok(named.includes('پنل برگشتی'))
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

test('یونیت کنج کور و یونیت فاصله‌دار دیوار مجاور هم بازه‌ی زرد می‌گیرند', () => {
  const base = createDefaultLayout()
  const blind = { id: 'back-blind', name: 'کابینت زمینی ۷', moduleId: 'base-cabinet', wall: 'back', offset: 2400, elevation: 0, width: 600, height: 720, depth: 560, blindCorner: true, blindWidth: 300 }
  const layout = { ...base, placements: [blind] }
  const spans = adjacentSpans(withSyncedWalls(layout), 'left')
  assert.equal(spans.length, 1, 'کنج کور دیوار پشت باید در نمای دیوار چپ هشدار بدهد')
  assert.equal(spans[0].blind, true)
  assert.ok(spans[0].width > 1)

  // همسایه‌ای که از دیوار فاصله دارد ولی تا عمق کابینت‌های این دیوار می‌آید هم هشدار می‌گیرد
  const setback = { ...blind, id: 'back-setback', blindCorner: false, offset: 2300, width: 300 }
  const away = adjacentSpans(withSyncedWalls({ ...base, placements: [setback] }), 'left')
  assert.equal(away.length, 1)
  assert.ok(away[0].depthFrom > 100)
})

test('سینک و گاز رومیزی روی سطح صفحه می‌نشینند و صفحه در محدوده‌ی آن‌ها برش می‌خورد', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'front', offset: 500, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true },
      { id: 'sink1', moduleId: 'sink', name: 'سینک', wall: 'front', offset: 550, elevation: 820, width: 500, height: 200, depth: 500, hasFront: true, hasBack: true },
    ],
  })
  const runs = countertopRuns(layout, DEFAULT_COUNTERTOP)
  const run = runs.find((r) => r.wall === 'front')
  assert.ok(run, 'صفحه‌ی دیوار جلو ساخته شود')
  assert.equal(run.elevation, 820)
  assert.equal(run.holes.length, 1, 'یک برش برای سینک')
  const hole = run.holes[0]
  // حاشیه‌ی نشیمن ۲۰ میلی‌متر از هر طرف
  assert.equal(Math.round(hole.u0), 550 + SURFACE_APPLIANCE_RIM)
  assert.equal(Math.round(hole.u1), 1050 - SURFACE_APPLIANCE_RIM)
  assert.equal(Math.round(hole.w0), SURFACE_APPLIANCE_RIM)
  assert.equal(Math.round(hole.w1), 500 - SURFACE_APPLIANCE_RIM)

  // ارتفاع نصب: لبه‌ی سینک هم‌سطح روی صفحه، بدنه داخل یونیت
  const sink = layout.placements.find((p) => p.id === 'sink1')
  const top = surfaceTopFor(layout, sink, runs)
  assert.equal(top, 858, 'سطح رویی صفحه = 820 + 38')
  const embedded = surfaceApplianceElevation(sink, top)
  assert.equal(Math.round(embedded), 661)
  assert.ok(embedded < run.elevation, 'بدنه به سمت پایین می‌رود، نه بالای صفحه')

  // برش روی ردیف قطعه‌ی صفحه (مختصات قطعه) و روی ورق
  const topRow = partsOf(layout).find((p) => p.material === 'top')
  assert.ok(topRow.holes && topRow.holes.length === 1)
  const local = topRow.holes[0]
  assert.equal(Math.round(local.x1 - local.x0), 500 - 2 * SURFACE_APPLIANCE_RIM)
  assert.equal(Math.round(local.y1 - local.y0), 500 - 2 * SURFACE_APPLIANCE_RIM)

  // سه‌بعدی: صفحه به‌صورت یک مش با حفره ساخته می‌شود
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  let holes = 0
  scene.traverse((node) => {
    if (node.userData && node.userData.name === 'صفحه کابینت') {
      const shapes = node.geometry && node.geometry.parameters && node.geometry.parameters.shapes
      if (shapes) holes += (shapes.holes || []).length
    }
  })
  assert.equal(holes, 1)
})

test('حاشیه‌ی نشیمن سینک/گاز در مشخصات ماژول قابل تغییر است و پیش‌فرض ۲۰ می‌ماند', () => {
  const base = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'front', offset: 500, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true },
      { id: 'hob1', moduleId: 'countertop-stove', name: 'گاز رومیزی', wall: 'front', offset: 550, elevation: 820, width: 500, height: 120, depth: 500, hasFront: true, hasBack: true },
    ],
  })
  const holeOf = (layout) => countertopRuns(layout, DEFAULT_COUNTERTOP).find((r) => r.wall === 'front').holes[0]
  // بدون مقدار ذخیره‌شده: همان پیش‌فرض ۲۰ از هر طرف
  const plain = holeOf(base)
  assert.equal(Math.round(plain.u1 - plain.u0), 500 - 2 * SURFACE_APPLIANCE_RIM)
  assert.equal(Math.round(plain.w1 - plain.w0), 500 - 2 * SURFACE_APPLIANCE_RIM)
  // با مقدار ۳۰ در مشخصات ماژول، برش کوچک‌تر می‌شود
  const custom = { ...base, placements: base.placements.map((p) => (p.id === 'hob1' ? { ...p, surfaceRim: 30 } : p)) }
  const hole = holeOf(custom)
  assert.equal(Math.round(hole.u1 - hole.u0), 500 - 60)
  assert.equal(Math.round(hole.w1 - hole.w0), 500 - 60)
  // مقدار بزرگ‌تر از نصف کوچک‌ترین بُعد، تا مرز از بین نرفتن برش محدود می‌شود
  assert.equal(surfaceRimOf({ width: 40, depth: 40, surfaceRim: 100 }), 19)
  assert.equal(surfaceRimOf({ width: 800, depth: 500 }), SURFACE_APPLIANCE_RIM)
})

test('نمای خام صفحه: در سه‌بعدی فقط صفحه‌کابینتی با برش‌هایش ساخته می‌شود', () => {
  const layout = withSyncedWalls({
    ...createDefaultLayout({ roomHeight: 2700, plinth: 100 }),
    placements: [
      { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'front', offset: 500, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true },
      { id: 'sink1', moduleId: 'sink', name: 'سینک', wall: 'front', offset: 550, elevation: 820, width: 500, height: 200, depth: 500, hasFront: true, hasBack: true },
    ],
  })
  const sheetOnly = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { onlyCountertop: true })
  let sheets = 0
  let placements = 0
  sheetOnly.traverse((node) => {
    if (!node.isMesh) return
    if (node.userData && node.userData.name === 'صفحه کابینت') sheets += 1
    if (node.userData && node.userData.placementId) placements += 1
  })
  assert.ok(sheets >= 1, 'صفحه‌ی کابینتی باید ساخته شود')
  assert.equal(placements, 0, 'در نمای خام هیچ ماژولی رسم نمی‌شود')
  // برش سینک روی ردیف قطعه برای نمای ۲بعدی هم ثبت شده است
  const topRow = partsOf(layout).find((p) => p.material === 'top')
  assert.equal(topRow.cuts.length, 1)
  assert.equal(topRow.cuts[0].kind, 'hole')
})

test('مغناطیس مرز زرد: مماس می‌چسبد و با ادامه‌ی درگ آزاد می‌شود', () => {
  const spans = [{ id: 'a', base: 100, height: 720, x: 1000, width: 300 }]
  // فقط بازه‌ی هم‌ارتفاع مغناطیس می‌شود
  assert.equal(yellowSpansAt(spans, 100, 820).length, 1)
  assert.equal(yellowSpansAt(spans, 1450, 2170).length, 0)

  const opts = { threshold: 10, release: YELLOW_RELEASE_PX * 5 } // release = 200mm
  // نزدیک مرز از سمت چپ → دقیقاً مماس
  assert.equal(snapEdgeToBounds(995, 400, [1000], 'right', opts), 1000)
  // کمی داخل زرد → هنوز روی مرز قفل است (مقاومت)
  assert.equal(snapEdgeToBounds(1100, 400, [1000], 'right', opts), 1000)
  // ادامه‌ی درگ بیشتر از فاصله‌ی رهاشدن → داخل زرد آزاد است
  assert.equal(snapEdgeToBounds(1250, 400, [1000], 'right', opts), 1250)
  // لبه‌ی چپ: مرز انتهای زرد (۱۳۰۰) و حرکت به سمت چپ
  assert.equal(snapEdgeToBounds(1310, 2000, [1300], 'left', opts), 1300)
  assert.equal(snapEdgeToBounds(1200, 2000, [1300], 'left', opts), 1300)
  assert.equal(snapEdgeToBounds(1050, 2000, [1300], 'left', opts), 1050)
  // ماژولی که از قبل داخل زرد است قفل نمی‌شود و آزادانه جابه‌جا می‌شود
  assert.equal(snapEdgeToBounds(1200, 1150, [1000], 'right', opts), 1200)
  // Alt (threshold/release صفر) هیچ چسبیدنی نمی‌سازد
  assert.equal(snapEdgeToBounds(1100, 400, [1000], 'right', { threshold: 0, release: 0 }), 1100)
})

test('تغییر ارتفاع با موس: تراز همسایه/سقف/کف مغناطیسی است و با ادامه‌ی درگ آزاد می‌شود', () => {
  const levels = verticalSnapLevels([{ bottom: 150.2, top: 870.4 }], { floor: 150.2, ceiling: 2700 })
  // ترازها گرد و بدون تکرار
  assert.deepEqual(levels.tops, [870, 2700])
  assert.deepEqual(levels.bottoms, [150])

  const opts = { threshold: 10, release: 50 }
  // لبه‌ی بالا: نزدیک تراز همسایه (۸۷۰) → قفل
  assert.equal(snapEdgeToBounds(862, 720, levels.tops, 'right', opts), 870)
  // کمی از تراز گذشته و در محدوده‌ی مقاومت → هنوز روی همان تراز
  assert.equal(snapEdgeToBounds(900, 720, levels.tops, 'right', opts), 870)
  // ادامه‌ی درگ بیرون از محدوده → ارتفاع آزادانه بیشتر می‌شود
  assert.equal(snapEdgeToBounds(950, 720, levels.tops, 'right', opts), 950)
  // لبه‌ی بالا نزدیک سقف → قفل روی سقف
  assert.equal(snapEdgeToBounds(2694, 720, levels.tops, 'right', opts), 2700)
  // لبه‌ی پایین: کاهش ارتفاع تا تراز کف → قفل
  assert.equal(snapEdgeToBounds(158, 720, levels.bottoms, 'left', opts), 150)
  assert.equal(snapEdgeToBounds(80, 720, levels.bottoms, 'left', opts), 80)
  // Alt (threshold/release صفر) هیچ چسبیدنی نمی‌سازد
  assert.equal(snapEdgeToBounds(900, 720, levels.tops, 'right', { threshold: 0, release: 0 }), 900)
  // باند واقعی کامپوننت (۱۲px ≈ ۴۸mm روی زوم رایج): تا حوالی تراز همسایه قفل، خروج ≈۲۸mm
  assert.equal(snapEdgeToBounds(770, 720, [800], 'right', { threshold: 48, release: 28 }), 800)
  assert.equal(snapEdgeToBounds(820, 720, [800], 'right', { threshold: 48, release: 28 }), 800)
  assert.equal(snapEdgeToBounds(850, 720, [800], 'right', { threshold: 48, release: 28 }), 850)
  // همسایه‌های مماس (نه هم‌پوشان) هم تراز می‌سازند و روی ترازشان قفل می‌شود
  const adj = verticalSnapLevels([{ bottom: 0, top: 720 }], { floor: 0, ceiling: 2700 })
  assert.equal(snapEdgeToBounds(700, 720, adj.tops, 'left', { threshold: 48, release: 28 }), 720)
  // بدون همسایه هم کف/سقف معتبر به‌عنوان تراز باقی می‌مانند
  assert.deepEqual(verticalSnapLevels([], { floor: 0, ceiling: 2400 }), { tops: [2400], bottoms: [0] })
})

test('شیار ورق پشت: روی بغل‌ها و کف، ابعاد ورق پشت و دیده‌شدن در سه‌بعدی', () => {
  const layout = sampleLayout()
  const parts = partsOf(layout)
  const groove = { at: 20, width: 3, depth: 8 }
  // بغل سمت چپ و راست و کف: شیار ۲۰ میلی از لبه‌ی عقب
  assert.deepEqual(parts.find((p) => p.sourceId === 'p1' && p.partName === 'بغل سمت چپ').grooves, [groove])
  assert.deepEqual(parts.find((p) => p.sourceId === 'p1' && p.partName === 'بغل سمت راست').grooves, [groove])
  assert.deepEqual(parts.find((p) => p.sourceId === 'p1' && p.partName === 'کف').grooves, [groove])
  // سقف کابینت هوایی شیار ندارد
  assert.equal(parts.find((p) => p.sourceId === 'p3' && p.partName === 'سقف').grooves, undefined)

  // ورق پشت ۸ میلی داخل هر بغل و ۸ میلی داخل کف می‌نشیند
  const backBase = parts.find((p) => p.sourceId === 'p1' && p.partName === 'پشت')
  assert.equal(Math.round(backBase.length), 600 - 2 * 18 + 2 * 8)
  assert.equal(Math.round(backBase.width), 720 - 18 + 8)
  const backWall = parts.find((p) => p.sourceId === 'p3' && p.partName === 'پشت')
  assert.equal(Math.round(backWall.length), 900 - 2 * 18 + 2 * 8)
  assert.equal(Math.round(backWall.width), 720 - 2 * 18 + 8)

  // خاموش کردن شیار: ردیف بدون شیار و ورق پشت بدون اضافه
  const plain = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, { ...DEFAULT_BACK_GROOVE, enabled: false })
  assert.equal(plain.find((p) => p.sourceId === 'p1' && p.partName === 'بغل سمت چپ').grooves, undefined)
  assert.equal(Math.round(plain.find((p) => p.sourceId === 'p1' && p.partName === 'پشت').length), 600 - 2 * 18)

  // سه‌بعدی: بغل و کف هر کدام یک قطعه‌ی واحد با شیار کنده‌شده (نه چند تکه/برش) و ضخامت پشت ۳ میلی
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { backGroove: DEFAULT_BACK_GROOVE })
  const names = []
  let sideMesh = null
  let backDepth = 0
  scene.traverse((o) => {
    const name = (o.userData && o.userData.name) || ''
    if (name.includes('شیار')) names.push(name)
    if (o.isMesh && name === 'کابینت زمینی ۱ · بغل چپ') sideMesh = o
    if (name === 'کابینت زمینی ۱ · پشت' && o.geometry && o.geometry.parameters && Number(o.geometry.parameters.depth) > 0) backDepth = o.geometry.parameters.depth
  })
  assert.deepEqual(names, [], `هیچ قطعه‌ی جدایی برای شیار نباید ساخته شود: ${names.join(' | ')}`)
  assert.ok(sideMesh, 'بغل چپ باید یک قطعه‌ی واحد باشد')
  // مقطع بغل ۸ میلی روی وجه داخلی (x = ۹ − ۸ = ۱) کنده شده، پس شیار دیده می‌شود ولی پنل بریده نیست
  const pos = sideMesh.geometry.attributes.position
  let grooveBottom = false
  let maxX = -Infinity
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i)
    maxX = Math.max(maxX, x)
    if (Math.abs(x - 1) < 0.01) grooveBottom = true
  }
  assert.ok(grooveBottom, 'کف شیار روی وجه داخلی بغل باید در مقطع باشد')
  assert.ok(Math.abs(maxX - 9) < 0.01, 'وجه داخلی بغل باید سر جایش (۹) بماند')
  assert.equal(Math.round(backDepth), 3)
})

test('نقشه‌ی انفجاری: تکه‌های شیار بغل/کف یک قطعه‌ی واحد می‌مانند', () => {
  const layout = sampleLayout()
  const unit = buildExplodedUnit(layout, layout.placements[0], {
    thickness: 18,
    gaps: DEFAULT_GAPS,
    ties: DEFAULT_TIES,
    backGroove: DEFAULT_BACK_GROOVE,
  })
  const names = unit.parts.map((p) => p.name)
  assert.equal(names.filter((n) => n === 'کابینت زمینی ۱ · بغل چپ').length, 1, names.join(' | '))
  assert.equal(names.filter((n) => n === 'کابینت زمینی ۱ · کف').length, 1, names.join(' | '))
  assert.ok(!names.some((n) => n.includes('شیار')), names.join(' | '))
  // سه تکه‌ی بغل (بیرون + عقب/جلوی شیار) در یک دسته با سه جسم می‌آیند
  assert.equal(unit.parts.find((p) => p.name === 'کابینت زمینی ۱ · بغل چپ').count, 1)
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


test('طول برگشت متصل به دیوار اصلی چپ آزادانه تغییر می‌کند', () => {
  const backup = JSON.parse(fs.readFileSync('/Users/mvalidi/Desktop/cabinet-backup.json', 'utf8'))
  const room = normalizeRoom(backup.data.projects[0].layout)
  const changed = setWallLength(room, 'wmxhevhf9e', 500)
  const geo = roomGeometry(changed)
  assert.equal(Math.round(geo.byId.wmxhevhf9e.length), 500)
  assert.ok(Math.abs(geo.byId.wmxhevhf9e.to.x) < 1)
  assert.equal(Math.round(geo.byId.wmxhevhf9e.to.y), 2486)
  assert.equal(changed.points[changed.walls.find((w) => w.id === 'wmxhevaelc').to].y, 2020)
})

test('تغییر طول دیوار اضافه‌شده با انتخاب هر دیوار متصل انجام می‌شود', () => {
  const room = {
    points: [
      { id: 'a', x: 0, y: 0 }, { id: 'b', x: 1000, y: 0 }, { id: 'c', x: 1000, y: 500 }, { id: 'd', x: 0, y: 500 },
    ],
    walls: [
      { id: 'main-a', from: 0, to: 1, thickness: 100 },
      { id: 'extra', from: 1, to: 2, thickness: 100 },
      { id: 'main-b', from: 2, to: 3, thickness: 100 },
    ],
    closed: false,
    flip: false,
  }
  const links = connectedWalls(room, 'extra')
  assert.deepEqual(links.map((link) => link.wallId), ['main-a', 'main-b'])
  const moved = resizeAttachedWall(room, 'extra', 700, 'main-b')
  assert.equal(Math.round(roomGeometry(moved).byId.extra.length), 700)
  assert.equal(Math.round(roomGeometry(moved).byId['main-a'].length), 1000)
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


test('ستون روی دیوار ذخیره، جابه‌جا و حذف می‌شود و مانع placement نیست', () => {
  let room = defaultRoom(3000, 3000)
  room = addColumn(room, 'front', { offset: 900, width: 300, depth: 250, elevation: 0, height: 1200 })
  assert.equal(room.columns.length, 1)
  assert.equal(room.columns[0].wall, 'front')
  assert.equal(room.columns[0].width, 300)
  room = updateColumn(room, room.columns[0].id, { offset: 1200, height: 1500 })
  assert.equal(room.columns[0].offset, 1200)
  assert.equal(room.columns[0].height, 1500)
  room = removeColumn(room, room.columns[0].id)
  assert.equal(room.columns.length, 0)
})

test('ستون فقط در برخورد ارتفاعی و عمقی، بازه‌ی برش را کم می‌کند', () => {
  const layout = { ...createDefaultLayout(), room: { ...defaultRoom(3000, 3000), columns: [{ id: 'column-1', wall: 'front', offset: 1000, width: 300, depth: 250, elevation: 0, height: 1200 }] } }
  const low = wallCutRects(layout, 'front', 0, 3000, 0, 600, { v0: 0, v1: 720 })
  assert.deepEqual(low.map((rect) => [Math.round(rect.u0), Math.round(rect.u1), Math.round(rect.w0), Math.round(rect.w1)]), [[0, 1000, 0, 600], [1300, 3000, 0, 600], [1000, 1300, 250, 600]])
  const high = wallCutRects(layout, 'front', 0, 3000, 0, 600, { v0: 1800, v1: 2500 })
  assert.deepEqual(high.map((rect) => [Math.round(rect.u0), Math.round(rect.u1)]), [[0, 3000]])
  const behind = wallCutRects(layout, 'front', 0, 3000, 300, 600, { v0: 0, v1: 720 })
  assert.deepEqual(behind.map((rect) => [Math.round(rect.u0), Math.round(rect.u1)]), [[0, 3000]])
})

test('ستون قطعه‌ی کارگاهی را چندتکه نمی‌کند و فقط دوربرش روی همان قطعه ثبت می‌شود', () => {
  const layout = sampleLayout()
  layout.room = {
    ...defaultRoom(3000, 3000),
    columns: [{ id: 'col-1', wall: 'front', offset: 300, width: 200, depth: 200, elevation: 0, height: 2200 }],
  }
  // هندسه‌ی مشترک: بدون ستون یک بازه، با ستون چند بازه (برای سه‌بعدی و برش سازه‌ای)
  assert.equal(wallCutRects(layout, 'front', 0, 600, 0, 560, { v0: 0, v1: 720, ignoreColumns: true }).length, 1)
  assert.ok(wallCutRects(layout, 'front', 0, 600, 0, 560, { v0: 0, v1: 720 }).length > 1)

  // لیست قطعات: کف و پشت همان کابینت یک ردیف با ابعاد کامل می‌مانند
  const parts = partsOf(layout).filter((p) => p.sourceId === 'p1')
  const floors = parts.filter((p) => p.partName === 'کف')
  assert.equal(floors.length, 1)
  assert.equal(Math.round(floors[0].length), 564)
  assert.equal(Math.round(floors[0].width), 560)
  assert.equal(floors[0].notches.length, 1)
  assert.equal(Math.round(floors[0].notches[0].from), 282)
  assert.equal(Math.round(floors[0].notches[0].to), 482)
  assert.equal(parts.filter((p) => p.partName === 'پشت').length, 1)
  assert.equal(parts.filter((p) => p.partName === 'بغل سمت چپ').length, 1)
  // صفحه‌ی کابینتی هم یک قطعه می‌ماند
  const tops = partsOf(layout).filter((p) => p.material === 'top')
  assert.equal(tops.length, 1)
  assert.equal(Math.round(tops[0].length), 1200)
})

test('همگام‌سازی قطعات، ردیف هم‌ابعاد قبلی را برای حفظ تنظیمات دستی انتخاب می‌کند', () => {
  const layout = sampleLayout()
  const fresh = partsOf(layout)
  const floor = fresh.find((p) => p.partName === 'کف')
  const prev = [
    { id: 'old-left', sourceId: 'p1', partName: 'کف', length: 272, width: 360, material: 'body', edges: 'B' },
    { id: 'old-full', sourceId: 'p1', partName: 'کف', length: floor.length, width: floor.width, material: 'body', edges: 'T' },
  ]
  const merged = mergeParts(prev, fresh)
  const mergedFloor = merged.find((p) => p.sourceId === 'p1' && p.partName === 'کف')
  assert.equal(mergedFloor.id, 'old-full')
  assert.equal(mergedFloor.edges, 'T')
  // ردیف اضافی قبلی حذف می‌شود
  assert.equal(merged.filter((p) => p.sourceId === 'p1' && p.partName === 'کف').length, 1)
})
