// الگوهای آماده‌ی چیدمان (آشپزخانه، کمد دیواری، تی‌وی وال).
// هر الگو یک «عکس» کامل از چیدمان است: دیوارها، پاخور، تاج، ارتفاع اتاق و ماژول‌ها.
// قواعد:
// - اعمال الگو روی پروژه، چیدمان همان پروژه را عوض می‌کند (لیست قطعات خودکار بازتولید می‌شود).
// - ارتفاع اتاق پروژه حفظ می‌شود و فقط اگر الگو بلندتر باشد بالا می‌رود.
// - کاربر می‌تواند چیدمان فعلی پروژه را روی یک الگو ذخیره کند (ذخیره در `data.presets`)،
//   الگوی پیش‌فرض را به حالت اول برگرداند یا الگوی ساخته‌ی خودش را حذف کند.
// - ماژول‌های کنج کور (`blindCorner`) با سمت و عرض بخش کور ساخته می‌شوند تا در بخش
//   «کنج کور» همان ماژول قابل ویرایش باشند.
import { getModuleDefaults, getDefaultElevation, offsetForLeft, plinthLift } from './layout.js'
import { roomFromWalls } from './room.js'
import { createFloor } from './cabinet.js'
import { createId } from './storage.js'
import { isApplianceModule } from './modules.js'

const BASE = 'base-cabinet'
const WALL = 'wall-cabinet'
const HOOD = 'hood'
const DISHWASHER = 'dishwasher'
const FRIDGE = 'twin-fridge'
// لوازم و باکس‌های لوازم (برای الگوهای جامع با لوازم خانگی)
const SINK = 'sink'
const HOB = 'countertop-stove'
const STOVE = 'standing-stove'
const MICROWAVE = 'microwave'
const OVEN = 'oven'
const WASHER = 'washing-machine'
const FRIDGE_BOX = 'fridge-box'
const OVEN_BOX = 'oven-box'
const DW_BOX = 'dishwasher-box'
const WM_BOX = 'washing-machine-box'
const TALL = 'tall-cabinet'
// کافی بار و لوازم داخل نیچ آن
const COFFEE_BAR = 'coffee-bar'
const COFFEE = 'coffee-machine'

const PLINTH = 100
const CROWN = 80
const ROOM_HEIGHT = 2700
// عمق کابینت همجوار که گوشه را می‌پوشاند (کنج کور)
const BLIND_BASE = 560
const BLIND_UPPER = 320

// ---------- طبقات کابینت ----------
function floorOf(depth, patch = {}) {
  return { ...createFloor(depth), ...patch }
}
const drawers = (depth, count = 3) => [floorOf(depth, { mode: 'drawer', drawerCount: count })]
const door = (depth) => [floorOf(depth, { mode: 'door', shelfCount: 1 })]
const drainer = (depth) => [floorOf(depth, { mode: 'drainer', doorType: 'vertical' })]
// حفره‌ی باز برای فر/مایکروویو: بدون درب و بدون قفسه
const cavity = (depth) => [floorOf(depth, { mode: 'open' })]
// کافی بار: طبقه‌ی پایین کشوی ۳تایی (کپسول و لوازم) و طبقه‌ی بالا نیچ کافی بار؛
// hidden=true نیچ را پشت درب بالابر (لولا عمودی، درب مخفی) پنهان می‌کند
const coffeeFloors = (depth, hidden = false) => [
  floorOf(depth, { mode: 'drawer', drawerCount: 3 }),
  floorOf(depth, hidden ? { mode: 'door', doorType: 'vertical', doorCount: 1, coffee: true } : { mode: 'open', shelfCount: 0, coffee: true }),
]

// یک ماژول در جای دقیق. left = لبه‌ی چپ در نمای همان دیوار (mm)
function unit(wall, wallLength, moduleId, left, over = {}) {
  const def = getModuleDefaults(moduleId)
  if (!def) throw new Error(`ماژول ناشناخته در الگو: ${moduleId}`)
  const width = over.width ?? def.width
  const depth = over.depth ?? def.depth
  const p = {
    id: createId(),
    moduleId: def.id,
    name: over.name || def.name,
    wall,
    offset: offsetForLeft(left, wall, wallLength, width),
    elevation: over.elevation ?? getDefaultElevation(moduleId),
    width,
    height: over.height ?? def.height,
    depth,
    hasFront: def.hasFront,
    hasBack: def.hasBack,
  }
  if (over.floors) p.floors = typeof over.floors === 'function' ? over.floors(depth) : over.floors
  // لوازم داخل باکس (یخچال/فر/ظرفشویی/لباسشویی): پیکر سه‌بعدی و خط‌چین دوبعدی داخل خود باکس
  if (over.insert) p.insert = over.insert
  if (over.blind) {
    p.blindCorner = true
    p.blindSide = over.blind.side
    p.blindWidth = over.blind.width
  }
  if (over.corner) Object.assign(p, over.corner)
  if (over.curve) Object.assign(p, over.curve)
  return p
}

// ردیف چسبیده: هر آیتم [moduleId, width, options]
function run(wall, wallLength, left, items) {
  const out = []
  let cursor = left
  items.forEach(([moduleId, width, over = {}]) => {
    out.push(unit(wall, wallLength, moduleId, cursor, { ...over, width }))
    cursor += width
  })
  return out
}

// ---------- الگوهای پیش‌فرض ----------
export const BUILTIN_TEMPLATES = [
  {
    id: 'linear-2400',
    name: 'آشپزخانه‌ی خطی ۲۴۰۰',
    note: 'یک دیوار ۲۴۰۰: سه کابینت زمینی (کشو، سینک، کشو) و سه کابینت هوایی که وسطی آب‌چکان است.',
    build() {
      const front = 2400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 900, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'linear-3600',
    name: 'آشپزخانه‌ی خطی ۳۶۰۰',
    note: 'دیوار ۳۶۰۰: پنج کابینت زمینی، چهار کابینت هوایی و هود روی گاز؛ بالای سینک آب‌چکان.',
    build() {
      const front = 3600
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 2) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [HOOD, 600, { elevation: 1450, name: 'هود' }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'l-blind',
    name: 'آشپزخانه‌ی L با کنج کور',
    note: 'دو دیوار جلو ۳۶۰۰ و راست ۳۰۰۰؛ گوشه‌ی مشترک با کابینت کنج کور (بخش کور ۵۶۰) بسته می‌شود، هم در زمینی و هم در هوایی.',
    build() {
      const front = 3600
      const right = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front, right },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 2) }],
            [BASE, 900, { name: 'کابینت زمینی کنج کور', blind: { side: 'right', width: BLIND_BASE }, floors: door }],
          ]),
          ...run('right', right, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی کنج کور', blind: { side: 'right', width: BLIND_UPPER }, floors: door }],
          ]),
          ...run('right', right, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'l-oven',
    name: 'L با کنج کوره (فر گوشه)',
    note: 'دو دیوار جلو ۳۶۰۰ و راست ۳۰۰۰؛ کابینت گوشه یک حفره‌ی باز تمام‌قد برای فر دارد (طبقه‌ی «باز یا نما») و کنج کور سمت راستش بسته است.',
    build() {
      const front = 3600
      const right = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front, right },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 2) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 900, { name: 'کنج کوره', blind: { side: 'right', width: BLIND_BASE }, floors: cavity }],
          ]),
          ...run('right', right, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [HOOD, 600, { elevation: 1450, name: 'هود' }],
          ]),
          ...run('front', front, 3000, [
            [WALL, 600, { name: 'کابینت هوایی کنج کور', blind: { side: 'right', width: BLIND_UPPER }, floors: door }],
          ]),
          ...run('right', right, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'u-shape',
    name: 'آشپزخانه‌ی U',
    note: 'سه دیوار (جلو ۳۶۰۰، راست و چپ ۳۰۰۰) با دو کنج کور در دو سر دیوار جلو؛ کابینت گوشه‌ی دیوارهای کناری هم کامل است.',
    build() {
      const front = 3600
      const side = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front, right: side, left: side },
        placements: [
          ...run('front', front, 0, [
            [BASE, 900, { name: 'کابینت زمینی کنج کور', blind: { side: 'left', width: BLIND_BASE }, floors: door }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 900, { name: 'کابینت زمینی کنج کور', blind: { side: 'right', width: BLIND_BASE }, floors: door }],
          ]),
          ...run('right', side, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('left', side, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('front', front, 0, [
            [WALL, 900, { name: 'کابینت هوایی کنج کور', blind: { side: 'left', width: BLIND_UPPER }, floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 900, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی کنج کور', blind: { side: 'right', width: BLIND_UPPER }, floors: door }],
          ]),
          ...run('right', side, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
          ...run('left', side, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'galley',
    name: 'آشپزخانه‌ی دو ردیف روبه‌رو',
    note: 'دو دیوار روبه‌رو (جلو و پشت، هر کدام ۳۰۰۰) با کابینت زمینی و هوایی؛ مناسب آشپزخانه‌ی باریک.',
    build() {
      const length = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front: length, back: length },
        placements: [
          ...run('front', length, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
          ]),
          ...run('front', length, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
          ...run('back', length, 0, [
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('back', length, 0, [
            [WALL, 900, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },

  {
    id: 'l-appliances',
    name: 'L با لوازم خانگی',
    note: 'جلو ۳۶۰۰ و راست ۳۰۰۰ با ماشین ظرفشویی، هود، یخچال فریزر دوقلو، کنج کور و آب‌چکان بالای سینک.',
    build() {
      const front = 3600
      const right = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front, right },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [DISHWASHER, 600, { elevation: 0, name: 'ماشین ظرفشویی' }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی کنج کور', blind: { side: 'right', width: BLIND_BASE }, floors: door }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [HOOD, 600, { elevation: 1450, name: 'هود' }],
            [WALL, 900, { name: 'کابینت هوایی کنج کور', blind: { side: 'right', width: BLIND_UPPER }, floors: door }],
          ]),
          ...run('right', right, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [FRIDGE, 900, { elevation: 0, name: 'یخچال فریزر دوقلو' }],
          ]),
          ...run('right', right, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'rounded-corner',
    name: 'تک‌دیوار با کنج گرد',
    note: 'دیوار ۳۶۰۰: کابینت‌های زمینی تا ۲۴۰۰ و یک یونیت ۶۰۰ در انتها که سمت راستش کنج گرد (شعاع ۴۰) دارد؛ انتهای دیوار باز می‌ماند.',
    build() {
      const front = 3600
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 2) }],
            [
              BASE,
              600,
              {
                name: 'کابینت زمینی کنج گرد',
                corner: { roundedCorner: true, cornerSide: 'right', cornerRadius: 40 },
                floors: door,
              },
            ],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'curved',
    name: 'تک‌دیوار خمیده',
    note: 'دیوار ۳۶۰۰: چهار کابینت زمینی صاف و یک کابینت ۹۰۰ خمیده به سمت راست (شعاع ۳۰۰)؛ مسیر CNC و خم در پیش‌فاکتور حساب می‌شود.',
    build() {
      const front = 3600
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [
              BASE,
              900,
              {
                name: 'کابینت زمینی خمیده',
                curve: { curved: true, curveSide: 'right', curveRadius: 300, curveAngle: 90 },
                floors: door,
              },
            ],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'wardrobe',
    name: 'کمد دیواری',
    category: 'storage',
    note: 'دیوار ۲۴۰۰: دو کمد ایستاده‌ی ۱۲۰۰ با عمق ۶۰۰ و پاخور ۶۰.',
    build() {
      const front = 2400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: 60,
        crown: 0,
        walls: { front },
        placements: run('front', front, 0, [
          ['wardrobe-wall', 1200, { name: 'کمد دیواری' }],
          ['wardrobe-wall', 1200, { name: 'کمد دیواری' }],
        ]),
      }
    },
  },
  {
    id: 'tv-wall',
    name: 'تی‌وی وال',
    category: 'storage',
    note: 'دیوار ۲۴۰۰: یک تی‌وی وال ۲۴۰۰×۲۴۰۰ با عمق ۴۰۰ و بدون پاخور.',
    build() {
      const front = 2400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: 0,
        crown: 0,
        walls: { front },
        placements: [unit('front', front, 'tv-wall', 0, { width: 2400, height: 2400, depth: 400 })],
      }
    },
  },

  // ---------- الگوهای جامع با لوازم خانگی ----------
  {
    id: 'linear-appliances',
    name: 'خطی ۴۸۰۰ با لوازم کامل',
    note: 'دیوار ۴۸۰۰: کشو، باکس ظرفشویی (ظرفشویی داخلش)، سینک، گاز ایستاده با هود، ماکروویو رومیزی و باکس یخچال ساید‌بای‌ساید.',
    category: 'kitchen',
    build() {
      const front = 4800
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [DW_BOX, 600, { name: 'باکس ظرفشویی', insert: DISHWASHER }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [STOVE, 600, { name: 'گاز ایستاده' }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [FRIDGE_BOX, 900, { name: 'باکس یخچال', insert: 'side-by-side-fridge' }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
            [HOOD, 600, { elevation: 1450, name: 'هود' }],
            [WALL, 600, { floors: door }],
          ]),
          unit('front', front, MICROWAVE, 2150, { elevation: 900, name: 'ماکروویو رومیزی' }),
        ],
      }
    },
  },
  {
    id: 'l-appliances-full',
    name: 'L کامل با لوازم',
    note: 'جلو ۴۲۰۰ و راست ۳۰۰۰: سینک، باکس ظرفشویی، گاز رومیزی با هود، کنج کور، ماکروویو رومیزی و باکس یخچال ساید‌بای‌ساید.',
    category: 'kitchen',
    build() {
      const front = 4200
      const right = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front, right },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [DW_BOX, 600, { name: 'باکس ظرفشویی', insert: DISHWASHER }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی کنج کور', blind: { side: 'right', width: BLIND_BASE }, floors: door }],
          ]),
          unit('front', front, HOB, 2700, { name: 'گاز رومیزی' }),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [HOOD, 600, { elevation: 1450, name: 'هود' }],
            [WALL, 900, { floors: door }],
          ]),
          ...run('right', right, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [FRIDGE_BOX, 900, { name: 'باکس یخچال', insert: 'side-by-side-fridge' }],
          ]),
          ...run('right', right, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },

  {
    id: 'u-appliances',
    name: 'U کامل با لوازم',
    note: 'سه دیوار (جلو ۳۶۰۰، راست و چپ ۳۰۰۰): باکس ظرفشویی، باکس ماشین لباسشویی، سینک، دو کنج کور، باکس یخچال دوقلو و آب‌چکان بالای سینک.',
    category: 'kitchen',
    build() {
      const front = 3600
      const side = 3000
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front, right: side, left: side },
        placements: [
          ...run('front', front, 0, [
            [BASE, 900, { name: 'کابینت زمینی کنج کور', blind: { side: 'left', width: BLIND_BASE }, floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [DW_BOX, 600, { name: 'باکس ظرفشویی', insert: DISHWASHER }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { name: 'کابینت زمینی کنج کور', blind: { side: 'right', width: BLIND_BASE }, floors: door }],
          ]),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
          ...run('right', side, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [WM_BOX, 600, { name: 'باکس ماشین لباسشویی', insert: WASHER }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
          ]),
          ...run('right', side, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
          ...run('left', side, 0, [
            [BASE, 900, { name: 'کابینت زمینی گوشه', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [FRIDGE_BOX, 900, { name: 'باکس یخچال', insert: FRIDGE }],
          ]),
          ...run('left', side, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 900, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'two-row-appliances',
    name: 'دو ردیف: آشپزخانه و لباسشویی',
    note: 'جلو ۳۶۰۰ (سینک، باکس ظرفشویی، باکس یخچال) و پشت ۳۶۰۰ (کشو، باکس ماشین لباسشویی و کمد ایستاده)؛ مناسب فضای باریک.',
    category: 'kitchen',
    build() {
      const length = 3600
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front: length, back: length },
        placements: [
          ...run('front', length, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [DW_BOX, 600, { name: 'باکس ظرفشویی', insert: DISHWASHER }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [FRIDGE_BOX, 900, { name: 'باکس یخچال', insert: 'side-by-side-fridge' }],
          ]),
          ...run('front', length, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
          ]),
          ...run('back', length, 0, [
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [WM_BOX, 600, { name: 'باکس ماشین لباسشویی', insert: WASHER }],
            [TALL, 900, { name: 'کمد ایستاده' }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('back', length, 0, [
            [WALL, 900, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },

  {
    id: 'appliance-tower',
    name: 'برج لوازم: یخچال و فر',
    note: 'دیوار ۲۴۰۰: باکس یخچال ساید‌بای‌ساید، کشو، باکس فر روی صفحه (فر توکار داخلش) و ماکروویو رومیزی؛ بالای همه کابینت هوایی.',
    category: 'kitchen',
    build() {
      const front = 2400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [FRIDGE_BOX, 900, { name: 'باکس یخچال', insert: 'side-by-side-fridge' }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 900, { floors: (d) => drawers(d, 4) }],
          ]),
          // باکس فر بالای صفحه‌ی کابینتی (۸۶۰) می‌نشیند
          // و فر توکار داخلش نصب می‌شود؛ کابینت هوایی همین ستون از ۱۵۰۰ شروع می‌شود
          unit('front', front, OVEN_BOX, 900, { elevation: 860, name: 'باکس فر', insert: OVEN }),
          ...run('front', front, 900, [
            [WALL, 600, { floors: door, elevation: 1500 }],
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer, elevation: 1500 }],
          ]),
          unit('front', front, MICROWAVE, 1550, { elevation: 900, name: 'ماکروویو رومیزی' }),
        ],
      }
    },
  },
  {
    id: 'laundry-room',
    name: 'اتاق شست‌وشو و لباسشویی',
    category: 'laundry',
    note: 'دیوار ۲۴۰۰: باکس ماشین لباسشویی، ماشین دوم (خشک‌کن)، کابینت سینک کوچک و کمد ایستاده برای مواد شوینده.',
    build() {
      const front = 2400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [WM_BOX, 600, { name: 'باکس ماشین لباسشویی', insert: WASHER }],
            [WASHER, 600, { name: 'ماشین لباسشویی دوم (خشک‌کن)' }],
            [BASE, 600, { name: 'کابینت زمینی سینک', floors: (d) => drawers(d, 2) }],
            [TALL, 600, { name: 'کمد مواد شوینده' }],
          ]),
          unit('front', front, SINK, 1250, { name: 'سینک کوچک', width: 500, elevation: 820 }),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'kitchenette',
    name: 'آشپزخانه‌ی کوچک',
    note: 'دیوار ۲۴۰۰ برای واحد کوچک: کشو، سینک، گاز رومیزی با هود و باکس یخچال تک؛ سه کابینت هوایی.',
    category: 'kitchen',
    build() {
      const front = 2400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [BASE, 600, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 2) }],
            [FRIDGE_BOX, 600, { name: 'باکس یخچال', insert: 'single-fridge' }],
          ]),
          unit('front', front, SINK, 650, { name: 'سینک', width: 500, elevation: 820 }),
          unit('front', front, HOB, 1200, { name: 'گاز رومیزی' }),
          ...run('front', front, 0, [
            [WALL, 600, { floors: door }],
            [WALL, 600, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
          ]),
          unit('front', front, HOOD, 1200, { elevation: 1450, name: 'هود' }),
        ],
      }
    },
  },
  {
    id: 'kitchen-coffee-bar',
    name: 'آشپزخانه با کافی بار',
    category: 'kitchen',
    note: 'دیوار ۲۹۰۰: کافی بار ۸۰۰ با نیچ باز و اسپرسوساز داخلش، بین کابینت‌های زمینی؛ صفحه و پاخور زیر کافی بار بریده می‌شود و بالای کابینت‌ها هوایی و آب‌چکان است.',
    build() {
      const front = 2900
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
            [COFFEE_BAR, 800, { floors: (d) => coffeeFloors(d), insert: COFFEE }],
            [BASE, 900, { name: 'کابینت زمینی سینک', floors: door }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          unit('front', front, SINK, 1650, { name: 'سینک', width: 500, elevation: 820 }),
          ...run('front', front, 0, [[WALL, 600, { floors: door }]]),
          ...run('front', front, 1400, [
            [WALL, 900, { name: 'کابینت هوایی آب‌چکان', floors: drainer }],
            [WALL, 600, { floors: door }],
          ]),
        ],
      }
    },
  },
  {
    id: 'coffee-bar-hidden',
    name: 'کافی بار مخفی با درب بالابر',
    category: 'kitchen',
    note: 'دیوار ۱۴۰۰: کافی بار ۸۰۰ با نیچ پشت درب بالابر (مخفی) و اسپرسوساز داخل آن، کنار کابینت زمینی کشو و کابینت هوایی بالای آن.',
    build() {
      const front = 1400
      return {
        roomHeight: ROOM_HEIGHT,
        plinth: PLINTH,
        crown: CROWN,
        walls: { front },
        placements: [
          ...run('front', front, 0, [
            [COFFEE_BAR, 800, { floors: (d) => coffeeFloors(d, true), insert: COFFEE }],
            [BASE, 600, { floors: (d) => drawers(d, 3) }],
          ]),
          ...run('front', front, 800, [[WALL, 600, { floors: door }]]),
        ],
      }
    },
  },

]


// ---------- پیوند الگوها با داده‌ی ذخیره‌شده ----------
const WALL_TITLES = { front: 'جلو', back: 'پشت', right: 'راست', left: 'چپ' }

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

// خلاصه‌ی یک الگو برای نمایش در فهرست
export function summarize(snapshot) {
  const placements = (snapshot && snapshot.placements) || []
  const walls = [...new Set(placements.map((p) => p.wall))].map((w) => WALL_TITLES[w] || w)
  // لوازم خانگی: هم لوازم مستقل و هم لوازمی که داخل باکس نصب شده‌اند
  const appliances = placements.filter((p) => isApplianceModule(p.moduleId) || p.insert).length
  return {
    modules: placements.length,
    appliances,
    walls,
    height: (snapshot && snapshot.roomHeight) || ROOM_HEIGHT,
  }
}

// فهرست نهایی الگوها: پیش‌فرض‌ها (با امکان بازگردانی) + الگوهای ذخیره‌شده‌ی کاربر.
// saved همان data.presets است؛ رکورد دارای baseId یعنی «نسخه‌ی ویرایش‌شده‌ی یک الگوی پیش‌فرض».
export function resolveTemplates(saved = []) {
  const list = Array.isArray(saved) ? saved.filter((p) => p && p.id) : []
  const overrides = new Map()
  const customs = []
  list.forEach((item) => {
    if (item.baseId) overrides.set(item.baseId, item)
    else customs.push(item)
  })

  const builtins = BUILTIN_TEMPLATES.map((t) => {
    const override = overrides.get(t.id)
    const make = () => (override && override.layout ? clone(override.layout) : t.build())
    // عکس (پیش‌نمایش) یک بار ساخته می‌شود: کارت فهرست با آن بندانگشتی می‌سازد
    const preview = make()
    return {
      id: t.id,
      name: (override && override.name) || t.name,
      note: (override && override.note) || t.note,
      category: t.category || 'kitchen',
      builtIn: true,
      edited: Boolean(override),
      updatedAt: (override && override.updatedAt) || null,
      summary: summarize(preview),
      preview,
      make,
    }
  })

  const mine = customs.map((c) => {
    const make = () => clone(c.layout || { placements: [] })
    const preview = make()
    return {
      id: c.id,
      name: c.name || 'الگوی من',
      note: c.note || '',
      category: 'mine',
      builtIn: false,
      edited: true,
      updatedAt: c.updatedAt || null,
      summary: summarize(preview),
      preview,
      make,
    }
  })

  return [...builtins, ...mine]
}

// عکس چیدمان فعلی برای ذخیره روی یک الگو (شناسه‌ها حذف می‌شوند و هنگام اعمال نو می‌شوند)
export function snapshotOf(layout) {
  if (!layout) return { placements: [], walls: {}, plinth: 0, crown: 0, roomHeight: ROOM_HEIGHT }
  return {
    roomHeight: layout.roomHeight,
    plinth: layout.plinth || 0,
    crown: layout.crown || 0,
    walls: { ...layout.walls },
    placements: (layout.placements || []).map((p) => {
      const copy = clone(p)
      delete copy.id
      return copy
    }),
  }
}

// اعمال یک الگو روی چیدمان پروژه: شناسه‌ها نو می‌شوند، ارتفاع اتاق پروژه حفظ می‌شود
// و فقط اگر الگو بلندتر باشد بالا می‌رود.
export function applyTemplate(baseLayout, snapshot) {
  const source = snapshot && Array.isArray(snapshot.placements) ? snapshot : { placements: [] }
  const placements = source.placements.map((p) => {
    const copy = clone(p)
    delete copy.id
    const floors = Array.isArray(copy.floors) ? copy.floors.map((f) => ({ ...f, id: createId() })) : undefined
    return { ...copy, id: createId(), floors }
  })
  const walls = { ...baseLayout.walls, ...(source.walls || {}) }
  // الگوها همیشه مستطیل‌اند: اتاق از همان چهار طول بازسازی می‌شود تا با هندسه‌ی جدید هم‌گام باشد
  const room = roomFromWalls(walls)
  const plinth = source.plinth ?? baseLayout.plinth ?? 0
  const crown = source.crown ?? baseLayout.crown ?? 0
  const next = { ...baseLayout, walls, room, plinth, crown, placements }
  const top = placements.reduce(
    (max, p) =>
      Math.max(max, (p.elevation || 0) + plinthLift(p.moduleId, plinth) + p.height + (p.moduleId === WALL ? crown : 0)),
    0,
  )
  const needed = Math.max(top, Number(source.roomHeight) || 0)
  if (needed > next.roomHeight) next.roomHeight = Math.ceil(needed / 50) * 50
  return next
}

