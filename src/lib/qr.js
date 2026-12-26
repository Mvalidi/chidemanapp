// ساخت QR code (حالت byte، ویرایش خطای L، نسخه‌های ۱ تا ۱۰) بدون هیچ وابستگی بیرونی.
// برای برچسب قطعات کارگاه: متن دلخواه (فارسی/انگلیسی به UTF-8) را به ماتریس QR و SVG تبدیل می‌کند.
// الگوریتم مطابق استاندارد ISO/IEC 18004 است (پیداکننده/زمان‌بندی/تراز، اطلاعات فرمت و نسخه با BCH،
// کد اصلاح خطای Reed–Solomon روی GF(256) با چندجمله‌ای 0x11D، چیدمان زیگزاگ و انتخاب ماسک بهینه).

// جدول بلوک‌های تصحیح خطا برای سطح L: تعداد کدواژه‌های داده‌ی هر بلوک + کدواژه‌های تصحیح هر بلوک
const EC = {
  1: { data: [19], ec: 7 },
  2: { data: [34], ec: 10 },
  3: { data: [55], ec: 15 },
  4: { data: [80], ec: 20 },
  5: { data: [108], ec: 26 },
  6: { data: [68, 68], ec: 18 },
  7: { data: [78, 78], ec: 20 },
  8: { data: [97, 97], ec: 24 },
  9: { data: [116, 116], ec: 30 },
  10: { data: [68, 68, 69, 69], ec: 18 },
}
// مختصات مرکز الگوهای تراز هر نسخه
const ALIGN = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] }
// بیت‌های سطح تصحیح خطا (L = 01) در اطلاعات فرمت
const LEVEL_L = 1

const dataWordsOf = (version) => EC[version].data.reduce((sum, n) => sum + n, 0)
const countBits = (version) => (version < 10 ? 8 : 16)
// ظرفیت بایت متن (با احتساب ۴ بیت حالت و بیت‌های طول) برای هر نسخه
export function qrCapacity(version) {
  if (!EC[version]) return 0
  return Math.floor((dataWordsOf(version) * 8 - 4 - countBits(version)) / 8)
}
export const QR_MAX_BYTES = qrCapacity(10)

// UTF-8 دستی (بدون TextEncoder تا در مرورگر و Node یکسان باشد)
export function utf8Bytes(text) {
  const out = []
  for (const ch of String(text)) {
    const cp = ch.codePointAt(0)
    if (cp < 0x80) out.push(cp)
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63))
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63))
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63))
  }
  return out
}

// ---------- میدان گالوا GF(256) و Reed–Solomon ----------
function gfMul(x, y) {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

function rsGenerator(degree) {
  const poly = new Array(degree).fill(0)
  poly[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      poly[j] = gfMul(poly[j], root)
      if (j + 1 < degree) poly[j] ^= poly[j + 1]
    }
    root = gfMul(root, 2)
  }
  return poly
}

function rsRemainder(data, gen) {
  const res = gen.map(() => 0)
  for (const b of data) {
    const factor = b ^ res.shift()
    res.push(0)
    for (let i = 0; i < gen.length; i++) res[i] ^= gfMul(gen[i], factor)
  }
  return res
}

// اطلاعات فرمت: ۵ بیت داده (سطح + ماسک) + ۱۰ بیت BCH با چندجمله‌ای 0x537 و XOR ثابت 0x5412
function formatBits(mask) {
  const data = (LEVEL_L << 3) | mask
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  return ((data << 10) | rem) ^ 0x5412
}

// اطلاعات نسخه (برای نسخه‌های ۷ به بالا): ۶ بیت نسخه + ۱۲ بیت BCH با 0x1F25
function versionBits(version) {
  let rem = version
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
  return (version << 12) | rem
}

// ---------- ماتریس: الگوهای ثابت + اطلاعات فرمت/نسخه ----------
function layout(version, mask) {
  const size = version * 4 + 17
  const modules = Array.from({ length: size }, () => new Array(size).fill(false))
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false))
  const set = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    modules[y][x] = dark
    reserved[y][x] = true
  }
  // الگوهای یابنده (۷×۷) با حاشیه‌ی روشن جداکننده
  const finder = (x0, y0) => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6
        const dark = inside && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4))
        set(x0 + dx, y0 + dy, dark)
      }
    }
  }
  finder(0, 0)
  finder(size - 7, 0)
  finder(0, size - 7)
  // الگوهای زمان‌بندی (ردیف و ستون ۶)
  for (let i = 8; i < size - 8; i++) {
    set(i, 6, i % 2 === 0)
    set(6, i, i % 2 === 0)
  }
  // الگوهای تراز (۵×۵) به‌جز سه گوشه‌ی یابنده
  const centers = ALIGN[version] || []
  for (const cy of centers) {
    for (const cx of centers) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
        }
      }
    }
  }
  // اطلاعات فرمت: دو نسخه (کنار یابنده‌ی بالا-چپ و پخش‌شده در دو لبه)
  const fbits = formatBits(mask)
  const fbit = (i) => ((fbits >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) set(8, i, fbit(i))
  set(8, 7, fbit(6))
  set(8, 8, fbit(7))
  set(7, 8, fbit(8))
  for (let i = 9; i < 15; i++) set(14 - i, 8, fbit(i))
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, fbit(i))
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, fbit(i))
  set(8, size - 8, true) // ماژول تیره‌ی ثابت
  // اطلاعات نسخه (نسخه‌های ۷ و بالاتر)
  if (version >= 7) {
    const vbits = versionBits(version)
    for (let i = 0; i < 18; i++) {
      const b = ((vbits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const c = Math.floor(i / 3)
      set(a, c, b)
      set(c, a, b)
    }
  }
  return { size, modules, reserved }
}

// ماسک‌های استاندارد؛ x = ستون، y = ردیف
function masked(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0
    case 1: return y % 2 === 0
    case 2: return x % 3 === 0
    case 3: return (x + y) % 3 === 0
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  }
}

// چیدمان زیگزاگی کدواژه‌ها (از پایین-راست، دو ستون دو ستون، ستون ۶ زمان‌بندی رد می‌شود)
function placeData(layoutInfo, codewords, mask) {
  const { size, modules, reserved } = layoutInfo
  const totalBits = codewords.length * 8
  const bitAt = (i) => (codewords[i >> 3] >> (7 - (i & 7))) & 1
  let index = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (reserved[y][x]) continue
        let dark = index < totalBits ? bitAt(index) === 1 : false
        index++
        if (masked(mask, x, y)) dark = !dark
        modules[y][x] = dark
      }
    }
  }
}

// ---------- کدگذاری داده ----------
function encodeWords(bytes, version) {
  const bits = []
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4) // حالت byte
  pushBits(bytes.length, countBits(version))
  bytes.forEach((b) => pushBits(b, 8))
  const totalBits = dataWordsOf(version) * 8
  for (let i = 0; i < 4 && bits.length < totalBits; i++) bits.push(0) // مهره‌ی پایان
  while (bits.length % 8 !== 0) bits.push(0)
  const words = []
  for (let i = 0; i < bits.length; i += 8) {
    let w = 0
    for (let j = 0; j < 8; j++) w = (w << 1) | bits[i + j]
    words.push(w)
  }
  // بایت‌های پرکننده‌ی استاندارد: EC و 11 به‌تناوب
  for (let pad = 0xec; words.length < dataWordsOf(version); pad ^= 0xec ^ 0x11) words.push(pad)
  return words
}

// تقسیم به بلوک‌ها، تصحیح خطای هر بلوک و درهم‌بافی (interleave) طبق استاندارد
function interleave(words, version) {
  const { data: sizes, ec } = EC[version]
  const gen = rsGenerator(ec)
  const blocks = []
  let k = 0
  sizes.forEach((n) => {
    const d = words.slice(k, k + n)
    k += n
    blocks.push({ d, e: rsRemainder(d, gen) })
  })
  const out = []
  const maxData = Math.max(...sizes)
  for (let i = 0; i < maxData; i++) blocks.forEach((b) => { if (i < b.d.length) out.push(b.d[i]) })
  for (let i = 0; i < ec; i++) blocks.forEach((b) => out.push(b.e[i]))
  return out
}

// ---------- امتیاز ماسک (فقط برای زیبایی/خوانایی؛ روی درستی اثر ندارد) ----------
function penalty(modules) {
  const n = modules.length
  let score = 0
  const scan = (get) => {
    for (let a = 0; a < n; a++) {
      let color = null
      let run = 0
      for (let b = 0; b < n; b++) {
        const c = get(a, b)
        if (c === color) {
          run++
          if (run === 5) score += 3
          else if (run > 5) score += 1
        } else {
          color = c
          run = 1
        }
      }
    }
  }
  scan((a, b) => modules[a][b])
  scan((a, b) => modules[b][a])
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = modules[y][x]
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) score += 3
    }
  }
  const pat = [true, false, true, true, true, false, true]
  const finderLike = (get, a, b) => {
    for (let i = 0; i < 7; i++) if (get(a, b + i) !== pat[i]) return false
    let before = true
    let after = true
    for (let i = 1; i <= 4; i++) {
      if (b - i < 0 || get(a, b - i)) before = false
      if (b + 6 + i >= n || get(a, b + 6 + i)) after = false
    }
    return before || after
  }
  for (let a = 0; a < n; a++) {
    for (let b = 0; b + 7 <= n; b++) {
      if (finderLike((i, j) => modules[i][j], a, b)) score += 40
      if (finderLike((i, j) => modules[j][i], a, b)) score += 40
    }
  }
  let dark = 0
  for (const row of modules) for (const c of row) if (c) dark++
  const total = n * n
  const steps = Math.floor(Math.abs(dark * 20 - total * 10) / total)
  score += steps * 10
  return score
}

// ماتریس QR برای یک متن؛ null اگر متن از ظرفیت نسخه‌ی ۱۰ بزرگ‌تر باشد
// خروجی: { version, mask, size, modules } که modules[y][x] = true یعنی ماژول تیره
export function qrMatrix(text) {
  const bytes = utf8Bytes(text)
  let version = 0
  for (let v = 1; v <= 10; v++) {
    if (bytes.length <= qrCapacity(v)) {
      version = v
      break
    }
  }
  if (!version) return null
  const words = interleave(encodeWords(bytes, version), version)
  let best = null
  for (let mask = 0; mask < 8; mask++) {
    const info = layout(version, mask)
    placeData(info, words, mask)
    const p = penalty(info.modules)
    if (!best || p < best.penalty) best = { version, mask, size: info.size, modules: info.modules, penalty: p }
  }
  return { version: best.version, mask: best.mask, size: best.size, modules: best.modules }
}

// SVG آماده‌ی QR (رشته‌ی امن برای درج در صفحه/چاپ)؛ ماژول‌های هم‌ردیف در یک زیرمسیر جمع می‌شوند
// تا حجم SVG برای ده‌ها برچسب کم بماند.
export function qrSvg(text, { size = 96, quiet = 4, dark = '#0f172a', light = '#ffffff' } = {}) {
  const qr = qrMatrix(text)
  if (!qr) return ''
  const n = qr.size
  const total = n + quiet * 2
  const parts = []
  for (let y = 0; y < n; y++) {
    let x = 0
    while (x < n) {
      if (!qr.modules[y][x]) {
        x++
        continue
      }
      let run = 1
      while (x + run < n && qr.modules[y][x + run]) run++
      parts.push(`M${x + quiet} ${y + quiet}h${run}v1h-${run}z`)
      x += run
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" ` +
    `shape-rendering="crispEdges" role="img" aria-label="QR">` +
    `<rect width="${total}" height="${total}" fill="${light}"/>` +
    `<path d="${parts.join('')}" fill="${dark}"/></svg>`
  )
}

// خواندن ماتریس با همان قواعد (برای تست خودسازگاری): متن برگشتی باید با ورودی یکی باشد؛
// اگر اطلاعات فرمت/تصحیح خطا معتبر نباشد رشته‌ی خالی برمی‌گردد.
export function readQr(qr) {
  if (!qr || !Array.isArray(qr.modules)) return ''
  const { size, modules } = qr
  const version = (size - 17) / 4
  if (!EC[version]) return ''
  const get = (x, y) => modules[y][x]
  let raw = 0
  const first = []
  for (let i = 0; i <= 5; i++) first[i] = get(8, i)
  first[6] = get(8, 7)
  first[7] = get(8, 8)
  first[8] = get(7, 8)
  for (let i = 9; i < 15; i++) first[i] = get(14 - i, 8)
  first.forEach((b, i) => { if (b) raw |= 1 << i })
  const format = raw ^ 0x5412
  // بررسی BCH اطلاعات فرمت
  const data = format >>> 10
  let rem = data
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  if ((((data << 10) | rem) ^ 0x5412) !== raw) return ''
  if ((data >>> 3) !== LEVEL_L) return ''
  const mask = data & 7
  const info = layout(version, mask)
  const bits = []
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (info.reserved[y][x]) continue
        let dark = get(x, y)
        if (masked(mask, x, y)) dark = !dark
        bits.push(dark ? 1 : 0)
      }
    }
  }
  const total = dataWordsOf(version) + EC[version].ec * EC[version].data.length
  const words = []
  for (let i = 0; i < total; i++) {
    let w = 0
    for (let j = 0; j < 8; j++) w = (w << 1) | (bits[i * 8 + j] || 0)
    words.push(w)
  }
  // برگرداندن بلوک‌ها از حالت درهم‌بافته و بررسی سندرم صفر برای هر بلوک
  const { data: sizes, ec } = EC[version]
  const gen = rsGenerator(ec)
  const blocks = sizes.map(() => ({ d: [], e: [] }))
  let k = 0
  const maxData = Math.max(...sizes)
  for (let i = 0; i < maxData; i++) sizes.forEach((n, b) => { if (i < n) blocks[b].d.push(words[k++]) })
  for (let i = 0; i < ec; i++) sizes.forEach((_, b) => { blocks[b].e.push(words[k++]) })
  for (const b of blocks) {
    const check = rsRemainder(b.d.concat(b.e), gen)
    if (check.some((v) => v !== 0)) return ''
  }
  const stream = [].concat(...blocks.map((b) => b.d))
  const bitAt = (i) => (stream[i >> 3] >> (7 - (i & 7))) & 1
  let pos = 0
  const read = (len) => {
    let val = 0
    for (let i = 0; i < len; i++) val = (val << 1) | bitAt(pos++)
    return val
  }
  if (read(4) !== 0b0100) return ''
  const len = read(countBits(version))
  const bytes = []
  for (let i = 0; i < len; i++) bytes.push(read(8))
  // رمزگشایی UTF-8
  let out = ''
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i]
    if (b < 0x80) {
      out += String.fromCodePoint(b)
      i++
    } else if (b < 0xe0) {
      out += String.fromCodePoint(((b & 31) << 6) | (bytes[i + 1] & 63))
      i += 2
    } else if (b < 0xf0) {
      out += String.fromCodePoint(((b & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63))
      i += 3
    } else {
      out += String.fromCodePoint(((b & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63))
      i += 4
    }
  }
  return out
}
