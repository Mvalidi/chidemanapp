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
  DEFAULT_CROWN_PROFILE,
  DEFAULT_PLINTH_PROFILE,
  profileSettingOf,
  DEFAULT_CLASSIC_STYLE,
  classicStyleOf,
  DEFAULT_GAPS,
  DEFAULT_TIES,
  DEFAULT_BACK_GROOVE,
  DEFAULT_HANDLE_PROFILE,
  DEFAULT_FRAME_PROFILE,
  DEFAULT_PROFILE,
  handleProfileOf,
  frameProfileOf,
  dehydrateImages,
  hydrateImages,
  packImageId,
} from '../src/lib/storage.js'
import { createDefaultLayout, validatePlacement, countertopRuns, countertopVisualRuns, plinthSheetRuns, plinthProfileRuns, withSyncedWalls, KICK_SETBACK, syncLayout, fitReturnCabinetSpans, leftEdge, wallFrame, crossWallClashes, wallBlockedSpans, adjacentSpans, wallCutRects, allFillers, fillerRuns, wallFillers, surfaceTopFor, surfaceApplianceElevation, SURFACE_APPLIANCE_RIM, surfaceRimOf, hasFridgeFrame, hasTopPanel, hasBottomPanel, hasBackSheet, boxPanels, boxInsertShape, boxInsertShapes, towerCompartments, towerCountertopSpans, isTowerBox, TOWER_BOX_IDS, TOWER_DEPTH_CUTOFF, TOWER_SPLIT_DEFAULT, SIDELESS_BOX_SIDE_STRIP, SIDELESS_BOX_SIDE_THICKNESS, isExtraPanel, EXTRA_PANEL_IDS, EXTRA_PANEL_THICKNESS, isBuiltModule, isCoffeeBar, coffeeBarSpans } from '../src/lib/layout.js'
import { roomGeometry, defaultRoom, movePoint, moveWallParallel, wallBandPoints, setWallLength, setWallAngle, addIndependentWall, setIndependentWall, appendPoint, addFreeWall, closeRoom, openRoom, placementCorners, insertPointOnWall, normalizeRoom, pointInPolygon, wallDirectionLabel, projectPointToWall, connectedWalls, resizeAttachedWall, addColumn, updateColumn, removeColumn } from '../src/lib/room.js'
import { jalaliOf, isoOfJalali, jalaliMonthGrid } from '../src/lib/jalali.js'
import { generateParts, sumAreaByMaterial, mergeParts, profileMeters, doorCncMeters } from '../src/lib/parts.js'
import { PROFILE_SHAPES, profileShape, profileShapeOf, profileOutline, PROJECT_STYLES, styleOf, styleConfigFor, defaultShapeId } from '../src/lib/profiles.js'
import { DOOR_DECORS, DEFAULT_DOOR_DECOR, doorDecorParts, doorDecorRows, doorDecorText } from '../src/lib/classicDoor.js'
import { estimateRows } from '../src/lib/estimate.js'
import { buildSheetMap } from '../src/lib/sheets.js'
import { fridgeFrameGeometry, fridgeFrameOutlines, fridgeFrameReturns, fridgeFramePieces, fridgeFrameCleats, FRIDGE_FRAME_TITLE, FRIDGE_FRAME_MITER, FRIDGE_FRAME_CLEAT_TITLE } from '../src/lib/fridgeFrame.js'
import { nestParts, verifyNest, aggregateParts, aggregateKey, codesByAggregateKey, bandUsage, bandMeters } from '../src/lib/nesting.js'
import { designChecklist } from '../src/lib/checklist.js'
import { resolveTemplates, applyTemplate, summarize } from '../src/lib/templates.js'
import { buildScene, cameraFor, roomSize, wallSpace } from '../src/lib/scene3d.js'
import { WOOD_PRESETS, WOOD_SLOTS, WOOD_TILE_MM, paintWoodPreset, woodColorKey, woodOf, woodRefLabel, woodSwatchUrl } from '../src/lib/woodTextures.js'
import { cabinetPieces, cabinetPartRows, createFloor, drawerFrontHeights, floorBands, floorsOf, normalizeFloor, isCabinetModule, createCoffeeFloors, coffeeNicheSpace, coffeeInsertShapes, coffeeNicheFloorIndex, shelfSpaceHeights, shelfPositions, shelfHeightMode } from '../src/lib/cabinet.js'
import { MODULES, boxInsertOptions } from '../src/lib/modules.js'
import { buildExplodedUnit } from '../src/lib/explode3d.js'
import { hardwareMarkers } from '../src/lib/hardware.js'
import { partStates, revertPart, reviewParts, flaggedRows } from '../src/lib/review.js'
import { controlSummaryCsvRows, nestDxf } from '../src/lib/cutListExport.js'
import { QR_MAX_BYTES, qrCapacity, qrMatrix, qrSvg, readQr } from '../src/lib/qr.js'
import { SPIN_VIDEO_TYPES, pickSpinVideoMime, spinQualityFor, spinVideoExt } from '../src/lib/spinVideo.js'
import { DEFAULT_HARDWARE_RULES } from '../src/lib/hardwareConfig.js'
import { snapEdgeToBounds, yellowSpansAt, verticalSnapLevels, YELLOW_RELEASE_PX } from '../src/lib/snap.js'
import { fitLabel } from '../src/lib/format.js'
import { layoutWallLabels } from '../src/lib/roomLabels.js'
import { spreadLabels } from '../src/lib/dimLabels.js'
import { sceneToDae } from '../src/lib/exportDae.js'
import {
  buildSketchupModel,
  sketchupModelJson,
  parseSketchupEdits,
  applySketchupEdits,
  removeCustomGeometry,
  customGeometryUnits,
  repairLegacyCustomGrooves,
  hasCustomGeometry,
  frontProjection,
  normalizeColor,
  SKETCHUP_FORMAT,
  SKETCHUP_EDITS_FORMAT,
} from '../src/lib/sketchupBridge.js'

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
  assert.equal(templates.length, 20)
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
  assert.deepEqual(custom, [120, 200, 380])
  // دستی بیشتر از فضا: عدد کاربر خودکار کوچک نمی‌شود؛ تا سقف مجاز (جای بقیه) پذیرفته و
  // کشوی پایینی دقیقاً باقیمانده می‌شود
  const big = drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 2, drawerHeights: [500, 700] }, 700, 2)
  assert.deepEqual(big, [500, 200])
  const over = drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 3, drawerHeights: [600, 600, 600] }, 700, 3)
  assert.deepEqual(over, [580, 60, 60])
  assert.equal(over.reduce((a, b) => a + b, 0), 700)
  // کم‌ترین ارتفاع مجاز رعایت می‌شود
  const tiny = drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 2, drawerHeights: [10, 10] }, 700, 2)
  assert.equal(tiny.reduce((a, b) => a + b, 0), 700)
  assert.ok(tiny.every((h) => h >= 60))
  // ورودی خالی = تقسیم مساوی
  assert.deepEqual(drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 2, drawerHeights: [] }, 700, 2), [350, 350])
  // یک کشو: همیشه کل فضای طبقه
  assert.deepEqual(drawerFrontHeights({ drawerHeightMode: 'custom', drawerCount: 1, drawerHeights: [10] }, 700, 1), [700])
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


test('طول برگشت متصل به دیوار اصلی چپ آزادانه تغییر می‌کند', (t) => {
  const backupPath = '/Users/mvalidi/Desktop/cabinet-backup.json'
  if (!fs.existsSync(backupPath)) return t.skip('فایل بکاپ محلی روی این سیستم نیست')
  const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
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

// ---------------------------------------------------------------- باکس یخچال با قاب
// چیدمان نمونه: «باکس یخچال» ساده (f0) و «باکس یخچال با قاب» (f1) با ابعاد یکسان ۶۰۰×۱۸۰۰×۶۰۰
function fridgeLayout() {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  layout.placements = [
    { id: 'f0', moduleId: 'fridge-box', name: 'باکس یخچال', wall: 'front', offset: 0, elevation: 0, width: 600, height: 1800, depth: 600, hasFront: false, hasBack: false },
    { id: 'f1', moduleId: 'fridge-box-frame', name: 'باکس یخچال با قاب', wall: 'front', offset: 900, elevation: 0, width: 600, height: 1800, depth: 600, hasFront: false, hasBack: false },
  ]
  return layout
}

test('قاب یخچال: هندسه و سه قطعه از پروفیل پیش‌فرض (نوار ۵۰ = ۳۴ اورلب + ۱۶ بیرون‌زدگی)', () => {
  const g = fridgeFrameGeometry(600, 1800, DEFAULT_FRAME_PROFILE)
  assert.equal(g.width, 50)
  assert.equal(g.overlap, 34) // ۱۶ سرِ مهار داخلی + ۱۸ ضخامت ورق بدنه
  assert.equal(g.protrusion, 16)
  assert.equal(g.thickness, 16)
  assert.equal(g.outerWidth, 632) // ۶۰۰ + ۲×۱۶
  assert.equal(g.outerHeight, 1816) // 1800 + ۱۶
  assert.equal(g.innerWidth, 532) // ۶۳۲ − ۲×۵۰ = دهانه‌ی داخلی مهارها (۶۰۰ − ۲×۳۴)
  assert.equal(g.innerHeight, 1766) // ۱۸۱۶ − ۵۰ = لبه‌ی داخلی مهار بالای باکس
  assert.equal(g.miter, 45)

  const pieces = fridgeFramePieces(600, 1800, DEFAULT_FRAME_PROFILE)
  assert.deepEqual(pieces.map((p) => p.side), ['left', 'top', 'right'])
  // چپ و راست: یک سر فارسی‌بر، طول = ارتفاع باکس + بیرون‌زدگی، عرض = عرض نوار قاب
  pieces
    .filter((p) => p.side !== 'top')
    .forEach((p) => {
      assert.equal(p.length, 1816)
      assert.equal(p.width, 50)
      assert.equal(p.miter, FRIDGE_FRAME_MITER)
      assert.equal(p.miterAt, 1766) // برش ۴۵° در ۵۰mm انتهایی
      assert.ok(p.partName.includes('Miter 45°'))
    })
  // بالا: دو سر فارسی‌بر، طول = عرض باکس + ۲×بیرون‌زدگی
  const top = pieces.find((p) => p.side === 'top')
  assert.equal(top.length, 632)
  assert.equal(top.width, 50)
  assert.equal(top.miterAt, 50)
  assert.deepEqual(top.miterSides, ['left', 'right'])

  // پروفیل دلخواه: عرض ۱۸۰ و اورلب ۶۰ → بیرون‌زدگی ۱۲۰ و همه‌ی ابعاد خودکار عوض می‌شوند
  const custom = fridgeFramePieces(900, 2000, { width: 180, overlap: 60, thickness: 18 })
  assert.equal(custom[0].length, 2000 + 120)
  assert.equal(custom[1].length, 900 + 2 * 120)
  assert.equal(custom[0].width, 180)
  assert.ok(custom[0].partName.includes('MDF 18mm'))
})

test('مهار داخلی قاب یخچال: سه نوار روی وجه داخلی بغل‌ها و سقف با ۱۰۰ اورلب + ۵۰ بیرون‌زدگی', () => {
  const c = fridgeFrameCleats(600, 1800, 600, DEFAULT_FRAME_PROFILE, 18)
  // عمق هر تکه ۱۰۰ میلی‌متر داخل باکس (اورلب روی بدنه) + ۵۰ میلی‌متر بیرون از لبه‌ی جلوی باکس
  assert.deepEqual(c.cleatDepth, { from: 500, to: 650 })
  assert.deepEqual(
    c.cleats.map((k) => [k.side, k.from, k.to]),
    [
      ['left', 500, 650],
      ['top', 500, 650],
      ['right', 500, 650],
    ],
  )
  // مقاطع روی وجه داخلی ورق بدنه (۱۸) با ضخامت ۱۶؛ لبه‌ی بیرونی بلندتر است (۱۷۸۲ در برابر ۱۷۶۶)
  assert.deepEqual(c.cleats[0].polygon, [[18, 0], [34, 0], [34, 1766], [18, 1782]])
  assert.deepEqual(c.cleats[1].polygon, [[18, 1782], [34, 1766], [566, 1766], [582, 1782]])
  assert.deepEqual(c.cleats[2].polygon, [[566, 0], [582, 0], [582, 1782], [566, 1766]])
  // ابعاد برش: کنارها ۱۷۸۲ (ارتفاع باکس − ضخامت سقف)، بالا ۵۶۴ (بین دو بغل)، عرض ۱۵۰ = عمق، هر سه Miter 45°
  assert.deepEqual(
    c.pieces.map((k) => [k.side, k.length, k.width, k.miterAt]),
    [
      ['left', 1782, 150, 1766],
      ['top', 564, 150, 16],
      ['right', 1782, 150, 1766],
    ],
  )
  assert.ok(c.pieces.every((k) => k.partName.includes('قاب یخچال') && k.partName.includes('مهار داخلی')))
  assert.ok(c.pieces.every((k) => k.partName.includes('Miter 45°') && k.partName.includes('MDF 16mm')))
  // باکس خیلی کوچک یا ضخامت ورق صفر: هندسه‌ی نامعتبر ساخته نمی‌شود
  assert.equal(fridgeFrameCleats(60, 80, 600, DEFAULT_FRAME_PROFILE, 18).cleats.length, 0)
  assert.equal(fridgeFrameCleats(600, 1800, 600, DEFAULT_FRAME_PROFILE, 0).cleats.length, 0)
  // ضخامت ورق بدنه‌ی دیگر (۲۵): تکه‌ها به همان وجه داخلی می‌چسبند
  assert.deepEqual(fridgeFrameCleats(600, 1800, 600, DEFAULT_FRAME_PROFILE, 25).cleats[0].polygon, [
    [25, 0],
    [41, 0],
    [41, 1759],
    [25, 1775],
  ])
})

test('باکس یخچال با قاب: بدنه همان باکس یخچال است و قاب سه ردیف جدا با عنوان قاب یخچال می‌آید', () => {
  const layout = fridgeLayout()
  const parts = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES)
  const plain = parts.filter((p) => p.sourceId === 'f0')
  const framed = parts.filter((p) => p.sourceId === 'f1')
  const frameRows = framed.filter((p) => p.partName.startsWith(FRIDGE_FRAME_TITLE) && p.partName.includes('ضلع'))
  const cleatRows = framed.filter((p) => p.partName.startsWith(FRIDGE_FRAME_TITLE) && p.partName.includes(FRIDGE_FRAME_CLEAT_TITLE))
  const bodyRows = framed.filter((p) => !p.partName.startsWith(FRIDGE_FRAME_TITLE))

  // باکس یخچال فعلی: بغل چپ، بغل راست، سقف — بدون کف، پشت و طبقه؛ نه قاب
  const expectedBody = ['بغل سمت چپ', 'بغل سمت راست', 'سقف'].sort()
  assert.deepEqual(plain.map((p) => p.partName).sort(), expectedBody)
  assert.deepEqual(
    bodyRows.map((p) => p.partName).sort(),
    plain.map((p) => p.partName).sort(),
  )
  // قاب: چپ + بالا + راست، هر سه با عنوان «قاب یخچال» و ذکر اتصال Miter 45°
  assert.equal(frameRows.length, 3)
  assert.deepEqual(
    frameRows.map((p) => p.partName.match(/ضلع (\S+)/)[1]),
    ['چپ', 'بالا', 'راست'],
  )
  frameRows.forEach((p) => {
    assert.ok(p.partName.startsWith('قاب یخچال'))
    assert.ok(p.partName.includes('Miter 45°'))
    assert.equal(p.material, 'facade')
    assert.equal(p.quantity, 1)
    assert.equal(p.width, 50)
  })
  assert.deepEqual(
    frameRows.map((p) => p.length),
    [1816, 632, 1816],
  )

  // در لیست تجمیعی، دو ضلع عمودی هم‌اندازه یک ردیف ۲ عددی با هر دو نام می‌شوند
  const aggregated = aggregateParts(frameRows)
  const stiles = aggregated.find((r) => r.length === 1816)
  assert.equal(stiles.count, 2)
  assert.equal(stiles.labels.length, 2)
  assert.equal(aggregated.find((r) => r.length === 632).count, 1)

  // تکه‌های مهار داخلی قاب: سه ردیف جدا، ۱۰۰ اورلب روی بدنه + ۵۰ بیرون از لبه‌ی جلوی باکس = عرض ۱۵۰
  assert.equal(cleatRows.length, 3)
  assert.deepEqual(
    cleatRows.map((p) => p.partName.match(/مهار داخلی (\S+)/)[1]),
    ['چپ', 'بالا', 'راست'],
  )
  cleatRows.forEach((p) => {
    assert.ok(p.partName.startsWith('قاب یخچال'))
    assert.ok(p.partName.includes('Miter 45°'))
    assert.equal(p.width, 150)
    assert.equal(p.quantity, 1)
    assert.equal(p.material, 'facade')
  })
  // کنارها ۱۷۸۲ = ارتفاع باکس − ضخامت سقف (تا زیر سقف) و بالا ۵۶۴ = عرض بین دو بغل
  assert.deepEqual(
    cleatRows.map((p) => [p.length, p.miterAt]),
    [
      [1782, 1766],
      [564, 16],
      [1782, 1766],
    ],
  )

  // پروفیل قاب هم به generateParts داده می‌شود
  const wider = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, { ...DEFAULT_FRAME_PROFILE, width: 200, overlap: 50 })
  const widerRows = wider.filter((p) => p.sourceId === 'f1' && p.partName.startsWith(FRIDGE_FRAME_TITLE) && p.partName.includes('ضلع'))
  assert.deepEqual(
    widerRows.map((p) => p.length),
    [1950, 900, 1950],
  )
  // مهار داخلی مستقل از پروفیل نوار رویه است: همیشه ۱۰۰ اورلب + ۵۰ بیرون = عرض ۱۵۰
  const widerCleats = wider.filter((p) => p.sourceId === 'f1' && p.partName.includes(FRIDGE_FRAME_CLEAT_TITLE))
  assert.deepEqual(
    widerCleats.map((p) => [p.length, p.width]),
    [
      [1782, 150],
      [564, 150],
      [1782, 150],
    ],
  )
})


test('باکس یخچال با قاب: پرچم ماژول، پنل‌ها و رسم در سه‌بعدی و نقشه‌ی انفجاری', () => {
  // فقط نسخه‌ی «با قاب» قاب دارد؛ هر دو کف ندارند و سقف و بغل دارند
  assert.equal(hasFridgeFrame('fridge-box'), false)
  assert.equal(hasFridgeFrame('fridge-box-frame'), true)
  assert.equal(hasBottomPanel('fridge-box'), false)
  assert.equal(hasBottomPanel('fridge-box-frame'), false)
  const layout = fridgeLayout()
  assert.deepEqual(boxPanels(layout, layout.placements[1]), { sides: true, top: true, bottom: false })

  // مقطع‌ها: لبه‌ی فارسی‌بر ضلع چپ و ضلع بالا دو نقطه‌ی مشترک دارند (خط ۴۵° یکی است)
  // عرض نوار ۵۰ = ۳۴ اورلب (روی لبه‌ی ورق و سرِ مهار، تا لبه‌ی داخلی مهار) + ۱۶ بیرون‌زدگی
  const outlines = fridgeFrameOutlines(600, 1800, DEFAULT_FRAME_PROFILE)
  assert.deepEqual(outlines.polygons.left.slice(2), [
    [34, 1766],
    [-16, 1816],
  ])
  assert.deepEqual(outlines.polygons.top.slice(0, 2), [
    [-16, 1816],
    [34, 1766],
  ])
  assert.deepEqual(outlines.polygons.right.slice(2), [
    [616, 1816],
    [566, 1766],
  ])
  assert.deepEqual(outlines.polygons.top.slice(2), [
    [566, 1766],
    [616, 1816],
  ])
  // لبه‌ی داخلی رویه دقیقاً روی لبه‌ی داخلی مهارها می‌افتد (۳۴ = ۱۸ ورق + ۱۶ مهار)
  assert.equal(outlines.innerWidth, 600 - 2 * 34)
  assert.equal(outlines.innerHeight, 1800 - 34)

  // برگشت‌های بیرونی پشت قاب: رویه ۵۰ میلی‌متر جلوی لبه‌ی باکس (w=650..666)، پس کنارها تا ۶۵۰ و بالا ۱۰۰
  const back = fridgeFrameReturns(600, 1800, 600, DEFAULT_FRAME_PROFILE)
  assert.deepEqual(back.band, { from: 650, to: 666 })
  assert.deepEqual(
    back.returns.map((r) => [r.side, r.from, r.to]),
    [
      ['left', 0, 650],
      ['right', 0, 650],
      ['top', 550, 650],
    ],
  )

  // سه‌بعدی: سه Solid بسته‌ی رویه + سه برگشت بیرونی + سه تکه‌ی مهار داخلی برای ماژول با قاب
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { frameProfile: DEFAULT_FRAME_PROFILE })
  const frameMeshes = []
  const backNames = []
  scene.traverse((o) => {
    const name = (o.userData && o.userData.name) || ''
    if (o.isMesh && name.includes(FRIDGE_FRAME_TITLE)) frameMeshes.push({ name, geo: o.geometry, mesh: o })
    // باکس یخچال (با قاب یا ساده، با لوازم داخل یا خالی) ورق پشت ندارد — فقط بالا، راست و چپ
    if (o.isMesh && name.endsWith(' · پشت')) backNames.push(name)
  })
  assert.deepEqual(backNames, [], `باکس یخچال نباید ورق پشت داشته باشد: ${backNames.join(' | ')}`)
  assert.equal(frameMeshes.length, 9)
  assert.ok(frameMeshes.every((m) => m.name.startsWith('باکس یخچال با قاب')))
  const cleatMeshes = frameMeshes.filter((m) => m.name.includes(FRIDGE_FRAME_CLEAT_TITLE))
  const backs = frameMeshes.filter((m) => m.name.includes('برگشت'))
  const bands = frameMeshes.filter((m) => !m.name.includes('برگشت') && !m.name.includes(FRIDGE_FRAME_CLEAT_TITLE))
  assert.equal(bands.length, 3)
  assert.equal(backs.length, 3)
  assert.equal(cleatMeshes.length, 3)
  const left = bands.find((m) => m.name.endsWith('چپ'))
  const right = bands.find((m) => m.name.endsWith('راست'))
  const top = bands.find((m) => m.name.endsWith('بالا'))
  const backLeft = backs.find((m) => m.name.includes('چپ'))
  const backRight = backs.find((m) => m.name.includes('راست'))
  const backTop = backs.find((m) => m.name.includes('بالا'))
  const cleatLeft = cleatMeshes.find((m) => m.name.endsWith('چپ'))
  const cleatRight = cleatMeshes.find((m) => m.name.endsWith('راست'))
  const cleatTop = cleatMeshes.find((m) => m.name.endsWith('بالا'))

  // ابعاد حجم‌ها: عرض نوار 50، طول ضلع‌ها 1816/632 و ضخامت 16 (Solid واقعی، نه صفحه‌ی تخت)
  const sizeOf = (geo) => {
    geo.computeBoundingBox()
    const b = geo.boundingBox
    return { w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z, box: b }
  }
  const ls = sizeOf(left.geo)
  assert.equal(Math.round(ls.w), 50)
  assert.equal(Math.round(ls.h), 1816)
  assert.equal(Math.round(ls.d), 16)
  assert.equal(Math.round(sizeOf(right.geo).w), 50)
  assert.equal(Math.round(sizeOf(right.geo).h), 1816)
  const ts = sizeOf(top.geo)
  assert.equal(Math.round(ts.w), 632)
  assert.equal(Math.round(ts.h), 50)
  assert.equal(Math.round(ts.d), 16)

  // برگشت‌ها: نوار ۱۶ میلی ضخامت در لبه‌ی بیرونی — کنارها تا دیوار (۶۵۰)، بالا ۱۰۰ عمق
  const bl = sizeOf(backLeft.geo)
  assert.equal(Math.round(bl.w), 16)
  assert.equal(Math.round(bl.h), 1816)
  assert.equal(Math.round(bl.d), 650)
  assert.equal(Math.round(backLeft.mesh.position.z), 0) // از دیوار (w=0) تا پشت رویه‌ی قاب
  const bt = sizeOf(backTop.geo)
  assert.equal(Math.round(bt.w), 632)
  assert.equal(Math.round(bt.h), 16)
  assert.equal(Math.round(bt.d), 100)
  assert.equal(Math.round(backTop.mesh.position.z), 550) // ۱۰ سانتی‌متر آخر جلوی باکس، چسبیده به پشت رویه
  assert.equal(Math.round(sizeOf(backRight.geo).w), 16)
  assert.equal(Math.round(sizeOf(backRight.geo).d), 650)

  // رویه‌ی قاب ۵۰ میلی‌متر جلوی لبه‌ی جلوی باکس (w=650..666) روی سرِ تکه‌های مهار داخلی
  assert.equal(Math.round(left.mesh.position.z), 650)
  assert.equal(Math.round(top.mesh.position.z), 650)

  // تکه‌های مهار داخلی: ۱۶ ضخامت × ۱۵۰ عمق (۱۰۰ اورلب داخل باکس + ۵۰ بیرون)، کنارها ۱۷۸۲ و بالا ۵۶۴
  const cl = sizeOf(cleatLeft.geo)
  assert.equal(Math.round(cl.w), 16)
  assert.equal(Math.round(cl.h), 1782)
  assert.equal(Math.round(cl.d), 150)
  assert.equal(Math.round(cleatLeft.mesh.position.z), 500) // از ۵۰ سانت داخل باکس تا ۵۰ سانت بیرون لبه‌ی جلویی
  const cr = sizeOf(cleatRight.geo)
  assert.equal(Math.round(cr.w), 16)
  assert.equal(Math.round(cr.h), 1782)
  assert.equal(Math.round(cr.d), 150)
  const ct = sizeOf(cleatTop.geo)
  assert.equal(Math.round(ct.w), 564) // عرض بین دو بغل
  assert.equal(Math.round(ct.h), 16)
  assert.equal(Math.round(ct.d), 150)
  assert.equal(Math.round(cleatTop.mesh.position.z), 500)
  // لبه‌ی پایین مهار بالا کوتاه‌تر از لبه‌ی بالایش است (دو سر فارسی‌بر ۴۵° مثل قاب)
  const cleatRailBottom = (() => {
    const b = sizeOf(cleatTop.geo).box
    const pos = cleatTop.geo.attributes.position
    const xs = []
    for (let i = 0; i < pos.count; i += 1) if (Math.abs(pos.getY(i) - b.min.y) < 0.6) xs.push(pos.getX(i))
    return { min: Math.min(...xs), max: Math.max(...xs), minX: b.min.x, maxX: b.max.x }
  })()
  assert.equal(Math.round(cleatRailBottom.min - cleatRailBottom.minX), 16)
  assert.equal(Math.round(cleatRailBottom.maxX - cleatRailBottom.max), 16)
  // لبه‌ی بالای مهار کنار فقط در لبه‌ی بیرونی (چسبیده به ورق بغل) تمام می‌شود

  // رو و پشت هر قطعه و لبه‌ی بیرونی/داخلی‌اش وجود دارد (حجم بسته)
  const rowOf = (geo, axis, edge) => {
    const pos = geo.attributes.position
    const values = []
    for (let i = 0; i < pos.count; i += 1) {
      const v = axis === 'x' ? pos.getX(i) : axis === 'y' ? pos.getY(i) : pos.getZ(i)
      if (Math.abs(v - edge) < 0.01) values.push(i)
    }
    return values
  }
  ;[left, top, right].forEach((m) => {
    assert.ok(rowOf(m.geo, 'z', 0).length > 0, 'وجه پشت (چسبیده به باکس) باید وجود داشته باشد')
    assert.ok(rowOf(m.geo, 'z', 16).length > 0, 'وجه رو (نمایان) باید وجود داشته باشد')
  })

  // فارسی‌بر واقعی ۴۵°: سرِ بالای دو ضلع عمودی فقط در لبه‌ی بیرونی تمام می‌شود، نه یک لبه‌ی صاف ۱۵۰ میلی
  const edgeXs = (geo, edgeY, sign) => {
    const b = sizeOf(geo).box
    const pos = geo.attributes.position
    const xs = []
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i)
      if (Math.abs(y - edgeY(b)) < 0.6) xs.push(pos.getX(i))
    }
    const outer = sign < 0 ? b.min.x : b.max.x
    assert.ok(xs.length > 0, 'رأس‌های لبه‌ی بالا پیدا نشدند')
    assert.ok(xs.every((x) => Math.abs(x - outer) < 0.6), 'فارسی‌بر باید سرِ ضلع را به گوشه‌ی بیرونی برساند')
  }
  edgeXs(left.geo, (b) => b.max.y, -1)
  edgeXs(right.geo, (b) => b.max.y, 1)
  // مهار داخلی هم گوشه‌های بالا فارسی‌بر ۴۵° مثل خود قاب دارد
  edgeXs(cleatLeft.geo, (b) => b.max.y, -1)
  edgeXs(cleatRight.geo, (b) => b.max.y, 1)

  // ضلع بالا دو سر ۴۵° دارد: لبه‌ی پایین ۵۳۲ (۶۳۲ − ۲×۵۰) و لبه‌ی بالا تمام‌عرض ۶۳۲ است
  const railBottom = (() => {
    const b = sizeOf(top.geo).box
    const pos = top.geo.attributes.position
    const xs = []
    for (let i = 0; i < pos.count; i += 1) if (Math.abs(pos.getY(i) - b.min.y) < 0.6) xs.push(pos.getX(i))
    return { min: Math.min(...xs), max: Math.max(...xs), minX: b.min.x, maxX: b.max.x }
  })()
  assert.equal(Math.round(railBottom.min - railBottom.minX), 50)
  assert.equal(Math.round(railBottom.maxX - railBottom.max), 50)

  // نقشه‌ی انفجاری هم سه قطعه‌ی قاب را جدا می‌بیند (مهار داخلی هم‌گروه همان ضلع است)
  const unit = buildExplodedUnit(layout, layout.placements[1], { thickness: 18, frameProfile: DEFAULT_FRAME_PROFILE })
  assert.equal(unit.parts.filter((p) => p.name.includes(FRIDGE_FRAME_TITLE)).length, 3)
  // در انفجاری باکس یخچال هیچ قطعه‌ی «پشت» ندارد
  assert.equal(unit.parts.filter((p) => p.name.endsWith(' · پشت')).length, 0)
  unit.dispose()
})

test('ورق پشت: باکس یخچال (ساده و با قاب، با لوازم داخل یا خالی) و باکس‌های بدون بدنه پشت ندارند', () => {
  // پرچم ماژول/جای‌گیری: هر دو باکس یخچال و باکس‌های بدون بدنه‌ی مستقل پشت ندارند
  assert.equal(hasBackSheet('fridge-box', { hasBack: false }), false)
  assert.equal(hasBackSheet('fridge-box-frame', { hasBack: false }), false)
  assert.equal(hasBackSheet('oven-box', { hasBack: false }), false)
  assert.equal(hasBackSheet('dishwasher-box', { hasBack: false }), false)
  assert.equal(hasBackSheet('washing-machine-box', { hasBack: false }), false)
  // جای‌گیری‌های قدیمی بدون پرچم hasBack: باکس یخچال باز هم پشت ندارد، کابینت معمولی دارد
  assert.equal(hasBackSheet('fridge-box', {}), false)
  assert.equal(hasBackSheet('fridge-box-frame'), false)
  assert.equal(hasBackSheet('base-cabinet', { hasBack: true }), true)
  assert.equal(hasBackSheet('base-cabinet', {}), true)

  // در سه‌بعدی: باکس یخچال با قابِ خالی و با یخچال داخلش هر دو فقط بغل چپ/راست + سقف (+ قاب) دارند
  const layout = fridgeLayout()
  layout.placements[1].insert = 'single-fridge'
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { frameProfile: DEFAULT_FRAME_PROFILE })
  const names = []
  scene.traverse((o) => {
    const name = (o.userData && o.userData.name) || ''
    if (o.isMesh && name.startsWith('باکس یخچال')) names.push(name)
  })
  assert.equal(names.filter((n) => n.endsWith(' · پشت')).length, 0)
  // ورق‌های بدنه‌ی باکس ساده (بدون قاب) همان سه ورق چپ/راست/سقف است
  assert.deepEqual(
    names.filter((n) => n.startsWith('باکس یخچال · ')).sort(),
    ['باکس یخچال · بغل چپ', 'باکس یخچال · بغل راست', 'باکس یخچال · سقف'].sort(),
  )
})

test('باکس ظرفشویی/لباسشویی بین دو ماژول: به‌جای بغل کامل، دو نوار جلوی بغل ۸۰×۱۶ هم‌ارتفاع باکس', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  const cab = (id, name, offset) => ({ id, moduleId: 'base-cabinet', name, wall: 'front', offset, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] })
  layout.placements = [
    cab('c1', 'کابینت ۱', 0),
    { id: 'dw', moduleId: 'dishwasher-box', name: 'باکس ظرفشویی', wall: 'front', offset: 600, elevation: 0, width: 600, height: 820, depth: 560, hasFront: false, hasBack: false, insert: 'dishwasher' },
    cab('c2', 'کابینت ۲', 1200),
  ]
  const box = layout.placements[1]
  assert.deepEqual(boxPanels(layout, box), {
    sides: true,
    top: false,
    bottom: false,
    sideDepth: SIDELESS_BOX_SIDE_STRIP,
    sideThickness: SIDELESS_BOX_SIDE_THICKNESS,
  })
  assert.equal(SIDELESS_BOX_SIDE_STRIP, 80)
  assert.equal(SIDELESS_BOX_SIDE_THICKNESS, 16)

  // ریز قطعات/لیست برش: دو ردیف نوار جلوی بغل با عرض ۸۰ (نه عمق کامل ۵۶۰)
  const rows = generateParts(layout, 18, false, '', '').filter((r) => r.sourceId === 'dw')
  assert.deepEqual(
    rows.map((r) => [r.partName, r.length, r.width, r.material]),
    [
      ['بغل سمت چپ', 820, 80, 'body'],
      ['بغل سمت راست', 820, 80, 'body'],
    ],
  )

  // سه‌بعدی: همان دو نوار با ضخامت ۱۶ و عمق ۸۰ در دو طرف باکس (بدون بغل کامل ۵۶۰)
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const strips = []
  scene.traverse((o) => {
    const name = (o.userData && o.userData.name) || ''
    if (!o.isMesh || !name.startsWith('باکس ظرفشویی · بغل')) return
    o.geometry.computeBoundingBox()
    const b = o.geometry.boundingBox
    const size = [Math.round(b.max.x - b.min.x), Math.round(b.max.y - b.min.y), Math.round(b.max.z - b.min.z)].sort((a, b2) => a - b2)
    strips.push({ name, size })
  })
  assert.deepEqual(strips.map((s) => s.name).sort(), ['باکس ظرفشویی · بغل چپ', 'باکس ظرفشویی · بغل راست'].sort())
  strips.forEach((s) => assert.deepEqual(s.size, [16, 80, 820]))

  // فضای داخلی باکس: ۶۰۰ − ۲×۱۶ = ۵۶۸ (مدل داخل باکس هم به همان اندازه جا می‌شود)
  const inside = boxInsertShape(box, layout.walls.front, 18, boxPanels(layout, box))
  assert.equal(Math.round(inside.width), 600 - 2 * SIDELESS_BOX_SIDE_THICKNESS - 10)

  // یک طرف آزاد: بغل کامل با ضخامت ورق بدنه و عمق کامل برمی‌گردد
  layout.placements[2] = cab('c2', 'کابینت ۲', 2400)
  assert.deepEqual(boxPanels(layout, box), { sides: true, top: false, bottom: false })
  const freeRows = generateParts(layout, 18, false, '', '').filter((r) => r.sourceId === 'dw')
  assert.deepEqual(
    freeRows.map((r) => [r.partName, r.length, r.width]),
    [
      ['بغل سمت چپ', 820, 560],
      ['بغل سمت راست', 820, 560],
    ],
  )
})

// ---------------------------------------------------------------- ماژول‌های باکس فر روی کابینت زمینی
test('ماژول باکس فر و مایکروفر: دو طبقه (کف + بغل + قید میانی و بالا)، عمق از کابینت زمینی منهای ۱۰۰', () => {
  assert.deepEqual(TOWER_BOX_IDS, ['oven-microwave-box', 'oven-tower-box'])
  assert.equal(TOWER_DEPTH_CUTOFF, 100)
  assert.equal(TOWER_SPLIT_DEFAULT, 710)
  assert.equal(isTowerBox('oven-microwave-box'), true)
  assert.equal(isTowerBox('oven-box'), false)
  assert.equal(hasTopPanel('oven-microwave-box'), false)
  assert.equal(hasTopPanel('oven-tower-box'), false)
  assert.equal(hasBackSheet('oven-microwave-box', {}), false)
  assert.equal(hasBackSheet('oven-tower-box', {}), false)

  const layout = createDefaultLayout({ roomHeight: 2800, plinth: 100 })
  layout.placements = [
    { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی', wall: 'front', offset: 0, elevation: 0, width: 650, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] },
    { id: 't1', moduleId: 'oven-microwave-box', name: 'ماژول باکس فر و مایکروفر', wall: 'front', offset: 0, elevation: 820, width: 650, height: 1120, depth: 460, hasFront: false, hasBack: false, insert: 'oven', insertTop: 'microwave' },
  ]
  const synced = syncLayout(layout)
  const tower = synced.placements[1]
  // عمق = عمق کابینت زمینی زیرش − ۱۰۰ و جلو هم‌تراز جلوی کابینت (۱۰۰ از دیوار عقب‌تر)
  assert.equal(tower.depth, 460)
  assert.equal(tower.setback, 100)
  // با عوض شدن عمق کابینت، ماژول هم خودکار هم‌گام می‌شود
  const deeper = syncLayout({ ...synced, placements: synced.placements.map((p) => (p.id === 'b1' ? { ...p, depth: 600 } : p)) })
  assert.equal(deeper.placements[1].depth, 500)
  assert.equal(deeper.placements[1].setback, 100)
  // بدون کابینت زمینی زیرش: عمق دستی خودش می‌ماند
  const alone = syncLayout({ ...layout, placements: [layout.placements[1]] })
  assert.equal(alone.placements[0].depth, 460)
  assert.equal(alone.placements[0].setback, undefined)

  // پنل‌ها: دو بغل و کف؛ سقف و پشت ندارد
  assert.deepEqual(boxPanels(synced, tower), { sides: true, top: false, bottom: true })

  // طبقه‌ها: قیدها خوابیده‌اند (ضخامت ۱۶ عمودی)؛ پایین ۷۱۰ − ۱۶ − ۱۸ = ۶۷۶ و بالا ۱۱۲۰ − ۱۸ − ۱۶ − ۷۱۰ = ۳۷۶
  const comp = towerCompartments(tower, 18, DEFAULT_TIES)
  assert.equal(comp.split, 710)
  assert.equal(comp.tieWidth, 80)
  assert.equal(comp.tieThickness, 16)
  assert.deepEqual([comp.lower.bottom, comp.lower.height, comp.lower.width, comp.lower.depth], [838, 676, 614, 460])
  assert.deepEqual([comp.upper.bottom, comp.upper.height], [1530, 376])
  // لوازم: فر در طبقه‌ی پایین و ماکروویو در طبقه‌ی بالا
  const shapes = boxInsertShapes(tower, synced.walls.front, 18, null, DEFAULT_TIES)
  assert.deepEqual(
    shapes.map((s) => [s.moduleId, s.bottom, s.height, s.width]),
    [
      ['oven', 838, 666, 604],
      ['microwave', 1530, 366, 604],
    ],
  )

  // ریز قطعات/لیست برش: کف تمام‌عرض ۶۵۰×۴۶۰ و بغل‌ها روی کف ۱۱۰۲×۴۶۰ (۱۱۲۰ − ۱۸)؛ قیدها ۶۱۴×۸۰ (۲+۲ عدد)
  const rows = partsOf(synced).filter((r) => r.sourceId === 't1')
  assert.deepEqual(
    rows.map((r) => [r.partName, r.length, r.width, r.quantity]),
    [
      ['بغل سمت چپ', 1102, 460, 1],
      ['بغل سمت راست', 1102, 460, 1],
      ['کف', 650, 460, 1],
      ['قید میانی (کف طبقه‌ی بالا)', 614, 80, 2],
      ['قید بالا (جلو و عقب)', 614, 80, 2],
    ],
  )
  assert.ok(rows.every((r) => !r.grooves), 'ماژول بدون ورق پشت شیار هم ندارد')
  assert.ok(rows.every((r) => r.material === 'body'))
})

test('ماژول باکس فر: یک طبقه (کف + دو بغل + دو قید بالا)؛ سه‌بعدی و بریده شدن صفحه‌ی کابینتی', () => {
  const layout = createDefaultLayout({ roomHeight: 2800, plinth: 100 })
  layout.placements = [
    { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی ۱', wall: 'front', offset: 0, elevation: 0, width: 650, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] },
    { id: 'b2', moduleId: 'base-cabinet', name: 'کابینت زمینی ۲', wall: 'front', offset: 650, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] },
    { id: 't2', moduleId: 'oven-tower-box', name: 'ماژول باکس فر', wall: 'front', offset: 0, elevation: 820, width: 650, height: 730, depth: 460, hasFront: false, hasBack: false, insert: 'oven' },
  ]
  const synced = syncLayout(layout)
  const tower = synced.placements[2]
  assert.equal(tower.depth, 460)
  assert.equal(tower.setback, 100)

  // یک طبقه: بدون قید میانی؛ فضای داخلی ۷۳۰ − ۱۸ − ۱۶ − ۱۸ = ۶۷۸ (قید بالا خوابیده، ۱۶ عمودی)
  const comp = towerCompartments(tower, 18, DEFAULT_TIES)
  assert.deepEqual([comp.lower.bottom, comp.lower.height], [838, 678])
  assert.equal(comp.upper.height, 0)
  const shapes = boxInsertShapes(tower, synced.walls.front, 18, null, DEFAULT_TIES)
  assert.deepEqual(
    shapes.map((s) => [s.moduleId, s.bottom, s.height, s.width]),
    [['oven', 838, 668, 604]],
  )
  const rows = partsOf(synced).filter((r) => r.sourceId === 't2')
  assert.deepEqual(
    rows.map((r) => [r.partName, r.length, r.width, r.quantity]),
    [
      ['بغل سمت چپ', 712, 460, 1],
      ['بغل سمت راست', 712, 460, 1],
      ['کف', 650, 460, 1],
      ['قید بالا (جلو و عقب)', 614, 80, 2],
    ],
  )

  // صفحه‌ی کابینتی زیر ماژول بریده می‌شود: ران ۰..۱۲۵۰ دو تکه می‌شود و فقط ۶۵۰..۱۲۵۰ می‌ماند
  assert.deepEqual(towerCountertopSpans(synced, 'front', 820), [{ from: 0, to: 650 }])
  const runs = countertopRuns(synced, DEFAULT_COUNTERTOP)
  assert.deepEqual(runs.map((r) => [Math.round(r.left), Math.round(r.length)]), [[650, 600]])
  const visual = countertopVisualRuns(synced, DEFAULT_COUNTERTOP)
  assert.deepEqual(visual.map((r) => [Math.round(r.left), Math.round(r.length)]), [[650, 600]])

  // سه‌بعدی: دو بغل، کف، دو قید بالا؛ بدون سقف/پشت/قید میانی
  const scene = buildScene(synced, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES)
  const meshes = []
  scene.traverse((o) => {
    const name = (o.userData && o.userData.name) || ''
    if (!o.isMesh || !name.startsWith('ماژول باکس فر · ')) return
    o.geometry.computeBoundingBox()
    const b = o.geometry.boundingBox
    meshes.push([name.replace('ماژول باکس فر · ', ''), [Math.round(b.max.x - b.min.x), Math.round(b.max.y - b.min.y), Math.round(b.max.z - b.min.z)].join('×')])
  })
  const byName = Object.fromEntries(meshes)
  assert.deepEqual(meshes.map((m) => m[0]).sort(), ['بغل چپ', 'بغل راست', 'قید بالا عقب', 'قید بالا جلو', 'کف'].sort())
  assert.equal(byName['بغل چپ'], '18×712×460')
  assert.equal(byName['بغل راست'], '18×712×460')
  assert.equal(byName['کف'], '650×18×460')
  // قیدها خوابیده‌اند: ۱۶ ارتفاع × ۸۰ عمق
  assert.equal(byName['قید بالا جلو'], '614×16×80')
  assert.equal(byName['قید بالا عقب'], '614×16×80')

  // نقشه‌ی انفجاری همین پنج قطعه را جدا می‌بیند
  const unit = buildExplodedUnit(synced, tower)
  const names = unit.parts.map((p) => p.name)
  assert.deepEqual(
    names.filter((n) => n.startsWith('ماژول باکس فر · ')).sort(),
    ['ماژول باکس فر · بغل چپ', 'ماژول باکس فر · بغل راست', 'ماژول باکس فر · قید بالا جلو', 'ماژول باکس فر · قید بالا عقب', 'ماژول باکس فر · کف'].sort(),
  )
  unit.dispose()
})

test('بدنه اضافه: یک ورق ۱۶mm هم‌جهت بغل یونیت (عرض ثابت ۱۶)؛ یک ردیف قطعه و یک تکه در سه‌بعدی/انفجاری', () => {
  assert.deepEqual(EXTRA_PANEL_IDS, ['extra-panel'])
  assert.equal(EXTRA_PANEL_THICKNESS, 16)
  assert.equal(isExtraPanel('extra-panel'), true)
  assert.equal(isExtraPanel('base-cabinet'), false)
  // فقط یک ورق است: بغل/کف/سقف/پشت ندارد
  assert.equal(hasTopPanel('extra-panel'), false)
  assert.equal(hasBottomPanel('extra-panel'), false)
  assert.equal(hasBackSheet('extra-panel', {}), false)

  const layout = createDefaultLayout({ roomHeight: 2800, plinth: 100 })
  layout.placements = [
    { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی', wall: 'front', offset: 0, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] },
    // عرض ذخیره‌شده هر چه باشد، هم‌گام‌سازی آن را به ۱۶mm برمی‌گرداند
    { id: 'p1', moduleId: 'extra-panel', name: 'بدنه اضافه', wall: 'front', offset: 600, elevation: 0, width: 40, height: 720, depth: 560, hasFront: false, hasBack: false },
  ]
  const synced = syncLayout(layout)
  const panel = synced.placements[1]
  assert.equal(panel.width, 16)
  assert.deepEqual(boxPanels(synced, panel), { sides: false, top: false, bottom: false })
  assert.equal(validatePlacement(panel, synced, 'p1'), null)

  // ریز قطعات: یک ردیف «بدنه اضافه» با طول = ارتفاع و عرض = عمق و جنس بدنه
  const rows = partsOf(synced).filter((r) => r.sourceId === 'p1')
  assert.deepEqual(
    rows.map((r) => [r.partName, r.length, r.width, r.quantity, r.material]),
    [['بدنه اضافه', 720, 560, 1, 'body']],
  )

  // سه‌بعدی: یک تکه ورق ۱۶×۷۲۰×۵۶۰
  const scene = buildScene(synced, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES)
  const meshes = []
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.placementId !== 'p1') return
    o.geometry.computeBoundingBox()
    const b = o.geometry.boundingBox
    meshes.push([o.userData.name, [Math.round(b.max.x - b.min.x), Math.round(b.max.y - b.min.y), Math.round(b.max.z - b.min.z)].join('×')])
  })
  assert.deepEqual(meshes, [['بدنه اضافه', '16×720×560']])

  // نقشه‌ی انفجاری: یک قطعه
  const unit = buildExplodedUnit(synced, panel)
  assert.deepEqual(unit.parts.map((p) => p.name), ['بدنه اضافه'])
  unit.dispose()

  // چک‌لیست چیزی به آن ایراد نمی‌گیرد و در شمارش بدنه/متراژ کابینت‌ها شمرده نمی‌شود
  assert.deepEqual(designChecklist(synced, {}), [])
})

test('پروفیل قاب یخچال در داده‌ی پیش‌فرض هست و با مقادیر امن نرمال می‌شود', () => {
  assert.deepEqual(createDefaultData().frameProfile, DEFAULT_FRAME_PROFILE)
  assert.deepEqual(frameProfileOf(null), DEFAULT_FRAME_PROFILE)
  // داده‌ی نسخه‌های قبلی (نوار ۱۵۰ با هر دو تقسیم ۵۰+۱۰۰ و ۱۰۰+۵۰) یک بار با تقسیم تازه ۳۴+۱۶ خوانده می‌شود
  assert.deepEqual(frameProfileOf({ width: 150, overlap: 50, protrusion: 100, thickness: 16 }), DEFAULT_FRAME_PROFILE)
  assert.deepEqual(frameProfileOf({ width: 150, overlap: 100, protrusion: 50, thickness: 16 }), DEFAULT_FRAME_PROFILE)
  assert.equal(DEFAULT_FRAME_PROFILE.width, 50)
  assert.equal(DEFAULT_FRAME_PROFILE.overlap, 34)
  assert.equal(DEFAULT_FRAME_PROFILE.protrusion, 16)
  // بیرون‌زدگی همیشه از عرض − اورلب حساب می‌شود
  assert.deepEqual(frameProfileOf({ width: '180', overlap: '60', thickness: '18' }), { width: 180, overlap: 60, protrusion: 120, thickness: 18 })
  assert.deepEqual(frameProfileOf({ width: 150, overlap: 200 }), { width: 150, overlap: 150, protrusion: 0, thickness: 16 })
  const data = normalizeData({ frameProfile: { thickness: 18, overlap: 40 } })
  assert.equal(data.frameProfile.thickness, 18)
  assert.equal(data.frameProfile.overlap, 40)
  assert.equal(data.frameProfile.width, DEFAULT_FRAME_PROFILE.width)
  assert.equal(data.frameProfile.protrusion, DEFAULT_FRAME_PROFILE.width - 40)
})

test('کنترل سریع: وضعیت ردیف (تولیدشده/ویرایش دستی/دستی)، پرچم‌ها و برگ کنترل CSV', () => {
  const rules = DEFAULT_CUT_RULES
  const inventory = [
    { id: 's-body', name: 'MDF بدنه', length: 2440, width: 1220, thickness: 18, quantity: 5, patterned: false, grain: 'length', unitPrice: 0, color: '#d6b98c' },
  ]
  const sheetMap = buildSheetMap(inventory, { body: 's-body' }, rules)
  const layout = createDefaultLayout({ roomHeight: 2800, plinth: 100 })
  layout.placements = [
    { id: 'b1', moduleId: 'base-cabinet', name: 'کابینت زمینی', wall: 'front', offset: 0, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] },
  ]
  const fresh = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE)
  assert.ok(fresh.length > 2)

  // ردیف اول: رگه و نوار دستی عوض شده؛ ردیف‌های دستی، یتیم، تکراری و بزرگ‌تر از ورق هم اضافه می‌شوند
  const parts = mergeParts([], fresh).map((p, i) => (i === 0 ? { ...p, grain: 'length', edges: 'TBLR' } : p))
  parts.push(
    { id: 'm1', moduleName: 'دستی', partName: 'قطعه‌ی دستی', length: 300, width: 200, quantity: 1, material: 'body', grain: 'none', edges: '' },
    { id: 'm2', moduleName: 'دستی', partName: 'قطعه‌ی دستی', length: 300, width: 200, quantity: 1, material: 'body', grain: 'none', edges: '' },
    { id: 'g1', moduleName: 'ماژول قدیمی', sourceId: 'ghost', partName: 'بغل سمت چپ', length: 720, width: 560, quantity: 1, material: 'body', grain: 'none' },
    { id: 'f1', moduleName: 'دستی', partName: 'درب بدون نوار', length: 500, width: 300, quantity: 1, material: 'facade', grain: 'none', edges: '' },
    { id: 'big', moduleName: 'دستی', partName: 'قطعه‌ی بزرگ', length: 5000, width: 600, quantity: 1, material: 'body', grain: 'none', edges: 'T' },
  )

  // وضعیت ردیف‌ها نسبت به خروجی تازه‌ی چیدمان
  const states = partStates(parts, fresh)
  const first = states.get(parts[0].id)
  assert.equal(first.state, 'edited')
  assert.deepEqual(first.changes.sort(), ['edges', 'grain'])
  assert.equal(states.get(parts[1].id).state, 'generated')
  assert.equal(states.get('m1').state, 'manual')
  assert.equal(states.get('g1').state, 'manual')
  // بازگشت به چیدمان: همان شناسه‌ی ردیف، با رگه و نوار تولیدشده
  const back = revertPart(parts[0], first.fresh)
  assert.equal(back.id, parts[0].id)
  assert.equal(back.grain, fresh[0].grain)
  assert.equal(back.edges, fresh[0].edges)

  // چیدمان یک ماژول دیگر هم دارد که ردیفی در لیست ندارد → «ماژول بدون قطعه»
  const layout2 = {
    ...layout,
    placements: [
      ...layout.placements,
      { id: 'b2', moduleId: 'base-cabinet', name: 'کابینت دوم', wall: 'front', offset: 600, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true, floors: [createFloor(560)] },
    ],
  }
  const nest = nestParts(parts, sheetMap)
  const review = reviewParts(parts, { freshParts: fresh, layout: layout2, sheetMap, nest })
  const count = (id) => (review.flags.find((f) => f.id === id) || { count: 0 }).count
  assert.equal(count('edited'), 1)
  assert.equal(count('manual'), 5) // m1، m2، g1، f1، big
  assert.equal(count('no-edge'), 1) // f1: نمای بدون نوار
  assert.equal(count('duplicate'), 2) // m1 و m2
  assert.equal(count('orphan-part'), 1) // g1
  assert.equal(count('module-missing-parts'), 1)
  assert.deepEqual(review.flags.find((f) => f.id === 'module-missing-parts').names, ['کابینت دوم'])
  assert.equal(count('oversized'), 1) // قطعه‌ی ۵۰۰۰ میلی‌متری روی ورق ۲۴۴۰ جا نمی‌شود
  assert.equal(review.oversized[0].reason, 'ابعاد بزرگ‌تر از ورق است')
  // ردیف‌های نیازمند بررسی با علت هر کدام
  const flagged = flaggedRows(review, parts)
  assert.ok(flagged.some((r) => r.part.id === 'f1' && r.flagId === 'no-edge'))
  assert.ok(!flagged.some((r) => r.part.id === 'm1' && r.flagId === 'no-edge'))
  assert.ok(flagged.every((r) => r.flagId !== 'oversized'))
  assert.equal(review.totals.rows, parts.length)
  assert.equal(review.totals.pieces, parts.reduce((s, p) => s + Math.max(1, Math.round(p.quantity || 1)), 0))

  // ورق طرح‌دار: هر قطعه‌ی «آزاد» بدنه پرچم «بدون رگه» می‌خورد
  const patterned = buildSheetMap([{ ...inventory[0], id: 's-pat', patterned: true }], { body: 's-pat' }, rules)
  const grainReview = reviewParts(parts, { freshParts: fresh, layout, sheetMap: patterned })
  const patternedNone = parts.filter((p) => p.material === 'body' && (p.grain || 'none') === 'none').length
  assert.ok(patternedNone > 0)
  assert.equal(grainReview.flags.find((f) => f.id === 'no-grain').count, patternedNone)

  // برگ کنترل CSV: خلاصه‌ی ورق‌ها، پرچم‌ها، یراق و فهرست موارد
  const rows = controlSummaryCsvRows({
    projectName: 'پروژه‌ی تست',
    customerName: 'مشتری تست',
    date: '۱۴۰۴/۰۹/۲۶',
    nest,
    flags: review.flags,
    flagged,
    oversized: review.oversized,
    hardwareList: [{ name: 'لولا', quantity: 4, unit: 'عدد' }],
  })
  assert.deepEqual(rows[0], ['برگ کنترل لیست برش'])
  assert.equal(rows[1][1], 'پروژه‌ی تست')
  assert.ok(rows.some((r) => r[0] === 'نوع ورق' && r[1] === 'تعداد قطعه'))
  assert.ok(rows.some((r) => r[0] === 'جمع'))
  assert.ok(rows.some((r) => r[0] === 'ویرایش دستی' && r[1] === 1))
  assert.ok(rows.some((r) => r[0] === 'لولا' && r[1] === 4))
  const head = rows.findIndex((r) => r[0] === '#' && r[1] === 'ماژول')
  assert.ok(head > 0)
  assert.equal(rows.length - head - 1, flagged.length + review.oversized.length)
  assert.ok(rows.slice(head + 1).some((r) => r[2] === 'قطعه‌ی بزرگ' && r[7] === 'ابعاد بزرگ‌تر از ورق است'))
})

// ---------- کافی بار ----------
function coffeeBarOf(over = {}) {
  return {
    id: 'cb1',
    moduleId: 'coffee-bar',
    name: 'کافی بار ۱',
    wall: 'front',
    offset: 0,
    elevation: 0,
    width: 800,
    height: 1600,
    depth: 560,
    hasFront: true,
    hasBack: true,
    insert: 'coffee-machine',
    floors: createCoffeeFloors(560),
    ...over,
  }
}

test('کافی بار: ماژول ایستاده با موتور کابینت، نیچ و لوازم داخل نیچ', () => {
  const def = MODULES.find((m) => m.id === 'coffee-bar')
  assert.ok(def && def.kind === 'cabinet' && def.inserts.includes('coffee-machine'))
  assert.ok(boxInsertOptions('coffee-bar').some((m) => m.id === 'coffee-machine'))
  assert.ok(boxInsertOptions('coffee-bar').some((m) => m.id === 'coffee-grinder'))
  assert.ok(boxInsertOptions('coffee-bar').some((m) => m.id === 'microwave'))
  assert.ok(isBuiltModule('coffee-bar') && isCabinetModule('coffee-bar') && isCoffeeBar('coffee-bar'))
  // طبقات پیش‌فرض: کشوی پایین + نیچ بازِ علامت‌خورده
  const floors = createCoffeeFloors(560)
  assert.deepEqual(floors.map((f) => f.mode), ['drawer', 'open'])
  assert.equal(floors[1].coffee, true)
  assert.equal(floors[0].coffee, undefined)
  // نیچ قهوه‌ساز: طبقه‌ی علامت‌خورده؛ بی‌علامت: اولین طبقه‌ی باز
  assert.equal(coffeeNicheFloorIndex({ moduleId: 'coffee-bar', depth: 560, floors }), 1)
  assert.equal(coffeeNicheFloorIndex({ moduleId: 'coffee-bar', depth: 560, floors: [floors[0], { ...floors[1], coffee: undefined }] }), 1)
  assert.equal(coffeeBarSpans({ walls: { front: 3000 }, placements: [coffeeBarOf()] }, 'front').length, 1)
})

test('کافی بار: اسپرسوساز با ابعاد واقعی داخل نیچ می‌نشیند و چک‌لیست جا شدن را می‌سنجد', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  const bar = coffeeBarOf()
  layout.placements = [bar]
  const bands = floorBands(bar, 18)
  const space = coffeeNicheSpace(bar, layout.walls.front, 18)
  assert.equal(space.floorIndex, 1)
  assert.equal(space.bottom, bands[1].v0)
  assert.equal(space.width, 800 - 36)
  assert.equal(space.height, bands[1].v1 - bands[1].v0)
  const shapes = coffeeInsertShapes(bar, layout.walls.front, 18)
  assert.equal(shapes.length, 1)
  const s = shapes[0]
  assert.equal(s.moduleId, 'coffee-machine')
  assert.equal(s.width, 350)
  assert.equal(s.height, 400)
  assert.equal(s.left, 18 + (800 - 36 - 350) / 2)
  assert.equal(s.bottom, space.bottom)
  assert.equal(s.depth, 380)
  // دستگاه نزدیک لبه‌ی جلوی نیچ می‌ایستد (setback = عمق نیچ − عمق دستگاه − ۳۰)
  assert.equal(s.setback, 560 - 380 - 30)
  // بدون لوازم: شکلی ندارد
  assert.deepEqual(coffeeInsertShapes({ ...bar, insert: undefined }, layout.walls.front, 18), [])
  // اسپرسوساز در نیچ پیش‌فرض جا می‌شود
  const ok = designChecklist(layout, { bodyThickness: 18, countertop: DEFAULT_COUNTERTOP, gaps: DEFAULT_GAPS })
  assert.ok(!ok.some((i) => i.key.startsWith('insert-')), 'نباید هشدار جا نشدن باشد')
  // با دو قفسه در نیچ، فضای زیر اولین قفسه کم می‌شود و چک‌لیست هشدار می‌دهد
  const tight = coffeeBarOf({ floors: [bar.floors[0], { ...bar.floors[1], shelfCount: 2 }] })
  assert.ok(coffeeNicheSpace(tight, layout.walls.front, 18).height < 400)
  const warnings = designChecklist({ ...layout, placements: [tight] }, { bodyThickness: 18, countertop: DEFAULT_COUNTERTOP, gaps: DEFAULT_GAPS })
  assert.ok(warnings.some((i) => i.key.startsWith('insert-height')))
})

test('کافی بار مخفی: درب بالابر (لولا عمودی)، جک گاز، قطعات کابینت و ردیف‌های لیست برش', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  const base = createCoffeeFloors(560)[0]
  const bar = coffeeBarOf({
    floors: [base, { ...createFloor(560), mode: 'door', doorType: 'vertical', doorCount: 1, coffee: true }],
  })
  layout.placements = [bar]
  const pieces = cabinetPieces(bar, 18).pieces
  assert.ok(pieces.some((pc) => pc.kind === 'frontVertical'))
  assert.ok(pieces.some((pc) => pc.kind === 'drawerFront'))
  // لوازم همچنان داخل کف همان نیچ می‌نشیند (پشت درب بالابر)
  assert.equal(coffeeInsertShapes(bar, layout.walls.front, 18)[0].bottom, floorBands(bar, 18)[1].v0)
  // یراق: جک گاز درب بالابر، لولا، ریل کشو و پایه‌ی تنظیم (ایستاده روی زمین)
  const markers = hardwareMarkers(layout, 18, DEFAULT_HARDWARE_RULES)
  assert.ok(markers.some((m) => m.type === 'gas'))
  assert.ok(markers.some((m) => m.type === 'hinge'))
  assert.ok(markers.some((m) => m.type === 'rail'))
  assert.ok(markers.some((m) => m.type === 'leveler'))
  // ردیف‌های قطعه: از موتور کابینت (بدنه، تقسیم طبقه، درب لولا عمودی، جعبه و نمای کشو) و بدون قطعه‌ی لوازم
  const parts = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES)
  const names = parts.filter((p) => p.moduleName === bar.name).map((p) => p.partName)
  ;['بغل سمت چپ', 'بغل سمت راست', 'کف', 'سقف', 'پشت', 'تقسیم طبقه', 'درب لولا عمودی', 'جلوی کشو', 'کف کشو', 'بغل کشو سمت چپ'].forEach(
    (name) => assert.ok(names.includes(name), `ردیف «${name}» در لیست قطعات نیست`),
  )
  assert.ok(!parts.some((p) => /اسپرسوساز|آسیاب/.test(`${p.moduleName} ${p.partName}`)))
})

test('کافی بار بین کابینت‌های زمینی: صفحه‌ی کابینتی و ورق پاخور از روی آن بریده می‌شوند', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  const base = (id, offset) => ({
    id,
    moduleId: 'base-cabinet',
    name: id,
    wall: 'front',
    offset,
    elevation: 0,
    width: 600,
    height: 720,
    depth: 560,
    hasFront: true,
    hasBack: true,
    floors: [createFloor(560)],
  })
  layout.placements = [base('b1', 0), coffeeBarOf({ offset: 600, width: 800 }), base('b2', 1400)]
  const spans = coffeeBarSpans(layout, 'front', 820)
  assert.deepEqual(spans, [{ from: 600, to: 1400 }])
  const runs = countertopRuns(layout, DEFAULT_COUNTERTOP)
  assert.equal(runs.length, 2)
  assert.ok(runs.every((r) => r.left + r.length <= 600 + 1 || r.left >= 1400 - 1), 'صفحه از روی کافی بار رد نشده')
  assert.equal(Math.round(runs.reduce((sum, r) => sum + r.length, 0)), 1200)
  // نمای بصری سه‌بعدی هم شکاف کافی بار را پل نمی‌زند
  assert.equal(countertopVisualRuns(layout, DEFAULT_COUNTERTOP).length, 2)
  const sheet = plinthSheetRuns(layout, DEFAULT_PLINTH_SHEET)
  assert.ok(sheet.every((r) => r.left + r.length <= 600 + 1 || r.left >= 1400 - 1), 'ورق پاخور زیر کافی بار نرفته')
  assert.equal(Math.round(sheet.reduce((sum, r) => sum + r.length, 0)), 1200)
  // کافی بار کوتاه‌تر از سطح صفحه: صفحه از رویش رد می‌شود (برشی لازم نیست)
  const low = coffeeBarOf({ offset: 600, width: 800, height: 500 })
  const lowLayout = { ...layout, placements: [layout.placements[0], low, layout.placements[2]] }
  assert.deepEqual(coffeeBarSpans(lowLayout, 'front', 820), [])
})

test('کافی بار: ارتفاع قفسه‌ها دستی (مثل ارتفاع دستی کشوها) و اثرش روی فضای دستگاه', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  const floors = createCoffeeFloors(560)
  const oneShelf = { ...floors[1], shelfCount: 1 }
  const bar = coffeeBarOf({ floors: [floors[0], oneShelf] })
  const niche = floorBands(bar, 18)[1]
  const band = niche.v1 - niche.v0
  const clear = band - 18 // فضای خالی طبقه منهای ضخامت یک قفسه
  // مساوی (پیش‌فرض): مرکز قفسه وسط طبقه و فضای پایین = نصف ارتفاع − نصف ضخامت قفسه
  assert.equal(shelfHeightMode(oneShelf), 'equal')
  assert.deepEqual(shelfPositions(oneShelf, band, 18), [band / 2])
  assert.equal(shelfSpaceHeights(oneShelf, band, 18)[0], band / 2 - 9)
  const even = cabinetPieces(bar, 18).pieces.filter((pc) => pc.kind === 'shelf')
  assert.equal(even.length, 1)
  assert.equal(even[0].v[0], niche.v0 + band / 2 - 9)
  // دستی: فضای پایین (محل اسپرسوساز) ۴۰۰ و بقیه بالا
  const custom = { ...oneShelf, shelfHeightMode: 'custom', shelfHeights: [400, 200] }
  const spaces = shelfSpaceHeights(custom, band, 18)
  assert.equal(spaces[0], 400)
  assert.equal(spaces[1], clear - 400) // اختلاف به فضای بالایی اضافه می‌شود
  // مرکز قفسه = فضای پایین + نصف ضخامت قفسه
  assert.deepEqual(shelfPositions(custom, band, 18), [409])
  const barCustom = coffeeBarOf({ floors: [floors[0], custom] })
  const piece = cabinetPieces(barCustom, 18).pieces.find((pc) => pc.kind === 'shelf')
  assert.equal(piece.v[0], niche.v0 + 400)
  assert.equal(piece.v[1], niche.v0 + 418)
  // فضای نیچ = فضای پایینِ دستی (۴۰۰) → اسپرسوساز ۴۰۰ جا می‌شود
  assert.equal(coffeeNicheSpace(barCustom, layout.walls.front, 18).height, 400)
  assert.ok(
    !designChecklist({ ...layout, placements: [barCustom] }, { bodyThickness: 18, countertop: DEFAULT_COUNTERTOP, gaps: DEFAULT_GAPS }).some((i) => i.key.startsWith('insert-height')),
  )
  // فضای دستی کم (۳۸۰): اسپرسوساز ۴۰۰ جا نمی‌شود → هشدار چک‌لیست
  const tight = coffeeBarOf({ floors: [floors[0], { ...custom, shelfHeights: [380, 200] }] })
  assert.equal(coffeeNicheSpace(tight, layout.walls.front, 18).height, 380)
  assert.ok(
    designChecklist({ ...layout, placements: [tight] }, { bodyThickness: 18, countertop: DEFAULT_COUNTERTOP, gaps: DEFAULT_GAPS }).some((i) => i.key.startsWith('insert-height')),
  )
  // عدد بیشتر از فضای موجود: خودکار کوچک نمی‌شود؛ تا سقف مجاز (جای بقیه) پذیرفته و فضای
  // بالایی دقیقاً باقیمانده می‌شود
  const over = shelfSpaceHeights({ ...custom, shelfHeights: [900, 900] }, band, 18)
  assert.deepEqual(over, [clear - 40, 40])
  assert.equal(over.reduce((a, b) => a + b, 0), clear)
  // دو قفسه: فضای پایین و میانی قابل تنظیم، فضای بالا باقیمانده
  const two = shelfSpaceHeights({ ...custom, shelfCount: 2, shelfHeights: [400, 100, 100] }, band, 18)
  const clear2 = band - 36
  assert.deepEqual(two, [400, 100, clear2 - 500])
  // فضای میانی بیشتر از جا: تا سقف مجاز (جای فضای بالا) کم می‌شود
  const twoOver = shelfSpaceHeights({ ...custom, shelfCount: 2, shelfHeights: [400, 900, 900] }, band, 18)
  assert.deepEqual(twoOver, [400, clear2 - 400 - 40, 40])
  // مقدار خالی/نامعتبر: همان تقسیم مساوی (با جمع دقیقاً برابر فضای خالی)
  const empty = shelfSpaceHeights({ ...custom, shelfHeights: [] }, band, 18)
  assert.equal(empty.reduce((a, b) => a + b, 0), clear)
  assert.ok(Math.abs(empty[0] - (band / 2 - 9)) <= 1 && Math.abs(empty[1] - (band / 2 - 9)) <= 1)
  // بدون قفسه: یک فضا به اندازه‌ی کل طبقه و جای قفسه‌ای نیست
  assert.deepEqual(shelfSpaceHeights({ ...custom, shelfCount: 0 }, band, 18), [band])
  assert.deepEqual(shelfPositions({ ...custom, shelfCount: 0 }, band, 18), [])
})

// هندسه‌ی ساده‌ی «بالای قوسی»: پنج‌ضلعی (0,0)-(600,0)-(600,500)-(300,600)-(0,500) با ضخامت ۱۸
function archPieceGeometry() {
  const front = [
    [0, 0, 18],
    [600, 0, 18],
    [600, 500, 18],
    [300, 600, 18],
    [0, 500, 18],
  ]
  const back = front.map(([u, v]) => [u, v, 0])
  const verts = [...front, ...back].flat()
  const tris = []
  ;[
    [0, 1, 2],
    [0, 2, 3],
    [0, 3, 4],
  ].forEach(([a, b, c]) => {
    tris.push(a, b, c)
    tris.push(a + 5, c + 5, b + 5)
  })
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5
    tris.push(i, i + 5, j + 5, i, j + 5, j)
  }
  return { name: 'بدنه قوسی', meshes: [{ color: '#d6b98c', vertices: verts, triangles: tris }] }
}

test('خروجی JSON اسکچ‌آپ هر یونیت را با گروه و قطعات و مختصات محلی می‌سازد', () => {
  const layout = sampleLayout()
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const names = Object.fromEntries(layout.placements.map((p) => [p.id, p.name]))
  const model = buildSketchupModel(layout, scene, { title: 'آشپزخانه', names })
  assert.equal(model.format, SKETCHUP_FORMAT)
  assert.equal(model.title, 'آشپزخانه')
  assert.equal(model.units.length, 3)
  const unit = model.units.find((u) => u.id === 'p1')
  assert.equal(unit.name, 'کابینت زمینی ۱')
  assert.equal(unit.origin.length, 3)
  assert.equal(unit.axes.length, 3)
  // محورهای یونیت روی دیوار جلو: x راست، y بالا، z عمق
  assert.deepEqual(unit.axes[1].map((n) => Math.round(n)), [0, 1, 0])
  // همه‌ی رأس‌ها در دستگاه محلی داخل ابعاد یونیت‌اند (u 0..600، v 0..720)
  const verts = unit.pieces.flatMap((pc) => pc.meshes.flatMap((m) => m.vertices))
  const us = verts.filter((_, i) => i % 3 === 0)
  const vs = verts.filter((_, i) => i % 3 === 1)
  const ws = verts.filter((_, i) => i % 3 === 2)
  assert.ok(Math.min(...us) <= 1 && Math.max(...us) >= 599, `عرض محلی (${Math.min(...us)}..${Math.max(...us)})`)
  assert.ok(Math.min(...vs) <= 1 && Math.max(...vs) >= 719, `ارتفاع محلی (${Math.min(...vs)}..${Math.max(...vs)})`)
  assert.ok(Math.min(...ws) <= 1 && Math.max(...ws) >= 560 && Math.max(...ws) <= 600, `عمق محلی (${Math.min(...ws)}..${Math.max(...ws)})`)
  // هر قطعه یک گروه با نام تمیز (بدون پیشوند نام یونیت) و رنگ hex
  assert.ok(unit.pieces.some((pc) => pc.name.includes('بغل چپ')))
  assert.ok(unit.pieces.every((pc) => !pc.name.startsWith('کابینت زمینی ۱ · ')))
  assert.ok(unit.pieces.every((pc) => pc.meshes.every((m) => /^#[0-9a-f]{6}$/.test(m.color))))
  // همان JSON دوباره خوانده می‌شود (رفت‌وبرگشت مدل)
  const back = parseSketchupEdits(sketchupModelJson(model))
  assert.equal(back.units.length, 3)
  assert.equal(back.units.find((u) => u.id === 'p1').pieces.length, unit.pieces.length)
})

test('تغییرات اسکچ‌آپ (قوس بالای یونیت) روی همان یونیت در سه‌بعدی، دوبعدی و انفجاری اعمال می‌شود', () => {
  const layout = sampleLayout()
  const edits = parseSketchupEdits(
    JSON.stringify({
      format: SKETCHUP_EDITS_FORMAT,
      version: 1,
      units: [
        { id: 'p1', name: 'کابینت زمینی ۱', pieces: [archPieceGeometry()] },
        { id: 'unknown-unit', name: 'ناشناخته', pieces: [archPieceGeometry()] },
      ],
    }),
  )
  const result = applySketchupEdits(layout, edits)
  assert.equal(result.applied.length, 1)
  assert.deepEqual(result.skipped, ['unknown-unit'])
  const p1 = result.layout.placements.find((p) => p.id === 'p1')
  assert.ok(hasCustomGeometry(p1))
  assert.equal(customGeometryUnits(result.layout).length, 1)

  // نمای دوبعدی جلو: بالاترین نقطه همان قوس (۶۰۰) و خط دور مرزی دارد
  const proj = frontProjection(p1.customGeometry.pieces)
  const maxV = Math.max(...proj.edges.map((e) => Math.max(e[1], e[3])))
  assert.equal(Math.round(maxV), 600)
  assert.ok(proj.triangles.length > 0)
  assert.ok(proj.triangles[0].depth <= proj.triangles[proj.triangles.length - 1].depth)

  // نمای سه‌بعدی: جای قطعات پارامتریک را همان مش دستی می‌گیرد (روی پاخور ۱۰۰ + قوس ۶۰۰)
  const scene = buildScene(result.layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const meshes = []
  scene.traverse((o) => {
    if (o.isMesh && o.userData.placementId === 'p1') meshes.push(o)
  })
  assert.equal(meshes.length, 1)
  assert.equal(meshes[0].userData.name, 'کابینت زمینی ۱ · بدنه قوسی')
  assert.equal(meshes[0].userData.pieceKey, 'custom-0')
  meshes[0].geometry.computeBoundingBox()
  assert.equal(Math.round(meshes[0].geometry.boundingBox.max.y), 700)
  // یونیت‌های دیگر دست‌نخورده می‌مانند
  let other = 0
  scene.traverse((o) => {
    if (o.isMesh && o.userData.placementId === 'p2') other += 1
  })
  assert.ok(other > 1)

  // نقشه‌ی انفجاری هم قطعه‌ی اسکچ‌آپ را نشان می‌دهد
  const ex = buildExplodedUnit(result.layout, p1, { thickness: 18, gaps: DEFAULT_GAPS, ties: DEFAULT_TIES, colors: {} })
  assert.ok(ex.parts.length >= 1)
  assert.ok(ex.parts.some((pt) => pt.name.includes('بدنه قوسی')))

  // حذف هندسه‌ی اسکچ‌آپ → برگشت به حالت پارامتریک
  const cleared = removeCustomGeometry(result.layout, 'p1')
  assert.equal(hasCustomGeometry(cleared.placements.find((p) => p.id === 'p1')), false)
  assert.equal(customGeometryUnits(cleared).length, 0)
})

test('فایل نامعتبر اسکچ‌آپ خطای فارسی می‌دهد و خروجی DAE یونیت را تودرتو گروه‌بندی می‌کند', () => {
  assert.throws(() => parseSketchupEdits('not json'), /JSON معتبر نیست/)
  assert.throws(() => parseSketchupEdits(JSON.stringify({ format: 'x' })), /خروجی تغییرات اسکچ‌آپ/)
  assert.throws(() => parseSketchupEdits(JSON.stringify({ format: SKETCHUP_EDITS_FORMAT, units: [] })), /هندسه‌ی معتبری/)
  assert.equal(normalizeColor([215, 185, 140]), '#d7b98c')
  assert.equal(normalizeColor('#ABC'), '#aabbcc')
  assert.equal(normalizeColor('رنگ'), '#cccccc')

  const layout = sampleLayout()
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const names = Object.fromEntries(layout.placements.map((p) => [p.id, p.name]))
  const xml = sceneToDae(scene, { title: 'آشپزخانه', names })
  assert.ok(xml.includes('<library_nodes>'))
  assert.ok(xml.includes('<node id="unitlib-0" name="کابینت زمینی ۱" type="NODE">'))
  assert.ok(xml.includes('<node id="module-0" name="کابینت زمینی ۱" type="NODE"><instance_node url="#unitlib-0"/></node>'))
})

test('خروجی اسکچ‌آپ ورق‌ها را وجه ۴ضلعی می‌فرستد نه دو مثلث', () => {
  const layout = sampleLayout()
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const names = Object.fromEntries(layout.placements.map((p) => [p.id, p.name]))
  const model = buildSketchupModel(layout, scene, { names })
  const meshes = model.units.flatMap((u) => u.pieces.flatMap((pc) => pc.meshes))
  const faceLens = meshes.flatMap((m) => m.faces.map((f) => f.length))
  assert.ok(faceLens.length > 0)
  assert.ok(faceLens.every((n) => n === 3 || n === 4), 'فقط مثلث یا چهارضلعی')
  assert.ok(faceLens.filter((n) => n === 4).length > faceLens.length / 2, 'بیشتر وجه‌ها ۴ضلعی‌اند')
  assert.ok(meshes.every((m) => m.triangles === undefined), 'مثلث‌های جدا در خروجی نمی‌آید')
  // هر چهارضلعی چهار رأس یکتا دارد و ضلع‌هایش دو به دو رأس مشترک دارند (مستطیل/چهارضلعی بسته)
  meshes.forEach((m) => {
    m.faces.forEach((f) => {
      assert.equal(new Set(f).size, f.length)
      f.forEach((idx) => assert.ok(idx >= 0 && idx * 3 + 2 < m.vertices.length))
    })
  })
})

test('بارگذاری تغییرات اسکچ‌آپ فقط یونیت‌های تغییرکرده را دستی می‌کند', () => {
  const layout = sampleLayout()
  const names = Object.fromEntries(layout.placements.map((p) => [p.id, p.name]))
  const build = (ly) => buildSketchupModel(ly, buildScene(ly, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET), { names })
  const baseline = build(layout)
  const unchanged = baseline.units
    .filter((u) => u.id !== 'p1')
    .map((u) => {
      const copy = JSON.parse(JSON.stringify(u))
      // خطای گرد کردن اسکچ‌آپ (۰٫۰۰۱mm) نباید «تغییر» حساب شود
      copy.pieces[0].meshes[0].vertices = copy.pieces[0].meshes[0].vertices.map((v) => v + 0.001)
      return copy
    })
  const edits = parseSketchupEdits(
    JSON.stringify({
      format: SKETCHUP_EDITS_FORMAT,
      version: 1,
      units: [{ id: 'p1', name: 'کابینت زمینی ۱', pieces: [archPieceGeometry()] }, ...unchanged],
    }),
  )
  const result = applySketchupEdits(layout, edits, { baseline })
  assert.deepEqual(result.applied.map((a) => a.id), ['p1'])
  assert.deepEqual(result.unchanged.map((a) => a.id).sort(), ['p2', 'p3'])
  assert.ok(hasCustomGeometry(result.layout.placements.find((p) => p.id === 'p1')))
  assert.equal(hasCustomGeometry(result.layout.placements.find((p) => p.id === 'p2')), false)
  assert.equal(hasCustomGeometry(result.layout.placements.find((p) => p.id === 'p3')), false)
  assert.equal(customGeometryUnits(result.layout).length, 1)

  // اگر چیزی تغییر نکرده باشد، هیچ یونیتی دستی نمی‌شود
  const noChange = parseSketchupEdits(
    JSON.stringify({ format: SKETCHUP_EDITS_FORMAT, version: 1, units: baseline.units.map((u) => JSON.parse(JSON.stringify(u))) }),
  )
  const same = applySketchupEdits(layout, noChange, { baseline })
  assert.equal(same.applied.length, 0)
  assert.equal(same.unchanged.length, 3)

  // خروجی دوباره از یونیت دستی هم همان هندسه را می‌دهد (رفت‌وبرگشت پایدار)
  const model2 = build(result.layout)
  const u1 = model2.units.find((u) => u.id === 'p1')
  assert.ok(u1.pieces[0].meshes[0].faces.length > 0)
  const edits2 = parseSketchupEdits(
    JSON.stringify({ format: SKETCHUP_EDITS_FORMAT, version: 1, units: [JSON.parse(JSON.stringify(u1))] }),
  )
  const again = applySketchupEdits(result.layout, edits2, { baseline: model2 })
  assert.equal(again.applied.length, 0)
  assert.deepEqual(again.unchanged.map((x) => x.id), ['p1'])
})

test('شیار ورق پشت روی دیوارهای قرینه (راست/چپ) پشت بغل و کف می‌ماند، نه جلوی پنل', () => {
  const base = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  for (const wall of ['front', 'right']) {
    const layout = {
      ...base,
      placements: [
        {
          id: 'c1',
          moduleId: 'coffee-bar',
          name: 'کافی بار',
          wall,
          offset: 0,
          elevation: 0,
          width: 900,
          height: 2100,
          depth: 560,
          hasFront: true,
          hasBack: true,
          floors: createCoffeeFloors(560),
        },
      ],
    }
    const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
    const parts = []
    scene.traverse((o) => {
      if (!o.isMesh || !o.userData || o.userData.placementId !== 'c1' || o.geometry.type !== 'ExtrudeGeometry') return
      parts.push(o)
    })
    assert.equal(parts.length, 3, `${wall}: بغل چپ/راست و کف شیاردارند`)
    parts.forEach((mesh) => {
      const pos = mesh.geometry.attributes.position
      const zs = []
      for (let i = 0; i < pos.count; i++) zs.push(Math.round((mesh.position.z + pos.getZ(i)) * 10) / 10)
      // لبه‌ی عقب (چسبیده به دیوار) z=0 و لبه‌ی جلو z=±560 است؛ شیار باید ۲۰–۲۳mm از عقب باشد
      const groove = zs.filter((z) => Math.abs(z) > 1 && Math.abs(Math.abs(z) - 560) > 1)
      assert.ok(groove.length > 0, `${wall}: ${mesh.userData.name} شیار دارد`)
      groove.forEach((z) => assert.ok(Math.abs(z) >= 15 && Math.abs(z) <= 30, `${wall}: شیار ${mesh.userData.name} باید پشت باشد، z=${z}`))
    })
  }
})

test('هندسه‌ی دستی اسکچ‌آپ: قطعه‌های درب/کشو/نما با «کمرنگ کردن درب‌ها» محو می‌شوند', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  const tri = (v) => ({ color: '#dddddd', vertices: v, triangles: [0, 1, 2] })
  layout.placements = [
    {
      id: 'p1',
      moduleId: 'coffee-bar',
      name: 'کافی بار',
      wall: 'front',
      offset: 0,
      elevation: 0,
      width: 600,
      height: 720,
      depth: 560,
      hasFront: true,
      hasBack: true,
      floors: [createFloor(560)],
      customGeometry: {
        pieces: [
          { name: 'بغل چپ', meshes: [tri([0, 0, 0, 18, 0, 0, 18, 720, 0])] },
          { name: 'درب لولا افقی', meshes: [tri([18, 0, 560, 582, 0, 560, 582, 720, 560])] },
          { name: 'جلوی کشو', meshes: [tri([18, 0, 561, 582, 0, 561, 582, 720, 561])] },
        ],
      },
    },
  ]
  const scene = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const doors = []
  const others = []
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData || o.userData.placementId !== 'p1') return
    ;(o.userData.isDoor ? doors : others).push(o.userData.name)
  })
  assert.ok(doors.some((n) => n.includes('درب لولا افقی')))
  assert.ok(doors.some((n) => n.includes('جلوی کشو')))
  assert.ok(others.some((n) => n.includes('بغل چپ')))
})

test('هندسه‌ی دستی قدیمی: شیار جلوی بغل/کف به پشت برمی‌گردد و به بقیه‌ی قطعه‌ها دست نمی‌خورد', () => {
  const D = 560
  // پنل با شیار قدیمی: صفحه‌های عمق ۰، ۵۳۷، ۵۴۰، ۵۶۰ (شیار نزدیک جلو)
  const legacy = [0, 0, 0, 18, 0, 0, 18, 0, 537, 10, 0, 537, 10, 0, 540, 18, 0, 540, 18, 0, D, 0, 0, D]
  // پنل سالم: ۰، ۲۰، ۲۳، ۵۶۰
  const healthy = [0, 0, 0, 18, 0, 0, 18, 0, 20, 10, 0, 20, 10, 0, 23, 18, 0, 23, 18, 0, D, 0, 0, D]
  // قطعه‌ی دیگر (درب) که نباید تغییر کند
  const door = [0, 0, 520, 10, 0, 520, 10, 0, 560]
  const mesh = (vertices) => ({ color: '#cccccc', vertices, triangles: [0, 1, 2] })
  const layout = {
    placements: [
      {
        id: 'c1',
        moduleId: 'coffee-bar',
        depth: D,
        customGeometry: {
          pieces: [
            { name: 'بغل چپ', meshes: [mesh(legacy)] },
            { name: 'بغل راست', meshes: [mesh(legacy)] },
            { name: 'کف', meshes: [mesh(healthy)] },
            { name: 'درب لولا افقی', meshes: [mesh(door)] },
          ],
        },
      },
    ],
  }
  const fixed = repairLegacyCustomGrooves(layout)
  assert.notEqual(fixed, layout)
  const pieces = fixed.placements[0].customGeometry.pieces
  const ws = (pc) => [...new Set(pc.meshes[0].vertices.filter((_, i) => i % 3 === 2).map((v) => Math.round(v * 10) / 10))].sort((a, b) => a - b)
  assert.deepEqual(ws(pieces[0]), [0, 20, 23, 560])
  assert.deepEqual(ws(pieces[1]), [0, 20, 23, 560])
  assert.deepEqual(ws(pieces[2]), [0, 20, 23, 560])
  assert.deepEqual(pieces[3].meshes[0].vertices, door)
  // بار دوم تغییری نمی‌دهد
  assert.equal(repairLegacyCustomGrooves(fixed), fixed)
})

test('یونیت کشودار: نام قطعه‌های هم‌نام شماره می‌خورند و مقایسه به نام/مثلث‌بندی وابسته نیست', () => {
  const layout = createDefaultLayout({ roomHeight: 2700, plinth: 100 })
  layout.placements = [
    {
      id: 'p1',
      moduleId: 'base-cabinet',
      name: 'کابینت زمینی ۱',
      wall: 'front',
      offset: 0,
      elevation: 0,
      width: 600,
      height: 720,
      depth: 560,
      hasFront: true,
      hasBack: true,
      floors: [{ ...createFloor(560), mode: 'drawer', drawerCount: 3 }],
    },
  ]
  const names = { p1: 'کابینت زمینی ۱' }
  const baseline = buildSketchupModel(layout, buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET), {
    names,
  })
  const unit = baseline.units[0]
  const pieceNames = unit.pieces.map((p) => p.name)
  assert.equal(new Set(pieceNames).size, pieceNames.length, 'نام قطعه‌های خروجی یکتاست')
  assert.ok(pieceNames.some((n) => n === 'بغل کشو سمت چپ ۱'))
  assert.ok(pieceNames.some((n) => n === 'بغل کشو سمت چپ ۲'))
  // شبیه‌سازی خروجی اسکچ‌آپ (نسخه‌ی قدیمی): وجه‌ها به مثلث با قطر دیگر تبدیل، نام‌های هم‌نام
  // با هم ادغام و در یک مش جمع می‌شوند (دقیقاً همان مشکلی که همه‌ی یونیت‌ها را «تغییرکرده» می‌کرد)
  const merged = new Map()
  unit.pieces.forEach((pc) => {
    const name = pc.name.replace(/ [۰-۹]+$/, '')
    if (!merged.has(name)) merged.set(name, new Map())
    const byColor = merged.get(name)
    pc.meshes.forEach((m) => {
      const triangles = []
      m.faces.forEach((f) => {
        if (f.length === 3) triangles.push(f[0], f[1], f[2])
        else if (f.length === 4) {
          const [a, b, c, d] = f
          triangles.push(a, b, d, b, c, d)
        }
      })
      if (!byColor.has(m.color)) byColor.set(m.color, { vertices: [], triangles: [], count: 0 })
      const target = byColor.get(m.color)
      const base = target.count
      m.vertices.forEach((v) => target.vertices.push(v))
      triangles.forEach((idx) => target.triangles.push(base + idx))
      target.count += m.vertices.length / 3
    })
  })
  const pieces = [...merged.entries()].map(([name, byColor]) => ({
    name,
    meshes: [...byColor.entries()].map(([color, data]) => ({ color, vertices: data.vertices, triangles: data.triangles })),
  }))
  const edits = parseSketchupEdits(
    JSON.stringify({ format: SKETCHUP_EDITS_FORMAT, version: 1, units: [{ id: 'p1', name: 'کابینت زمینی ۱', pieces }] }),
  )
  const res = applySketchupEdits(layout, edits, { baseline })
  assert.equal(res.applied.length, 0)
  assert.equal(res.unchanged.length, 1)
  assert.equal(hasCustomGeometry(res.layout.placements[0]), false)
})


// قطعه‌ی تازه‌ای که کاربر در اسکچ‌آپ به یونیت اضافه می‌کند (هندسه‌ی دستی) باید در لیست برش و
// ریز قطعات همان یونیت ردیف بگیرد؛ ولی قطعه‌های اصلی یونیت که همان ردیف‌های پارامتریک را دارند
// نباید دوباره ردیف بسازند (نام‌های سه‌بعدی با نام لیست برش فرق دارد و بعضی شماره‌دار شده‌اند).
function boxPiece(name, u0, u1, v0, v1, w0, w1) {
  const verts = [
    u0, v0, w0, u1, v0, w0, u1, v1, w0, u0, v1, w0,
    u0, v0, w1, u1, v0, w1, u1, v1, w1, u0, v1, w1,
  ]
  const tris = []
  const quad = (a, b, c, d) => tris.push(a, b, c, a, c, d)
  quad(0, 1, 2, 3)
  quad(4, 5, 6, 7)
  quad(0, 1, 5, 4)
  quad(1, 2, 6, 5)
  quad(2, 3, 7, 6)
  quad(3, 0, 4, 7)
  return { name, meshes: [{ color: '#e8ecf2', vertices: verts, triangles: tris }] }
}

test('قطعه‌ی تازه‌ی هندسه‌ی دستی اسکچ‌آپ در لیست برش ردیف می‌گیرد و قطعه‌های اصلی تکرار نمی‌شوند', () => {
  const base = sampleLayout()
  const scene = buildScene(base, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  const names = Object.fromEntries(base.placements.map((p) => [p.id, p.name]))
  const model = buildSketchupModel(base, scene, { names })
  const unit = model.units.find((u) => u.id === 'p1')
  const plainRows = partsOf(base).filter((r) => r.sourceId === 'p1')
  assert.ok(unit.pieces.length > 0)
  // تکه‌چوب تازه (۳۰۰×۲۰۰×۱۸) + یک درب تازه (۴۰۰×۶۰۰×۱۸) که با نامشان باید نما حساب شوند
  const pieces = [
    ...unit.pieces,
    boxPiece('تکه چوب', 50, 250, 100, 400, 20, 38),
    boxPiece('درب چوبی', 300, 400, 0, 600, 20, 38),
  ]
  const layout = {
    ...base,
    placements: base.placements.map((p) =>
      p.id === 'p1' ? { ...p, customGeometry: { source: 'sketchup', pieces } } : p,
    ),
  }
  const rows = partsOf(layout).filter((r) => r.sourceId === 'p1')
  // فقط دو ردیف تازه اضافه می‌شود؛ نه ۲۰ قطعه‌ی اصلی دوباره ردیف می‌سازند نه چیزی کم می‌شود
  assert.equal(rows.length, plainRows.length + 2, `rows=${rows.length} plain=${plainRows.length}`)
  const board = rows.find((r) => r.partName === 'تکه چوب')
  assert.ok(board, 'ردیف تکه چوب ساخته شد')
  assert.equal(board.moduleName, 'کابینت زمینی ۱')
  assert.equal(board.length, 300)
  assert.equal(board.width, 200)
  assert.equal(board.quantity, 1)
  assert.equal(board.material, 'body')
  const door = rows.find((r) => r.partName === 'درب چوبی')
  assert.ok(door)
  assert.equal(door.material, 'facade')
  assert.equal(door.length, 600)
  assert.equal(door.width, 100)
  // یونیت‌های دیگر دست‌نخورده‌اند و ردیف‌های تازه با ادغام چیدمان (mergeParts) هم می‌مانند
  assert.equal(partsOf(layout).filter((r) => r.sourceId === 'p2').length, partsOf(base).filter((r) => r.sourceId === 'p2').length)
  const merged = mergeParts(rows, partsOf(layout).filter((r) => r.sourceId === 'p1'))
  assert.ok(merged.some((r) => r.partName === 'تکه چوب'))
  assert.ok(merged.some((r) => r.partName === 'درب چوبی'))
})

// ---------- فاز ۱ سبک کلاسیک: پروفیل تزئینی خطی تاج و پاخور ----------
test('کاتالوگ پروفیل‌های تزئینی: مقطع نرمال، هم‌نوع بودن و مقیاس با ارتفاع', () => {
  assert.ok(PROFILE_SHAPES.length >= 6)
  for (const s of PROFILE_SHAPES) {
    assert.ok(s.id && s.name && s.ratio > 0 && s.ratio < 2 && s.points.length >= 4, `پروفیل ${s.id} ناقص است`)
    for (const [w, v] of s.points) assert.ok(w >= 0 && w <= 1 && v >= 0 && v <= 1, `مقطع ${s.id} خارج از ۰..۱ است`)
  }
  assert.equal(profileShape('crown-classic').kind, 'crown')
  assert.equal(profileShape('nope'), null)
  assert.equal(profileShapeOf({ shapeId: 'plinth-classic' }, 'crown'), null)
  assert.equal(profileShapeOf({ shapeId: '' }, 'crown'), null)
  assert.equal(profileShapeOf({ shapeId: 'crown-classic' }, 'crown').id, 'crown-classic')
  const out = profileOutline(profileShape('crown-classic'), 80)
  assert.equal(out.height, 80)
  assert.equal(out.depth, Math.round(80 * 0.65))
  assert.equal(Math.max(...out.points.map((p) => p[1])), 80)
  assert.equal(Math.max(...out.points.map((p) => p[0])), out.depth)
  // سقف پیش‌آمدگی: پاخور بلند بیشتر از عقب‌نشینی پاخور جلو نمی‌زند
  assert.equal(profileOutline(profileShape('plinth-classic'), 200, KICK_SETBACK).depth, KICK_SETBACK)
})

test('پروفیل تزئینی تاج و پاخور: ردیف متری به جای ورق و متراژ درست', () => {
  const layout = sampleLayout()
  layout.crown = 80
  const crownProfile = { ...DEFAULT_CROWN_PROFILE, shapeId: 'crown-classic', pricePerMeter: 250000 }
  const plinthProfile = { ...DEFAULT_PLINTH_PROFILE, shapeId: 'plinth-classic', pricePerMeter: 180000 }
  const parts = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, crownProfile, plinthProfile)
  const crown = parts.filter((p) => p.material === 'profile' && p.profileKind === 'crown')
  const plinth = parts.filter((p) => p.material === 'profile' && p.profileKind === 'plinth')
  assert.equal(crown.length, 1)
  assert.equal(plinth.length, 1)
  assert.equal(crown[0].length, 900)
  assert.equal(crown[0].width, Math.round(80 * 0.65))
  assert.equal(plinth[0].length, 1200)
  assert.equal(plinth[0].width, Math.round(100 * 0.32))
  assert.ok(crown[0].partName.includes('تاج کلاسیک'))
  assert.ok(plinth[0].partName.includes('پاخور کلاسیک'))
  // ردیف ورق ساده‌ی تاج/پاخور دیگر ساخته نمی‌شود
  assert.equal(parts.filter((p) => p.material === 'crown' || p.material === 'plinth').length, 0)
  // متراژ متری پروفیل‌ها و صفر بودن سهم آن‌ها در مساحت ورق‌ها
  assert.deepEqual(profileMeters(parts), { crown: 0.9, plinth: 1.2 })
  const areas = sumAreaByMaterial(parts)
  assert.equal('profile' in areas, false)
  assert.equal(areas.crown, 0)
  assert.equal(areas.plinth, 0)
  // چیدمان ورق پروفیل را نمی‌چیند
  const nest = nestParts(parts, SHEET_MAP)
  assert.equal(nest.materials.some((m) => m.material === 'profile'), false)
  // بدون پروفیل، همان رفتار قبلی (ردیف ورق ساده)
  const plain = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES)
  assert.equal(plain.filter((p) => p.material === 'crown').length, 1)
  assert.equal(plain.filter((p) => p.material === 'plinth').length, 1)
  assert.equal(plain.filter((p) => p.material === 'profile').length, 0)
})

test('پروفیل پاخور: اجرای همان محدوده‌ی ورق پاخور با مبنای خط جلوی پاخور', () => {
  const layout = sampleLayout()
  const runs = plinthProfileRuns(layout)
  assert.equal(runs.length, 1)
  assert.equal(runs[0].wall, 'front')
  assert.equal(runs[0].length, 1200)
  assert.equal(runs[0].height, 100)
  assert.equal(runs[0].back, 560 - KICK_SETBACK)
  assert.equal(runs[0].maxDepth, KICK_SETBACK)
})

test('پیش‌فاکتور: ردیف پروفیل تزئینی بر حسب متر و قیمت هر متر', () => {
  const layout = sampleLayout()
  layout.crown = 80
  const crownProfile = { ...DEFAULT_CROWN_PROFILE, shapeId: 'crown-classic', pricePerMeter: 250000 }
  const plinthProfile = { ...DEFAULT_PLINTH_PROFILE, shapeId: 'plinth-classic', pricePerMeter: 180000 }
  const parts = generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, crownProfile, plinthProfile)
  const est = estimateRows({
    layout,
    parts,
    sheetMap: SHEET_MAP,
    countertop: DEFAULT_COUNTERTOP,
    plinthSheet: DEFAULT_PLINTH_SHEET,
    crownSheet: DEFAULT_CROWN_SHEET,
    crownProfile,
    plinthProfile,
    hardwareList: [],
    estimate: {},
    cnc: {},
    cncUsage: null,
    edgeBands: [],
    edgeBandIds: {},
  })
  const crownRow = est.rows.find((r) => r.key === 'crownProfile')
  const plinthRow = est.rows.find((r) => r.key === 'plinthProfile')
  assert.ok(crownRow && plinthRow)
  assert.equal(crownRow.unit, 'متر')
  assert.equal(crownRow.quantity, 0.9)
  assert.equal(crownRow.unitPrice, 250000)
  assert.equal(crownRow.total, 225000)
  assert.equal(plinthRow.unit, 'متر')
  assert.equal(plinthRow.quantity, 1.2)
  assert.equal(plinthRow.total, 216000)
  assert.equal(est.rows.some((r) => r.key === 'crown' || r.key === 'plinth'), false)
})

test('نمای سه‌بعدی: تاج و پاخور پروفیلی به شکل مقطع اکسترودشده ساخته می‌شوند', () => {
  const layout = sampleLayout()
  layout.crown = 80
  const crownProfile = { ...DEFAULT_CROWN_PROFILE, shapeId: 'crown-classic' }
  const plinthProfile = { ...DEFAULT_PLINTH_PROFILE, shapeId: 'plinth-classic' }
  const content = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, { crownProfile, plinthProfile })
  const byName = (name) => {
    const list = []
    content.traverse((obj) => {
      if (obj.isMesh && obj.userData.name === name) list.push(obj)
    })
    return list
  }
  const crown = byName('تاج')
  const plinth = byName('پاخور')
  assert.equal(crown.length, 1)
  assert.equal(plinth.length, 1)
  assert.equal(crown[0].geometry.type, 'ExtrudeGeometry')
  assert.equal(plinth[0].geometry.type, 'ExtrudeGeometry')
  // بدون پروفیل، همان نوار ساده (جعبه) قبلی می‌آید
  const plain = buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET)
  let plainCrown = null
  plain.traverse((obj) => {
    if (obj.isMesh && obj.userData.name === 'تاج') plainCrown = obj
  })
  assert.ok(plainCrown)
  assert.notEqual(plainCrown.geometry.type, 'ExtrudeGeometry')
})

test('پروفیل تزئینی در داده‌ی پیش‌فرض و نرمال‌سازی داده‌ی قدیمی', () => {
  const data = createDefaultData()
  assert.deepEqual(data.crownProfile, DEFAULT_CROWN_PROFILE)
  assert.deepEqual(data.plinthProfile, DEFAULT_PLINTH_PROFILE)
  const normalized = normalizeData({ crownProfile: { shapeId: 'crown-classic', pricePerMeter: 120 } })
  assert.equal(normalized.crownProfile.shapeId, 'crown-classic')
  assert.equal(normalized.crownProfile.pricePerMeter, 120)
  assert.equal(normalized.plinthProfile.shapeId, 'plinth-classic')
  // داده‌ی فاز ۱ (shapeId خالی) و قیمت منفی به مدل پیش‌فرض و ۰ مهاجرت می‌کند
  const migrated = profileSettingOf({ shapeId: '', pricePerMeter: -5 }, DEFAULT_CROWN_PROFILE)
  assert.equal(migrated.shapeId, 'crown-classic')
  assert.equal(migrated.pricePerMeter, 0)
  const old = normalizeData({ projects: [] })
  assert.equal(old.crownProfile.shapeId, 'crown-classic')
  assert.equal(old.plinthProfile.shapeId, 'plinth-classic')
})

test('سبک پروژه: مدرن و کلاسیک جدا از هم؛ کلاسیک = پروفیل تزئینی + دکور درب', () => {
  assert.deepEqual(PROJECT_STYLES.map((s) => s.id), ['modern', 'classic'])
  assert.equal(styleOf({}), 'modern')
  assert.equal(styleOf({ style: 'classic' }), 'classic')
  // داده‌ی قدیمی با مقدار simple هم مدرن حساب می‌شود
  assert.equal(styleOf({ style: 'simple' }), 'modern')
  assert.equal(styleOf({ style: 'xyz' }), 'modern')
  assert.equal(defaultShapeId('crown'), 'crown-classic')
  assert.equal(defaultShapeId('plinth'), 'plinth-classic')
  const data = createDefaultData()
  // سبک مدرن: نه پروفیلی، نه دکور درب
  assert.deepEqual(styleConfigFor({ style: 'modern' }, data), { crownProfile: null, plinthProfile: null, doorDecor: null })
  assert.deepEqual(styleConfigFor(null, data), { crownProfile: null, plinthProfile: null, doorDecor: null })
  // سبک کلاسیک: مدل و قیمت پیش‌فرض انبار + دکور درب پیش‌فرض (قاب داخلی، قاب ۶۰، عمق ۸)
  const classic = styleConfigFor({ style: 'classic' }, data)
  assert.equal(classic.crownProfile.shapeId, 'crown-classic')
  assert.equal(classic.plinthProfile.shapeId, 'plinth-classic')
  assert.equal(classic.doorDecor.mode, 'frame-in')
  assert.equal(classic.doorDecor.frame, 60)
  assert.equal(classic.doorDecor.depth, 8)
  // مدل ذخیره‌شده‌ی معتبر حفظ می‌شود؛ مدل غیرهم‌نوع (تاج برای پاخور) به پیش‌فرض همان نوع برمی‌گردد
  const custom = styleConfigFor(
    { style: 'classic', classic: { doorDecor: 'depth-out', marginX: 70, marginY: 90, panelThickness: 12 } },
    {
      ...data,
      crownProfile: { shapeId: 'crown-step', pricePerMeter: 90000 },
      plinthProfile: { shapeId: 'crown-step', pricePerMeter: 0 },
    },
  )
  assert.equal(custom.crownProfile.shapeId, 'crown-step')
  assert.equal(custom.crownProfile.pricePerMeter, 90000)
  assert.equal(custom.plinthProfile.shapeId, 'plinth-classic')
  assert.equal(custom.doorDecor.mode, 'depth-out')
  assert.equal(custom.doorDecor.marginX, 70)
  assert.equal(custom.doorDecor.marginY, 90)
  assert.equal(custom.doorDecor.thickness, 12)
  // تولید قطعات با تنظیمات مؤثر: کلاسیک → ردیف متری، مدرن → ردیف ورق ساده
  const layout = sampleLayout()
  layout.crown = 80
  const make = (cfg) =>
    generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, cfg.crownProfile, cfg.plinthProfile, cfg.doorDecor)
  const classicParts = make(classic)
  assert.equal(classicParts.filter((p) => p.material === 'profile').length, 2)
  assert.deepEqual(profileMeters(classicParts), { crown: 0.9, plinth: 1.2 })
  const modernParts = make(styleConfigFor({ style: 'modern' }, data))
  assert.equal(modernParts.filter((p) => p.material === 'profile').length, 0)
  assert.equal(modernParts.filter((p) => p.material === 'crown').length, 1)
  assert.equal(modernParts.filter((p) => p.material === 'plinth').length, 1)
})

test('دکور درب کلاسیک — قاب داخلی و عمق داخلی (CNC): یک ردیف درب و متر طول مسیر فرز', () => {
  assert.deepEqual(DOOR_DECORS.map((d) => d.id), ['none', 'frame-in', 'frame-out', 'depth-in', 'depth-out'])
  // بدون دکور: همان درب صاف، بدون اطلاعات فرز
  assert.deepEqual(doorDecorRows('درب', 598, 718, { ...DEFAULT_DOOR_DECOR, mode: 'none' }), [
    { partName: 'درب', length: 598, width: 718, quantity: 1 },
  ])
  // قاب داخلی ۶۰: بازشو ۴۷۸×۵۹۸؛ مسیر فرز = دور تا دور بازشو = ۲٫۱۵ متر
  const frameDecor = { ...DEFAULT_DOOR_DECOR, mode: 'frame-in', frame: 60, depth: 8 }
  const frameIn = doorDecorParts(598, 718, frameDecor)
  assert.deepEqual(frameIn.inner, { width: 478, height: 598 })
  assert.equal(frameIn.cncMeters, 2.15)
  const rowsIn = doorDecorRows('درب لولا افقی', 598, 718, frameDecor)
  assert.equal(rowsIn.length, 1) // یک تکه؛ ترکه‌ی جدا ندارد
  assert.equal(rowsIn[0].partName, 'درب لولا افقی')
  assert.equal(rowsIn[0].length, 598)
  assert.equal(rowsIn[0].width, 718)
  assert.equal(rowsIn[0].cnc, 2.15)
  assert.equal(rowsIn[0].cncMode, 'frame-in')
  assert.equal(rowsIn[0].cncDepth, 8)
  // عمق داخلی: حاشیه‌ی افقی ۸۰ و عمودی ۷۰ → ناحیه ۴۳۸×۵۷۸؛ مسیر = دور تا دور + مساحت ÷ پیش‌روی ۱۰mm
  const depthDecor = { ...DEFAULT_DOOR_DECOR, mode: 'depth-in', marginX: 80, marginY: 70, depth: 6, stepover: 10 }
  const dIn = doorDecorParts(598, 718, depthDecor)
  assert.deepEqual(dIn.inner, { width: 438, height: 578 })
  const expectMeters = Math.round(((2 * (438 + 578) + (438 * 578) / 10) / 1000) * 100) / 100
  assert.equal(dIn.cncMeters, expectMeters)
  const rowsDepthIn = doorDecorRows('درب لولا افقی', 598, 718, depthDecor)
  assert.equal(rowsDepthIn.length, 1)
  assert.equal(rowsDepthIn[0].cncMode, 'depth-in')
  assert.equal(rowsDepthIn[0].cncStepover, 10)
  assert.equal(rowsDepthIn[0].cnc, expectMeters)
  // لیست برش کابینت: درب صاف «عرض × ارتفاع» است؛ با قاب داخلی همان یک ردیف + اطلاعات فرز
  const cab = { id: 'c1', moduleId: 'base-cabinet', name: 'کابینت زمینی', wall: 'front', offset: 0, elevation: 0, width: 600, height: 720, depth: 560, hasFront: true, hasBack: true }
  const plainRows = cabinetPartRows(cab, 18).filter((r) => r.material === 'facade')
  assert.equal(plainRows.length, 1)
  assert.equal(plainRows[0].partName, 'درب لولا افقی')
  assert.equal(plainRows[0].length, 598)
  assert.equal(plainRows[0].width, 718)
  const frameRows = cabinetPartRows(cab, 18, DEFAULT_GAPS, null, null, DEFAULT_HANDLE_PROFILE, frameDecor).filter((r) => r.material === 'facade')
  assert.equal(frameRows.length, 1)
  assert.equal(frameRows[0].length, 598)
  assert.equal(frameRows[0].width, 718)
  assert.equal(frameRows[0].cncMode, 'frame-in')
  // جمع متراژ CNC از ردیف‌های همان قطعه (با تعداد) مبنای ردیف پیش‌فاکتور است
  const cnc = doorCncMeters([{ ...frameRows[0], quantity: 2 }])
  assert.equal(cnc.frameIn, Math.round(frameRows[0].cnc * 2 * 100) / 100)
  assert.equal(cnc.depthIn, 0)
  assert.equal(doorCncMeters([{ ...rowsDepthIn[0], quantity: 2 }]).stepover, 10)
  // درب خیلی کوتاه (بازشوی کمتر از ۴۰mm) → قاب داخلی اعمال نمی‌شود و درب صاف می‌ماند
  assert.equal(doorDecorParts(598, 140, { ...DEFAULT_DOOR_DECOR, mode: 'frame-in', frame: 60 }), null)
  assert.equal(doorDecorRows('درب', 598, 140, { ...DEFAULT_DOOR_DECOR, mode: 'frame-in', frame: 60 }).length, 1)
})

test('دکور درب کلاسیک — قاب خارجی (ساده/فارسی‌بر) و عمق خارجی (پنل برجسته)', () => {
  // قاب خارجی ساده: درب زیرکار کامل + ۲ ترکه‌ی عمودی و ۲ ترکه‌ی افقی؛ قاب با فاصله از لبه‌های درب می‌نشیند
  // (marginX=40، marginY=50) → بیرونی قاب ۵۱۸×۶۱۸ و بازشوی داخل قاب ۳۹۸×۴۹۸
  const butt = { ...DEFAULT_DOOR_DECOR, mode: 'frame-out', frame: 60, join: 'butt', thickness: 8, marginX: 40, marginY: 50 }
  const rowsButt = doorDecorRows('درب لولا افقی', 598, 718, butt)
  assert.deepEqual(
    rowsButt.map((r) => [r.partName, r.length, r.width, r.quantity]),
    [
      ['درب لولا افقی', 598, 718, 1],
      ['درب لولا افقی · قاب روکار عمودی', 618, 60, 2],
      ['درب لولا افقی · قاب روکار افقی', 398, 60, 2],
    ],
  )
  assert.equal(rowsButt[1].thickness, 8)
  assert.equal(rowsButt[1].miter, undefined)
  // فارسی‌بر ۴۵°: طول ترکه روی لبه‌ی بیرونی = کل عرض بیرونی قاب (۵۱۸)؛ برش از فاصله‌ی عرض قاب از هر سر
  const rowsMiter = doorDecorRows('درب لولا افقی', 598, 718, { ...butt, join: 'miter' })
  assert.deepEqual(
    rowsMiter.map((r) => [r.partName, r.length, r.width]),
    [
      ['درب لولا افقی', 598, 718],
      ['درب لولا افقی · قاب روکار عمودی · فارسی‌بر ۴۵°', 618, 60],
      ['درب لولا افقی · قاب روکار افقی · فارسی‌بر ۴۵°', 518, 60],
    ],
  )
  assert.equal(rowsMiter[1].miter, 45)
  assert.equal(rowsMiter[2].miter, 45)
  assert.equal(rowsMiter[1].miterAt, 60)
  assert.deepEqual(rowsMiter[2].miterSides, ['top', 'bottom'])
  // عمق خارجی: درب کامل + پنل برجسته‌ی وسط، نوار لبه‌ی چهار طرف، ضخامت از تنظیمات
  const out = { ...DEFAULT_DOOR_DECOR, mode: 'depth-out', marginX: 80, marginY: 70, thickness: 12 }
  const rowsOut = doorDecorRows('درب لولا افقی', 598, 718, out)
  assert.deepEqual(
    rowsOut.map((r) => [r.partName, r.length, r.width, r.quantity]),
    [
      ['درب لولا افقی', 598, 718, 1],
      ['درب لولا افقی · پنل برجسته', 438, 578, 1],
    ],
  )
  assert.equal(rowsOut[1].edges, 'TBLR')
  assert.equal(rowsOut[1].thickness, 12)
  // نوار لبه‌ی پنل برجسته = چهار طرف خودش
  const band = bandMeters(rowsOut[1].edges, rowsOut[1].length, rowsOut[1].width)
  // (bandMeters هر ردیف را تا ۰٫۰۱ متر گرد می‌کند)
  assert.ok(Math.abs(Math.round(band * 1000) - 2 * (438 + 578)) <= 10)
  // تولید قطعات کامل: مساحت نما در قاب داخلی برابر درب صاف است؛ در قاب خارجی و پنل برجسته بیشتر
  const layout = sampleLayout()
  const mk = (decor) =>
    generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, null, null, decor)
  const flatArea = sumAreaByMaterial(mk({ ...DEFAULT_DOOR_DECOR, mode: 'none' })).facade
  const frameInArea = sumAreaByMaterial(mk({ ...DEFAULT_DOOR_DECOR, mode: 'frame-in' })).facade
  const frameOutArea = sumAreaByMaterial(mk(butt)).facade
  const depthOutArea = sumAreaByMaterial(mk(out)).facade
  assert.equal(frameInArea.toFixed(3), flatArea.toFixed(3))
  assert.ok(frameOutArea > flatArea)
  assert.ok(depthOutArea > flatArea)
  assert.ok(mk(butt).some((r) => r.partName.endsWith('قاب روکار عمودی')))
  assert.ok(mk(out).some((r) => r.partName.endsWith('پنل برجسته')))
})

test('تنظیمات سبک کلاسیک: پیش‌فرض و مقدار امن دکور درب', () => {
  assert.deepEqual(classicStyleOf({}), DEFAULT_CLASSIC_STYLE)
  assert.equal(DEFAULT_CLASSIC_STYLE.doorDecor, 'frame-in')
  // تنظیمات دکور درب حالا روی خود پروژه است (project.classic)، نه داده‌ی گلوبال انبار
  assert.equal('classicStyle' in createDefaultData(), false)
  assert.deepEqual(normalizeData({}).projects, [])
  // مهاجرت: داده‌ی قدیمی گلوبال classicStyle به پروژه‌هایی که classic ندارند منتقل می‌شود
  const migrated = normalizeData({
    classicStyle: { doorDecor: 'depth-out', marginX: 75 },
    projects: [{ id: 'p1', name: 'پ' }, { id: 'p2', name: 'ق', classic: { doorDecor: 'none' } }],
  })
  assert.equal(migrated.projects[0].classic.doorDecor, 'depth-out')
  assert.equal(migrated.projects[0].classic.marginX, 75)
  assert.equal(migrated.projects[1].classic.doorDecor, 'none')
  assert.equal('classicStyle' in migrated, false)
  assert.deepEqual(
    classicStyleOf({ doorDecor: 'depth-out', doorFrame: 70, frameJoin: 'miter', cncDepth: 6, marginX: 80, marginY: 90, panelThickness: 12, cncStepover: 15 }),
    { doorDecor: 'depth-out', doorFrame: 70, frameJoin: 'miter', cncDepth: 6, marginX: 80, marginY: 90, panelThickness: 12, cncStepover: 15 },
  )
  // خارج از بازه → هم‌مرز؛ ناشناخته → پیش‌فرض
  assert.deepEqual(classicStyleOf({ doorDecor: 'xyz', doorFrame: 5, frameJoin: 'x', cncDepth: 99, marginX: 900, panelThickness: 500, cncStepover: 1 }), {
    doorDecor: 'frame-in',
    doorFrame: 20,
    frameJoin: 'butt',
    cncDepth: 16,
    marginX: 500,
    marginY: 60,
    panelThickness: 50,
    cncStepover: 2,
  })
  // داده‌ی فاز ۲ اولیه (فقط doorFrame) → دکور پیش‌فرض «قاب داخلی» با همان عرض قاب
  const legacy = classicStyleOf({ doorFrame: 50 })
  assert.equal(legacy.doorDecor, 'frame-in')
  assert.equal(legacy.doorFrame, 50)
  // متن توضیحی نوار سبک پروژه
  assert.ok(doorDecorText({ ...DEFAULT_DOOR_DECOR, mode: 'frame-out', join: 'miter', frame: 55 }).includes('55'))
  assert.ok(doorDecorText({ mode: 'none' }).includes('بدون دکور'))
  assert.ok(doorDecorText({ ...DEFAULT_DOOR_DECOR, mode: 'depth-out', marginX: 75, marginY: 85 }).includes('85'))
})

test('دکور درب کلاسیک در سه‌بعدی: هر حالت دو شکل تمیز (قاب/پنل یک‌تکه بدون درز) با همان pieceKey', () => {
  const layout = sampleLayout()
  const doorsOf = (scene) => {
    const list = []
    scene.traverse((obj) => {
      if (obj.isMesh && obj.userData.isDoor && String(obj.userData.pieceKey || '').startsWith('piece-')) list.push(obj)
    })
    return list
  }
  const sceneOf = (decor) =>
    buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, decor ? { doorDecor: decor } : {})
  const flat = doorsOf(sceneOf(null)).length
  assert.ok(flat > 0)
  const sizeOf = (mesh) => {
    mesh.geometry.computeBoundingBox()
    const b = mesh.geometry.boundingBox
    return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => Math.round(v))
  }
  // بدون دکور: مثل درب صاف
  assert.equal(doorsOf(sceneOf({ ...DEFAULT_DOOR_DECOR, mode: 'none' })).length, flat)
  // هر چهار حالت دکوردار: دقیقاً ۲ شکل تمیز برای هر درب — قاب/پنل یک‌تکه است و درز ترکه ندارد
  for (const mode of ['frame-in', 'depth-in', 'frame-out', 'depth-out']) {
    assert.equal(doorsOf(sceneOf({ ...DEFAULT_DOOR_DECOR, mode })).length, flat * 2, mode)
  }
  // شکل‌های یک درب مشخص (همه‌ی مش‌های همان placement و همان pieceKey)
  const perDoor = (scene) => {
    const list = doorsOf(scene)
    const { pieceKey, placementId } = list[0].userData
    return list.filter((m) => m.userData.pieceKey === pieceKey && m.userData.placementId === placementId)
  }
  // قاب خارجی: دقیقاً هم‌ساختار عمق خارجی — درب تخت (۱۸mm) + یک قطعه‌ی برجسته‌ی قاب (اکسترود یک‌تکه به ضخامت قاب)
  // که با فاصله از لبه‌های درب (marginX/marginY) روی سطح جلو می‌نشیند
  const out = perDoor(sceneOf({ ...DEFAULT_DOOR_DECOR, mode: 'frame-out' }))
  const ringOut = out.find((m) => m.geometry.type === 'ExtrudeGeometry')
  const doorOut = out.find((m) => m.geometry.type === 'BoxGeometry')
  assert.equal(sizeOf(ringOut)[2], DEFAULT_DOOR_DECOR.thickness)
  assert.equal(sizeOf(doorOut)[2], 18)
  assert.equal(sizeOf(ringOut)[0], sizeOf(doorOut)[0] - 2 * DEFAULT_DOOR_DECOR.marginX)
  assert.equal(sizeOf(ringOut)[1], sizeOf(doorOut)[1] - 2 * DEFAULT_DOOR_DECOR.marginY)
  // اتصال فارسی‌بر/ساده در لیست برش فرق دارد ولی شکل سه‌بعدی قاب یکی است (بدون خط مورب)
  const miterOut = perDoor(sceneOf({ ...DEFAULT_DOOR_DECOR, mode: 'frame-out', join: 'miter' }))
  assert.equal(miterOut.length, 2)
  assert.equal(miterOut.filter((m) => m.geometry.type === 'ExtrudeGeometry').length, 1)
  // قاب داخلی: حلقه‌ی قاب در ضخامت کامل درب + وسطِ فرورفته به عمق فرز و ابعاد بازشوی قاب
  const inn = doorsOf(sceneOf({ ...DEFAULT_DOOR_DECOR, mode: 'frame-in' }))
  const ringIn = inn.find((m) => m.geometry.type === 'ExtrudeGeometry')
  const centerIn = inn.find((m) => m.geometry.type === 'BoxGeometry')
  assert.equal(sizeOf(ringIn)[2], 18)
  assert.equal(sizeOf(centerIn)[2], 18 - DEFAULT_DOOR_DECOR.depth)
  assert.equal(sizeOf(centerIn)[0], sizeOf(ringIn)[0] - 2 * DEFAULT_DOOR_DECOR.frame)
  assert.equal(sizeOf(centerIn)[1], sizeOf(ringIn)[1] - 2 * DEFAULT_DOOR_DECOR.frame)
})

test('پیش‌فاکتور: کار CNC درب‌های سبک کلاسیک (قاب داخلی و عمق داخلی) بر حسب متر مسیر', () => {
  const layout = sampleLayout()
  const mk = (decor) =>
    generateParts(layout, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, DEFAULT_GAPS, DEFAULT_TIES, DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, null, null, decor)
  const estOf = (parts) =>
    estimateRows({
      layout,
      parts,
      sheetMap: SHEET_MAP,
      countertop: DEFAULT_COUNTERTOP,
      plinthSheet: DEFAULT_PLINTH_SHEET,
      crownSheet: DEFAULT_CROWN_SHEET,
      hardwareList: [],
      estimate: {},
      cnc: { cncPerMeter: 100000, bendPerMeter: 0 },
      cncUsage: null,
      edgeBands: [],
      edgeBandIds: {},
    })
  // بدون دکور: ردیف CNC درب نیست
  const plain = estOf(mk(null))
  assert.ok(!plain.rows.some((r) => String(r.key).startsWith('doorCnc')))
  // قاب داخلی: سه درب sampleLayout، قاب ۶۰ → ردیف «کار CNC قاب داخلی درب‌ها» با متر مسیر و قیمت هر متر
  const frameParts = mk({ ...DEFAULT_DOOR_DECOR, mode: 'frame-in', frame: 60, depth: 8 })
  const cnc = doorCncMeters(frameParts)
  assert.ok(cnc.frameIn > 0)
  const estFrame = estOf(frameParts)
  const row = estFrame.rows.find((r) => r.key === 'doorCncFrame')
  assert.ok(row)
  assert.equal(row.unit, 'متر')
  assert.equal(row.quantity, cnc.frameIn)
  assert.equal(row.unitPrice, 100000)
  assert.equal(row.total, Math.round(cnc.frameIn * 100000 * 100) / 100)
  assert.ok(row.detail.includes('متر مسیر فرز'))
  assert.ok(!estFrame.rows.some((r) => r.key === 'doorCncDepth'))
  // عمق داخلی: متر مسیر از مساحت خال (÷ پیش‌روی پاس) + توضیح برای اپراتور
  const depthParts = mk({ ...DEFAULT_DOOR_DECOR, mode: 'depth-in', marginX: 60, marginY: 60, depth: 8, stepover: 10 })
  const cncDepth = doorCncMeters(depthParts)
  assert.ok(cncDepth.depthIn > cncDepth.frameIn)
  const estDepth = estOf(depthParts)
  const rowD = estDepth.rows.find((r) => r.key === 'doorCncDepth')
  assert.ok(rowD)
  assert.equal(rowD.unit, 'متر')
  assert.equal(rowD.quantity, cncDepth.depthIn)
  assert.ok(rowD.detail.includes('پیش‌روی 10 mm'), JSON.stringify(rowD.detail))
  // ردیف CNC درست بعد از ردیف تاج می‌آید
  const keys = estDepth.rows.map((r) => r.key)
  assert.equal(keys.indexOf('doorCncDepth'), keys.findIndex((k) => k === 'crown' || k === 'crownProfile') + 1)
})

test('رندر واقع‌گرا: بافت چوب (اسلات‌ها، بافت آماده، متریال و UV میلی‌متری)', () => {
  // --- مقدار امن اسلات‌ها و برچسب‌ها ---
  assert.deepEqual(WOOD_SLOTS.map((s) => s.id), ['facade', 'body', 'sheet'])
  assert.deepEqual(woodOf(null), { facade: '', body: '', sheet: '' })
  assert.deepEqual(woodOf({ facade: 'preset:oak', body: 'img:abc', sheet: 'preset:nope' }), {
    facade: 'preset:oak',
    body: 'img:abc',
    sheet: '',
  })
  assert.equal(woodRefLabel('preset:walnut'), 'گردو')
  assert.equal(woodRefLabel('img:abc', [{ id: 'abc', name: 'چوب.jpg', data: 'x' }]), 'چوب.jpg')
  assert.equal(woodRefLabel('img:gone'), 'عکس حذف‌شده')
  assert.equal(woodRefLabel(''), 'بدون بافت (رنگ ساده)')
  assert.equal(woodColorKey('#D6B98C'), '#d6b98c')
  assert.equal(woodColorKey(0xa8a29e), '#a8a29e')
  assert.equal(woodColorKey(''), '')

  // --- کشیدن بافت آماده روی canvas (بدون WebGL) ---
  const fakeCtx = () => {
    const calls = { fillRect: 0, stroke: 0 }
    return {
      calls,
      set fillStyle(v) {},
      set strokeStyle(v) {},
      set lineWidth(v) {},
      set globalAlpha(v) {},
      fillRect() { calls.fillRect++ },
      beginPath() {},
      moveTo() {},
      lineTo() {},
      stroke() { calls.stroke++ },
    }
  }
  const oak = WOOD_PRESETS.find((p) => p.id === 'oak')
  const ctx = fakeCtx()
  paintWoodPreset(ctx, oak, 256)
  assert.equal(ctx.calls.fillRect, 1)
  // هر نوار/رگه سه بار (خودش و دو نسخه‌ی جابه‌جا برای تکرار بی‌درز) و هر منفذ یک خط کوتاه
  assert.equal(ctx.calls.stroke, (oak.bands + oak.lines) * 3 + oak.pores)
  // کتابخانه چند بافت آماده دارد و همه برچسب/رنگ معتبر دارند
  assert.ok(WOOD_PRESETS.length >= 8)
  for (const preset of WOOD_PRESETS) {
    assert.ok(preset.label && /^#[0-9a-f]{6}$/i.test(preset.base), preset.id)
  }
  const white = fakeCtx()
  paintWoodPreset(white, WOOD_PRESETS.find((p) => p.id === 'white'), 256)
  assert.equal(white.calls.stroke, 0)
  // عکس کتابخانه: نمونه‌اش همان dataURL خودش است (بدون canvas)
  assert.equal(woodSwatchUrl('img:abc', [{ id: 'abc', name: 'x', data: 'data:image/jpeg;base64,AAA' }]), 'data:image/jpeg;base64,AAA')
  assert.equal(woodSwatchUrl(''), '')

  // --- متریال سه‌بعدی: قطعه‌ی هم‌رنگ اسلات بافت می‌گیرد و UV بر حسب میلی‌متر است ---
  const layout = sampleLayout()
  const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document')
  const prevDocument = globalThis.document
  globalThis.document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx() }),
  }
  const sceneWith = (slots) =>
    buildScene(layout, {}, 18, DEFAULT_COUNTERTOP, DEFAULT_PLINTH_SHEET, DEFAULT_CROWN_SHEET, [], {}, DEFAULT_GAPS, DEFAULT_TIES, {
      wood: { slots, images: [] },
    })
  const doorsOf = (scene) => {
    const list = []
    scene.traverse((obj) => {
      if (obj.isMesh && obj.userData.isDoor && String(obj.userData.pieceKey || '').startsWith('piece-')) list.push(obj)
    })
    return list
  }
  const texturedCount = (scene) => {
    let n = 0
    scene.traverse((obj) => {
      if (obj.isMesh && obj.material && obj.material.map) n++
    })
    return n
  }
  try {
    const facadeOnly = sceneWith({ facade: 'preset:oak', body: '', sheet: '' })
    const doors = doorsOf(facadeOnly)
    assert.ok(doors.length > 0)
    const door = doors[0]
    assert.ok(door.material.map, 'درب بافت چوب می‌گیرد')
    assert.equal(door.material.color.getHex(), 0xffffff)
    assert.ok(door.material.bumpMap)
    // THREE.RepeatWrapping = 1000 و تکرار بافت ۱/۶۰۰ متر (یک تکرار در ۶۰ سانتی‌متر)
    assert.equal(door.material.map.wrapS, 1000)
    assert.equal(Math.round(1 / door.material.map.repeat.x), WOOD_TILE_MM)
    // UV بر حسب میلی‌متر است، نه ۰..۱
    const uv = door.geometry.attributes.uv
    let maxU = 0
    for (let i = 0; i < uv.count; i++) maxU = Math.max(maxU, Math.abs(uv.getX(i)), Math.abs(uv.getY(i)))
    assert.ok(maxU > 10, `UV میلی‌متری است (max=${maxU})`)
    // اسلات بدنه خالی است → با اضافه‌شدن بافت بدنه، تعداد قطعه‌های بافت‌دار بیشتر می‌شود
    const withBody = sceneWith({ facade: 'preset:oak', body: 'preset:oak', sheet: '' })
    assert.ok(texturedCount(withBody) > texturedCount(facadeOnly))
    // بدون هیچ اسلاتی هیچ بافتی ساخته نمی‌شود (مثل قبل، رنگ ساده)
    assert.equal(texturedCount(sceneWith({ facade: '', body: '', sheet: '' })), 0)
  } finally {
    if (hadDocument) globalThis.document = prevDocument
    else delete globalThis.document
  }
})


test('برچسب QR: تولید و خواندن دوبارهٔ رمز (نسخه‌های ۱ تا ۱۰)', () => {
  // ظرفیت بایت استاندارد برای سطح تصحیح خطای L
  assert.equal(qrCapacity(1), 17)
  assert.equal(qrCapacity(5), 106)
  assert.equal(qrCapacity(10), 271)
  assert.equal(QR_MAX_BYTES, 271)
  const texts = [
    'F-12',
    'F-12 | facade',
    'سلام',
    'پروژه: آشپزخانه واحد ۴\nقطعه: درب لولا افقی\nابعاد: ۷۱۸×۵۹۸ mm\nF-12',
    'x'.repeat(120),
    'F-12 | ' + 'x'.repeat(200) + ' | پروژه: آشپزخانه',
  ]
  for (const text of texts) {
    const qr = qrMatrix(text)
    assert.ok(qr, `QR برای ${text.length} نویسه ساخته می‌شود`)
    assert.equal(qr.size, qr.version * 4 + 17)
    assert.equal(readQr(qr), text, `خواندن QR نسخه ${qr.version}`)
    const svg = qrSvg(text, { size: 80 })
    assert.ok(svg.startsWith('<svg') && svg.includes('<path') && svg.endsWith('</svg>'))
  }
  // متن بزرگ‌تر از ظرفیت نسخه‌ی ۱۰
  assert.equal(qrMatrix('x'.repeat(300)), null)
  assert.equal(qrSvg('x'.repeat(300)), '')
  // الگوهای ثابت: گوشه‌ی یابنده تیره، ردیف زمان‌بندی یک‌درمیان
  const qr = qrMatrix('F-12')
  assert.equal(qr.modules[0][0], true)
  assert.equal(qr.modules[6][8], true)
  assert.equal(qr.modules[6][9], false)
})

test('خروجی DXF برای CNC: کادر ورق‌ها، قطعه‌ها، حفره/شیار و کد قطعه', () => {
  const layout = sampleLayout()
  const parts = partsOf(layout)
  const nest = nestParts(parts, SHEET_MAP)
  const dxf = nestDxf(nest, { projectName: 'آشپزخانه تست' })
  // DXF نسخه ۱۲ فقط ASCII است (نام فارسی با ? جایگزین می‌شود) و با EOF تمام می‌شود
  assert.ok([...dxf].every((ch) => ch.charCodeAt(0) < 128), 'DXF باید ASCII باشد')
  assert.ok(dxf.startsWith('0\r\nSECTION\r\n2\r\nHEADER'))
  assert.ok(dxf.trimEnd().endsWith('EOF'))
  const lines = dxf.split('\r\n')
  // شمارش POLYLINEها به تفکیک لایه
  const polylines = (layer) => {
    let count = 0
    for (let i = 0; i + 3 < lines.length; i++) {
      if (lines[i] === '0' && lines[i + 1] === 'POLYLINE' && lines[i + 2] === '8' && lines[i + 3] === layer) count++
    }
    return count
  }
  assert.equal(polylines('SHEET'), nest.totals.sheetCount)
  assert.equal(polylines('PART'), nest.totals.partCount)
  // کد و ابعاد هر قطعه به‌صورت TEXT آمده است
  const first = nest.materials.flatMap((m) => m.sheets.flatMap((sh) => sh.placements))[0]
  assert.ok(dxf.includes(`${first.code} ${Math.round(first.length)}x${Math.round(first.width)}`))
  assert.ok(dxf.includes('AC1009'))
})


test('عکس‌ها از JSON بیرون می‌مانند: جابه‌جایی dataURL ↔ فایل با پل دسکتاپ', () => {
  const files = new Map()
  const bridge = {
    images: {
      write: (id, dataUrl) => {
        files.set(id, dataUrl)
        return true
      },
      read: (id) => files.get(id) || '',
    },
  }
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window')
  const prevWindow = globalThis.window
  globalThis.window = { cabinetDesktop: bridge }
  try {
    const data = {
      ...createDefaultData(),
      woodImages: [{ id: 'w1', name: 'گردو', data: 'data:image/jpeg;base64,AAAA' }],
      projects: [{ id: 'p1', packImages: { iso: 'data:image/jpeg;base64,BBBB', front: '' } }],
    }
    const slim = dehydrateImages(data)
    // JSON دیگر dataURL ندارد؛ فقط شناسه و نام عکس مانده است
    assert.equal(slim.woodImages[0].data, undefined)
    assert.equal(slim.woodImages[0].name, 'گردو')
    assert.equal(slim.woodImages[0].id, 'w1')
    assert.equal(slim.projects[0].packImages.iso, packImageId('data:image/jpeg;base64,BBBB'))
    assert.ok(String(slim.projects[0].packImages.iso).startsWith('p_'))
    assert.equal(slim.projects[0].packImages.front, '')
    assert.ok(!JSON.stringify(slim).includes('base64'))
    // فایل‌ها با همان dataURL نوشته شدند
    assert.equal(files.get('w_w1'), 'data:image/jpeg;base64,AAAA')
    assert.equal(files.get(packImageId('data:image/jpeg;base64,BBBB')), 'data:image/jpeg;base64,BBBB')
    // در حافظه دوباره به شکل قبلی برمی‌گردد
    const back = hydrateImages(slim)
    assert.equal(back.woodImages[0].data, 'data:image/jpeg;base64,AAAA')
    assert.equal(back.projects[0].packImages.iso, 'data:image/jpeg;base64,BBBB')
    assert.equal(back.projects[0].packImages.front, '')
    // شناسه‌ی بی‌فایل برنامه را نمی‌شکند (فقط بی‌عکس می‌ماند)
    const missing = hydrateImages({ woodImages: [{ id: 'gone', name: 'x' }], projects: [{ packImages: { iso: 'p_none' } }] })
    assert.equal(missing.woodImages[0].data, undefined)
    assert.equal(missing.projects[0].packImages.iso, '')
    // بدون پل (نسخه‌ی وب) همان dataURL داخل JSON می‌ماند
    delete globalThis.window
    const web = dehydrateImages(data)
    assert.equal(web.woodImages[0].data, 'data:image/jpeg;base64,AAAA')
    assert.equal(web.projects[0].packImages.iso, 'data:image/jpeg;base64,BBBB')
  } finally {
    if (hadWindow) globalThis.window = prevWindow
    else delete globalThis.window
  }
})


test('ویدیوی چرخش ۳۶۰°: انتخاب فرمت (MP4 اول) و کیفیت بر اساس سرعت رندر', () => {
  // اول MP4/H.264 اگر پشتیبانی شود، وگرنه WebM
  assert.equal(pickSpinVideoMime((t) => t.startsWith('video/mp4')), 'video/mp4;codecs=avc1')
  assert.equal(pickSpinVideoMime(() => false), '')
  assert.equal(pickSpinVideoMime((t) => t === 'video/webm;codecs=vp9'), 'video/webm;codecs=vp9')
  assert.equal(pickSpinVideoMime(() => {
    throw new Error('boom')
  }), '')
  assert.equal(spinVideoExt('video/mp4;codecs=avc1'), 'mp4')
  assert.equal(spinVideoExt('video/webm;codecs=vp9'), 'webm')
  // رندر سریع → ۱۰۸۰p، متوسط → ۷۲۰p، کند → ۵۴۰p
  assert.equal(spinQualityFor(8).height, 1080)
  assert.equal(spinQualityFor(25).height, 720)
  assert.equal(spinQualityFor(120).height, 540)
  assert.ok(SPIN_VIDEO_TYPES[0].startsWith('video/mp4'))
})


// ---------------------------------------------------------------- چینش بهینه‌ی ورق‌ها
// شبیه‌ساز الگوریتم قدیمی (یک ترتیب: ارتفاع نزولی، اولین قفسه‌ی مناسب، دو جهت‌گیری) برای مقایسه
function baselineSheetCount(parts, sheet) {
  const trim = sheet.wasteMargin + sheet.kerf
  const usableL = sheet.length - 2 * trim
  const usableW = sheet.width - 2 * trim
  const items = []
  parts.forEach((p) => {
    for (let i = 0; i < (p.quantity || 1); i++) items.push({ l: p.length, w: p.width })
  })
  let best = Infinity
  ;[false, true].forEach((swapPref) => {
    const prepared = []
    items.forEach((it) => {
      const order = swapPref ? [[it.w, it.l], [it.l, it.w]] : [[it.l, it.w], [it.w, it.l]]
      const o = order.find(([w, h]) => w <= usableL && h <= usableW)
      if (o) prepared.push({ w: o[0], h: o[1] })
    })
    prepared.sort((a, b) => b.h - a.h || b.w - a.w)
    const sheets = []
    prepared.forEach((it) => {
      let target = null
      sheets.some((cur) => {
        const shelf = cur.shelves.find((sh) => it.h <= sh.h + 1e-6 && sh.nextX + it.w <= usableL + 1e-6)
        if (shelf) target = { cur, shelf }
        return Boolean(shelf)
      })
      if (!target) {
        let cur = sheets[sheets.length - 1]
        const gap = cur && cur.shelves.length ? sheet.kerf : 0
        if (!cur || cur.usedH + gap + it.h > usableW + 1e-6) {
          cur = { shelves: [], usedH: 0 }
          sheets.push(cur)
        }
        const y = cur.usedH + (cur.shelves.length ? sheet.kerf : 0)
        const shelf = { y, h: it.h, nextX: 0 }
        cur.shelves.push(shelf)
        cur.usedH = y + it.h
        target = { cur, shelf }
      }
      target.shelf.nextX += it.w + sheet.kerf
    })
    best = Math.min(best, sheets.length)
  })
  return best
}

function customSheetMap(length, width, cutRules = {}) {
  const inventory = [{ id: 'ts1', name: 'ورق تست', thickness: 18, length, width, quantity: 100 }]
  return buildSheetMap(inventory, { body: 'ts1' }, { ...DEFAULT_CUT_RULES, kerf: 0, wasteMargin: 0, minStrip: 0, offcutMin: 0, ...cutRules })
}

function partRows(list) {
  return list.map(([length, width, quantity = 1, grain = 'none'], i) => ({
    partName: `قطعه ${i + 1}`,
    moduleName: 'ماژول تست',
    material: 'body',
    length,
    width,
    quantity,
    grain,
    edges: '',
    sheetId: '',
    grooves: [],
  }))
}

test('چینش: بازبین خودکار هیچ مشکلی پیدا نمی‌کند (مرز، kerf، رگه و شمار قطعه‌ها)', () => {
  const sm = buildSheetMap(INVENTORY, { body: 'b1', facade: 'f1', back: 'b1' }, DEFAULT_CUT_RULES)
  const nest = nestParts(partsOf(sampleLayout()), sm)
  assert.deepEqual(verifyNest(nest), [])
  // با ورق طرح‌دار و رگه‌ی قطعه هم باید سالم باشد
  const patternedInv = [{ id: 'p1', name: 'ورق طرح‌دار', thickness: 18, length: 2750, width: 1830, quantity: 50, patterned: true, grain: 'length' }]
  const psm = buildSheetMap(patternedInv, { body: 'p1' }, { ...DEFAULT_CUT_RULES, kerf: 4, wasteMargin: 10, minStrip: 60, offcutMin: 200 })
  const rows = []
  for (let i = 0; i < 14; i++) rows.push([300 + ((i * 137) % 1100), 120 + ((i * 89) % 700), 2, i % 2 ? 'length' : 'width'])
  const pn = nestParts(partRows(rows), psm)
  assert.deepEqual(verifyNest(pn), [])
  assert.ok(pn.totals.sheetCount > 0)
})

test('چینش: در حالت‌های با جواب مشخص، کمترین ورق ممکن (کران پایین) به دست می‌آید', () => {
  // ورق ۱۰۰۰×۱۰۰۰ بدون kerf و حاشیه
  const sm = customSheetMap(1000, 1000)
  // چهار قطعه‌ی ۵۰۰×۵۰۰ = دقیقاً یک ورق (کران پایین = ۱)
  const a = nestParts(partRows([[500, 500, 4]]), sm)
  assert.equal(a.totals.sheetCount, 1)
  assert.deepEqual(verifyNest(a), [])
  // ۲۰۰۰×۳۰۰ (۲ عدد) + ۵۰۰×۴۰۰ + ۴۰۰×۵۰۰ = دقیقاً مساحت یک ورق؛ فقط با چرخش خودکار
  // هر قطعه (۴۰۰×۵۰۰ به ۵۰۰×۴۰۰) در یک ورق جا می‌شود — الگوریتم قدیمی ۲ ورق می‌داد.
  const b = nestParts(partRows([[1000, 300, 2], [500, 400], [400, 500]]), sm)
  assert.equal(b.totals.sheetCount, 1)
  assert.deepEqual(verifyNest(b), [])
  // شش قطعه‌ی ۴۰۰×۳۳۰ + ... جمع مساحت > یک ورق و ≤ دو ورق → نباید ۳ ورق شود
  const c = nestParts(partRows([[1000, 500, 4]]), sm)
  assert.equal(c.totals.sheetCount, 2)
  assert.deepEqual(verifyNest(c), [])
})

test('چینش: هیچ‌وقت از الگوریتم قبلی بدتر نیست و در نمونه‌های واقعی بهتر می‌شود', () => {
  const sm = buildSheetMap(INVENTORY, { body: 'b1', facade: 'f1', back: 'b1' }, DEFAULT_CUT_RULES)
  const sheet = sm.byMaterial.body
  let seed = 12345
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  let improved = 0
  for (let k = 0; k < 30; k++) {
    const rows = []
    const count = 8 + Math.floor(rnd() * 18)
    for (let i = 0; i < count; i++) {
      const length = 200 + Math.floor(rnd() * 2300)
      const width = 100 + Math.floor(rnd() * Math.min(1650, length))
      rows.push([length, width, 1 + Math.floor(rnd() * 3)])
    }
    const parts = partRows(rows)
    const nest = nestParts(parts, sm)
    const base = baselineSheetCount(parts, sheet)
    assert.ok(nest.totals.sheetCount <= base, 'چیدمان تازه نباید بیشتر از قبل ورق بگیرد')
    if (nest.totals.sheetCount < base) improved++
    assert.deepEqual(verifyNest(nest), [])
  }
  assert.ok(improved >= 5, `باید در چند نمونه بهتر شود (${improved} از ۳۰)`)
})
