// پیکر سه‌بعدی لوازم خانگی (یخچال، گاز، سینک، هود، فر، ظرفشویی، لباسشویی).
// هر سازنده با ابعاد واقعی همان ماژول کار می‌کند، پس با تغییر عرض/ارتفاع/عمق در فرم،
// قطعه هم همان اندازه دیده می‌شود.
// دستگاه مختصات محلی: u از ۰ تا عرض (روی دیوار)، v از ۰ تا ارتفاع (از کف ماژول)،
// w از ۰ (سمت دیوار) تا عمق (سمت اتاق).
const STEEL = 0xc9d3de
const STEEL_DARK = 0x9aa7b6
const STEEL_LIGHT = 0xe4eaf1
const WHITE = 0xf4f7fb
const DARK = 0x212b38
const GLASS = 0x1d2836
const GLASS_LIGHT = 0x35506b
const METAL = 0xdbe3ec
const BURNER = 0x2b3542
const LIGHT = 0xfdf3cf

const METALLIC = { roughness: 0.32, metalness: 0.45 }
const MATTE = { roughness: 0.72, metalness: 0.06 }
const SHINY = { roughness: 0.18, metalness: 0.6 }

// کمک‌کننده: خط جداکننده‌ی نازک بین دو درب/بخش
export const APPLIANCE_BUILDERS = {
  // یخچال فریزر تک: یخچال بالا، فریزر پایین
  'single-fridge': ({ W, H, D, box }) => {
    const split = Math.round(H * 0.62)
    const side = Math.min(24, W * 0.04)
    const bodyFront = D - Math.min(45, D * 0.08)
    box(side, W - side, 0, H - 22, 0, bodyFront, WHITE, MATTE)
    // پایه‌ی تیره
    box(side, W - side, 0, 36, 0, bodyFront - 4, DARK, MATTE)
    // درب یخچال (بالا) و درب فریزر (پایین)
    box(side, W - side, split + 5, H - 26, bodyFront, D, WHITE, MATTE)
    box(side, W - side, 36, split - 5, bodyFront, D, WHITE, MATTE)
    // درزهای تیره
    box(side, W - side, split - 5, split + 5, bodyFront - 1, D + 1, DARK, MATTE)
    box(side, W - side, H - 26, H - 22, bodyFront - 1, D + 1, DARK, MATTE)
    // دستگیره‌ها
    box(side + 18, side + 40, split + 140, H - 150, D, D + 28, METAL, METALLIC)
    box(side + 60, W - side - 60, split - 190, split - 150, D, D + 26, METAL, METALLIC)
    // برچسب کوچک برند روی درب یخچال
    box(W / 2 - 60, W / 2 + 60, H - 90, H - 62, D, D + 2, STEEL_DARK, SHINY)
  },

  // یخچال فریزر دوقلو: دو درب تمام‌قد کنار هم
  'twin-fridge': ({ W, H, D, box }) => {
    const side = Math.min(24, W * 0.035)
    const bodyFront = D - Math.min(45, D * 0.08)
    const gap = Math.max(6, W * 0.008)
    box(side, W - side, 0, H - 22, 0, bodyFront, WHITE, MATTE)
    box(side, W - side, 0, 36, 0, bodyFront - 4, DARK, MATTE)
    box(side, W / 2 - gap, 36, H - 26, bodyFront, D, WHITE, MATTE)
    box(W / 2 + gap, W - side, 36, H - 26, bodyFront, D, WHITE, MATTE)
    box(W / 2 - gap, W / 2 + gap, 36, H - 26, bodyFront - 1, D + 1, DARK, MATTE)
    // دستگیره‌ها نزدیک درز میانی
    box(W / 2 - gap - 40, W / 2 - gap - 18, 820, 1500, D, D + 30, METAL, METALLIC)
    box(W / 2 + gap + 18, W / 2 + gap + 40, 820, 1500, D, D + 30, METAL, METALLIC)
  },

  // ساید بای ساید: درب فریزر باریک‌تر + آب‌سردکن
  'side-by-side-fridge': ({ W, H, D, box }) => {
    const side = Math.min(22, W * 0.03)
    const bodyFront = D - Math.min(42, D * 0.08)
    const split = Math.round(W * 0.36)
    const gap = Math.max(6, W * 0.008)
    box(side, W - side, 0, H - 22, 0, bodyFront, STEEL_LIGHT, MATTE)
    box(side, W - side, 0, 34, 0, bodyFront - 4, DARK, MATTE)
    box(side, split - gap, 34, H - 26, bodyFront, D, STEEL_LIGHT, MATTE)
    box(split + gap, W - side, 34, H - 26, bodyFront, D, STEEL_LIGHT, MATTE)
    box(split - gap, split + gap, 34, H - 26, bodyFront - 1, D + 1, DARK, MATTE)
    box(split - gap - 46, split - gap - 24, 800, 1560, D, D + 30, METAL, METALLIC)
    box(split + gap + 24, split + gap + 46, 800, 1560, D, D + 30, METAL, METALLIC)
    // آب‌سردکن روی درب بزرگ
    box(split + 120, split + 380, Math.round(H * 0.52), Math.round(H * 0.72), D, D + 8, DARK, SHINY)
    box(split + 150, split + 350, Math.round(H * 0.55), Math.round(H * 0.62), D + 8, D + 14, GLASS_LIGHT, SHINY)
  },

  // ماشین ظرفشویی
  dishwasher: ({ W, H, D, box }) => {
    const side = Math.min(16, W * 0.03)
    const front = D - Math.min(40, D * 0.08)
    box(side, W - side, 16, H - 12, 0, front, STEEL_DARK, MATTE)
    box(side, W - side, 16, H - 12, front, D - 18, STEEL, METALLIC)
    // نوار کنترل بالا
    box(side, W - side, H - 110, H - 46, D - 18, D - 6, DARK, SHINY)
    box(W / 2 - 34, W / 2 + 34, H - 96, H - 64, D - 6, D - 3, GLASS_LIGHT, SHINY)
    // دستگیره‌ی افقی
    box(side + 40, W - side - 40, H - 160, H - 132, D - 6, D + 18, METAL, METALLIC)
    // خط درز درب
    box(side, W - side, 16, 22, front, D - 18, DARK, MATTE)
  },

  // ماشین لباسشویی
  'washing-machine': ({ W, H, D, box, cyl }) => {
    const side = Math.min(16, W * 0.03)
    const front = D - Math.min(40, D * 0.08)
    box(side, W - side, 16, H - 12, 0, front, STEEL_LIGHT, MATTE)
    box(side, W - side, 16, H - 12, front, D - 18, STEEL_LIGHT, MATTE)
    box(side, W - side, H - 150, H - 40, D - 18, D - 8, DARK, SHINY)
    box(W / 2 - 40, W / 2 + 40, H - 122, H - 74, D - 8, D - 4, GLASS_LIGHT, SHINY)
    // دکمه‌ی چرخان
    cyl(side + 46, H - 96, D - 10, 22, 12, 'depth', METAL, SHINY)
    // درب دایره‌ای
    const gy = Math.round(H * 0.42)
    const r = Math.min(W, H) * 0.33
    cyl(W / 2, gy, D - 12, r + 22, 14, 'depth', STEEL, METALLIC)
    cyl(W / 2, gy, D - 6, r + 4, 10, 'depth', STEEL_DARK, SHINY)
    cyl(W / 2, gy, D - 2, r - 12, 8, 'depth', GLASS_LIGHT, SHINY)
    cyl(W / 2 + r - 6, gy, D + 2, 12, 10, 'depth', METAL, SHINY)
  },

  // گاز ایستاده: صفحه‌ی پخت بالا، فر با شیشه‌ی تیره، پنل دکمه‌ها
  'standing-stove': ({ W, H, D, box, cyl }) => {
    const side = Math.min(18, W * 0.03)
    const front = D - Math.min(30, D * 0.06)
    const top = H - 52
    box(side, W - side, 24, top, 0, front, STEEL_LIGHT, MATTE)
    box(side, W - side, 0, 24, 0, front, DARK, MATTE)
    // درب فر
    box(side + 16, W - side - 16, 60, top - 130, front, D - 10, STEEL, METALLIC)
    box(side + 56, W - side - 56, 110, top - 180, D - 10, D - 4, GLASS, SHINY)
    // دستگیره‌ی فر
    box(side + 40, W - side - 40, top - 118, top - 92, D - 10, D + 18, METAL, METALLIC)
    // پنل دکمه‌ها
    box(side + 16, W - side - 16, top - 128, top, front, D - 6, DARK, SHINY)
    const knobs = 4
    for (let i = 0; i < knobs; i++) {
      const u = side + 36 + (i * (W - 2 * side - 72)) / (knobs - 1)
      cyl(u, top - 64, D - 2, 18, 16, 'depth', METAL, SHINY)
    }
    // صفحه‌ی پخت و شعله‌ها
    box(side, W - side, top, H - 6, 0, front, DARK, SHINY)
    const spots = [
      [0.28, 0.32, 74], [0.72, 0.32, 74], [0.28, 0.72, 58], [0.72, 0.72, 58],
    ]
    spots.forEach(([fu, fw, r]) => {
      cyl(W * fu, H - 2, front * fw, r, 10, 'y', BURNER, SHINY)
      cyl(W * fu, H - 2, front * fw, r * 0.52, 14, 'y', METAL, SHINY)
    })
  },

  // گاز رومیزی: صفحه‌ی شیشه‌ای نازک با چهار شعله و دکمه‌های جلو
  'countertop-stove': ({ W, H, D, box, cyl }) => {
    box(10, W - 10, 10, H - 16, 0, D, STEEL_DARK, METALLIC)
    box(6, W - 6, H - 16, H, 2, D - 2, GLASS, SHINY)
    const spots = [
      [0.28, 0.33, 78], [0.72, 0.33, 78], [0.28, 0.72, 62], [0.72, 0.72, 62],
    ]
    spots.forEach(([fu, fw, r]) => {
      cyl(W * fu, H - 4, D * fw, r, 8, 'y', BURNER, SHINY)
      cyl(W * fu, H - 3, D * fw, r * 0.5, 10, 'y', METAL, SHINY)
    })
    for (let i = 0; i < 4; i++) {
      const u = W * 0.22 + (i * W * 0.56) / 3
      cyl(u, H - 62, D - 8, 15, 14, 'depth', METAL, SHINY)
    }
  },

  // سینک: لبه‌ی استیل، حوض تو‌رفته و شیر
  sink: ({ W, H, D, box, cyl }) => {
    box(6, W - 6, H - 24, H, 0, D, STEEL, METALLIC)
    const b0 = Math.min(50, W * 0.07)
    const b1 = Math.min(60, D * 0.14)
    const bu0 = b0 + 60
    const bu1 = W - b0 - 60
    // دیواره‌های حوض
    box(bu0, bu1, H - 24 - 120, H - 24, b1, b1 + 14, STEEL_DARK, METALLIC)
    box(bu0, bu1, H - 24 - 120, H - 24, D - b1 - 14, D - b1, STEEL_DARK, METALLIC)
    box(bu0, bu0 + 14, H - 24 - 120, H - 24, b1, D - b1, STEEL_DARK, METALLIC)
    box(bu1 - 14, bu1, H - 24 - 120, H - 24, b1, D - b1, STEEL_DARK, METALLIC)
    // کف حوض
    box(bu0, bu1, H - 24 - 130, H - 24 - 118, b1, D - b1, STEEL_DARK, MATTE)
    cyl(W / 2 + (bu1 - bu0) / 4, H - 24 - 126, D / 2, 26, 8, 'y', DARK, SHINY)
    // شیر آب
    const fu = W * 0.16
    cyl(fu, H + 6, 60, 24, 40, 'y', METAL, SHINY)
    cyl(fu, H + 110, 60, 14, 180, 'y', METAL, SHINY)
    cyl(fu, H + 190, 130, 12, 150, 'depth', METAL, SHINY)
    cyl(fu, H + 150, D - 40, 12, 60, 'y', METAL, SHINY)
    // دسته‌ی شیر
    cyl(fu + 40, H + 66, 60, 8, 70, 'depth', METAL, SHINY)
  },

  // هود: کاناپه‌ی پله‌ای، دودکش و فیلتر زیرین
  hood: ({ W, H, D, box, cyl }) => {
    const chimney = Math.min(W * 0.42, 300)
    box(10, W - 10, H - 190, H, 0, D, STEEL, METALLIC)
    box(24, W - 24, H - 250, H - 190, 0, D * 0.78, STEEL, METALLIC)
    box(40, W - 40, H - 300, H - 250, 0, D * 0.58, STEEL, METALLIC)
    box(W / 2 - chimney / 2, W / 2 + chimney / 2, H - 500, H - 300, 10, D * 0.4, STEEL_LIGHT, METALLIC)
    // فیلتر و چراغ‌ها در زیر هود
    box(24, W - 24, H - 200, H - 188, 8, D - 8, DARK, MATTE)
    cyl(W * 0.26, H - 202, D * 0.5, 26, 6, 'y', LIGHT, SHINY)
    cyl(W * 0.74, H - 202, D * 0.5, 26, 6, 'y', LIGHT, SHINY)
  },

  // ماکروویو: بدنه‌ی استیل، درب شیشه‌ای تیره و پنل دکمه‌ها در سمت راست
  microwave: ({ W, H, D, box, cyl }) => {
    const side = Math.min(16, W * 0.03)
    const front = D - Math.min(28, D * 0.08)
    const doorW = W * 0.68
    // بدنه
    box(side, W - side, 6, H - 6, 0, front, STEEL_DARK, MATTE)
    // قاب و شیشه‌ی درب (سمت چپ)
    box(W * 0.05, doorW, H * 0.14, H - 18, front, D, DARK, MATTE)
    box(W * 0.05 + 14, doorW - 14, H * 0.14 + 16, H - 34, front, D - 2, GLASS, SHINY)
    // دستگیره‌ی عمودی لبه‌ی درب
    box(doorW - 30, doorW - 14, H * 0.2, H - 30, D - 2, D + 22, METAL, METALLIC)
    // پنل دکمه‌ها و نمایشگر (سمت راست)
    box(doorW + 10, W - side - 6, H * 0.14, H - 18, front, D - 4, DARK, SHINY)
    box(doorW + 24, W - side - 20, H * 0.66, H * 0.82, D - 4, D - 1, LIGHT, SHINY)
    for (let i = 0; i < 3; i++) {
      const v = H * 0.3 + i * (H * 0.12)
      cyl(doorW + 40 + (i % 2) * 46, v, D - 4, 14, 10, 'depth', METAL, SHINY)
    }
  },

  // فر توکار: شیشه‌ی تیره، دستگیره و پنل دکمه‌ها
  oven: ({ W, H, D, box, cyl }) => {
    const side = Math.min(18, W * 0.03)
    const front = D - Math.min(36, D * 0.07)
    box(side, W - side, 10, H - 10, 0, front, STEEL_DARK, MATTE)
    box(side, W - side, 10, H - 86, front, D - 6, GLASS, SHINY)
    box(side, W - side, H - 86, H - 10, front, D - 6, DARK, SHINY)
    box(W / 2 - 46, W / 2 + 46, H - 72, H - 46, D - 6, D - 2, GLASS_LIGHT, SHINY)
    box(side + 34, W - side - 34, H - 124, H - 100, D - 6, D + 16, METAL, METALLIC)
    for (let i = 0; i < 3; i++) {
      const u = side + 52 + (i * (W - 2 * side - 104)) / 2
      cyl(u, H - 50, D - 4, 18, 12, 'depth', METAL, SHINY)
    }
    // خط درز درب
    box(side, W - side, 10, 16, front, D - 6, DARK, MATTE)
  },

  // اسپرسوساز رومیزی: بدنه‌ی استیل، گروپ‌هد و دسته‌ی پرتافیلتر، سینی چکه، نازل بخار و ریل فنجان
  'coffee-machine': ({ W, H, D, box, cyl }) => {
    const side = Math.min(16, W * 0.045)
    const bodyFront = D * 0.72
    const trayTop = Math.max(36, H * 0.1)
    const inner = Math.max(20, W - 2 * side)
    // بدنه‌ی اصلی و پایه‌ها
    box(side, W - side, 14, H - 30, 0, bodyFront, STEEL, METALLIC)
    box(side + 4, side + 28, 0, 14, 6, 38, DARK, MATTE)
    box(W - side - 28, W - side - 4, 0, 14, 6, 38, DARK, MATTE)
    box(side + 4, side + 28, 0, 14, bodyFront - 38, bodyFront - 4, DARK, MATTE)
    box(W - side - 28, W - side - 4, 0, 14, bodyFront - 38, bodyFront - 4, DARK, MATTE)
    // پنل کنترل بالا با نمایشگر و دکمه‌ها
    box(side, W - side, H - 108, H - 18, bodyFront, D - 12, DARK, SHINY)
    box(W / 2 - 40, W / 2 + 40, H - 92, H - 44, D - 12, D - 8, GLASS_LIGHT, SHINY)
    for (let i = 0; i < 3; i++) cyl(side + 30 + i * 34, H - 66, D - 10, 11, 10, 'depth', METAL, SHINY)
    // ریل نگه‌دارنده‌ی فنجان روی سقف
    box(side, side + 8, H - 30, H - 6, 12, bodyFront - 12, METAL, METALLIC)
    box(W - side - 8, W - side, H - 30, H - 6, 12, bodyFront - 12, METAL, METALLIC)
    box(side, W - side, H - 30, H - 6, 12, 20, METAL, METALLIC)
    box(side, W - side, H - 30, H - 6, bodyFront - 20, bodyFront - 12, METAL, METALLIC)
    // گروپ‌هد و دسته‌ی پرتافیلتر (وسط بدنه، رو به جلو)
    const gu = W * 0.42
    box(gu - inner * 0.16, gu + inner * 0.16, H * 0.46, H * 0.58, bodyFront, bodyFront + 26, STEEL_DARK, METALLIC)
    cyl(gu, H * 0.52, bodyFront + 30, 30, 22, 'depth', STEEL, METALLIC)
    box(gu - 12, gu + 12, H * 0.5, H * 0.54, bodyFront + 40, bodyFront + 118, DARK, MATTE)
    // نازل بخار (سمت راست) و لوله‌ی آن
    cyl(W - side - 26, H * 0.34, bodyFront + 22, 8, H * 0.26, 'y', METAL, SHINY)
    cyl(W - side - 26, H * 0.2, bodyFront + 22, 15, 44, 'depth', METAL, SHINY)
    // سینی چکه با توری و فنجان روی آن
    box(side - 4, W - side + 4, 8, trayTop, bodyFront, D - 2, DARK, MATTE)
    box(side + 4, W - side - 4, trayTop, trayTop + 6, bodyFront + 6, D - 8, STEEL_DARK, METALLIC)
    for (let i = 0; i < 5; i++) {
      const u0 = side + 18 + (i * (W - 2 * side - 36)) / 4
      box(u0 - 4, u0 + 4, trayTop + 6, trayTop + 10, bodyFront + 8, D - 10, METAL, METALLIC)
    }
    cyl(gu + inner * 0.16, trayTop + 10, bodyFront + (D - bodyFront) * 0.5, 24, 54, 'y', WHITE, MATTE)
    box(gu + inner * 0.16 + 20, gu + inner * 0.16 + 34, trayTop + 26, trayTop + 54, bodyFront + (D - bodyFront) * 0.5, bodyFront + (D - bodyFront) * 0.5 + 12, WHITE, MATTE)
  },

  // آسیاب قهوه: بدنه‌ی باریک، هاپر لوبیای تیره، دهانه‌ی خروجی و فورک پرتافیلتر
  'coffee-grinder': ({ W, H, D, box, cyl }) => {
    const side = Math.min(12, W * 0.08)
    const bodyFront = D * 0.66
    box(side, W - side, 10, H * 0.56, 0, bodyFront, STEEL_DARK, MATTE)
    box(side + 4, side + 24, 0, 10, 8, 34, DARK, MATTE)
    box(W - side - 24, W - side - 4, 0, 10, 8, 34, DARK, MATTE)
    box(side + 10, W - side - 10, 10, 16, bodyFront - 30, bodyFront - 6, DARK, MATTE)
    // هاپر لوبیا و درپوش
    box(side + 10, W - side - 10, H * 0.56, H - 16, 8, bodyFront - 12, GLASS, SHINY)
    box(side + 2, W - side - 2, H - 18, H - 4, 4, bodyFront - 8, DARK, MATTE)
    // دهانه‌ی خروجی و فورک نگه‌دارنده‌ی پرتافیلتر
    box(W / 2 - 26, W / 2 + 26, H * 0.5, H * 0.56, bodyFront, D - 10, STEEL_DARK, METALLIC)
    box(W / 2 - 42, W / 2 - 30, H * 0.38, H * 0.44, bodyFront + 8, D - 4, METAL, METALLIC)
    box(W / 2 + 30, W / 2 + 42, H * 0.38, H * 0.44, bodyFront + 8, D - 4, METAL, METALLIC)
    // درجه‌ی تنظیم آسیاب و کلید
    cyl(side + 26, H * 0.3, bodyFront, 15, 12, 'depth', METAL, SHINY)
    box(W / 2 - 18, W / 2 + 18, H * 0.2, H * 0.26, bodyFront, bodyFront + 5, DARK, SHINY)
  },
}

export function buildAppliance(kind, api) {
  const builder = APPLIANCE_BUILDERS[kind]
  if (!builder) return false
  builder(api)
  return true
}
