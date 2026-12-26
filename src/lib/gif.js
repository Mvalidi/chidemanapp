// ساخت GIF متحرک (GIF89a) بدون هیچ وابستگی بیرونی — برای «چرخش ۳۶۰ درجه»ی نمای سه‌بعدی
// که در واتس‌اپ/پیام‌رسان‌ها به‌راحتی برای مشتری فرستاده می‌شود.
// ورودی: فریم‌های RGBA (Uint8ClampedArray به طول width×height×4)؛ خروجی: Uint8Array بایت‌های GIF.
// مراحل: ساخت پالت مشترک با «برش میانه» (median cut)، نگاشت هر پیکسل به نزدیک‌ترین رنگ پالت
// (با کش رنگ‌ها) و کدگذاری LZW استاندارد GIF + بلوک‌های ۲۵۵ بایتی.

// ---------- پالت: برش میانه (median cut) روی نمونه‌ی پیکسل‌ها ----------
function sampleColors(frames, width, height, maxSamples = 24000) {
  const total = width * height * frames.length
  const step = Math.max(1, Math.floor(total / maxSamples))
  const out = []
  let counter = 0
  for (const frame of frames) {
    for (let i = 0; i < frame.length; i += 4) {
      counter++
      if (counter % step !== 0) continue
      out.push([frame[i], frame[i + 1], frame[i + 2]])
    }
  }
  return out
}

function boxRange(box) {
  let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0
  for (const [r, g, b] of box) {
    if (r < minR) minR = r
    if (r > maxR) maxR = r
    if (g < minG) minG = g
    if (g > maxG) maxG = g
    if (b < minB) minB = b
    if (b > maxB) maxB = b
  }
  const dr = maxR - minR, dg = maxG - minG, db = maxB - minB
  const channel = dr >= dg && dr >= db ? 0 : dg >= db ? 1 : 2
  return { range: Math.max(dr, dg, db), channel }
}

// پالت ۲۵۶ رنگی (۲۵۶×۳ بایت) از نمونه‌ها
export function buildPalette(frames, width, height, paletteSize = 256) {
  const samples = sampleColors(frames, width, height)
  let boxes = samples.length ? [samples] : [[[0, 0, 0]]]
  while (boxes.length < paletteSize) {
    // جعبه‌ای که بیشترین گستره‌ی رنگی را دارد برای برش انتخاب می‌شود
    let pick = -1
    let pickRange = -1
    let pickChannel = 0
    boxes.forEach((box, i) => {
      if (box.length < 2) return
      const { range, channel } = boxRange(box)
      if (range > pickRange) {
        pick = i
        pickRange = range
        pickChannel = channel
      }
    })
    if (pick < 0 || pickRange <= 0) break
    const box = boxes[pick]
    box.sort((a, b) => a[pickChannel] - b[pickChannel])
    const mid = Math.floor(box.length / 2)
    boxes.splice(pick, 1, box.slice(0, mid), box.slice(mid))
  }
  const palette = new Uint8Array(paletteSize * 3)
  boxes.forEach((box, i) => {
    if (i >= paletteSize) return
    let r = 0, g = 0, b = 0
    for (const c of box) {
      r += c[0]
      g += c[1]
      b += c[2]
    }
    const n = Math.max(1, box.length)
    palette[i * 3] = Math.round(r / n)
    palette[i * 3 + 1] = Math.round(g / n)
    palette[i * 3 + 2] = Math.round(b / n)
  })
  return palette
}

// نگاشت فریم RGBA به شاخص‌های پالت (با کش رنگ برای سرعت)
export function mapFrameToIndices(frame, width, height, palette) {
  const count = width * height
  const out = new Uint8Array(count)
  const cache = new Map()
  const entries = palette.length / 3
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    const r = frame[p], g = frame[p + 1], b = frame[p + 2]
    const key = (r << 16) | (g << 8) | b
    let idx = cache.get(key)
    if (idx === undefined) {
      let best = 0
      let bestDist = Infinity
      for (let e = 0; e < entries; e++) {
        const dr = r - palette[e * 3]
        const dg = g - palette[e * 3 + 1]
        const db = b - palette[e * 3 + 2]
        const dist = dr * dr + dg * dg + db * db
        if (dist < bestDist) {
          bestDist = dist
          best = e
          if (dist === 0) break
        }
      }
      idx = best
      cache.set(key, idx)
    }
    out[i] = idx
  }
  return out
}

// ---------- کدگذاری LZW استاندارد GIF ----------
export function lzwEncode(indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize
  const endCode = clearCode + 1
  const mask = clearCode - 1
  const bytes = []
  let bitBuf = 0
  let bitCount = 0
  let codeSize = minCodeSize + 1
  let next = endCode + 1
  let table = new Map()

  const emit = (code) => {
    bitBuf |= code << bitCount
    bitCount += codeSize
    while (bitCount >= 8) {
      bytes.push(bitBuf & 0xff)
      bitBuf >>= 8
      bitCount -= 8
    }
  }

  emit(clearCode)
  let prefix = indices[0] & mask
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i] & mask
    const key = (prefix << 8) | k
    const found = table.get(key)
    if (found !== undefined) {
      prefix = found
      continue
    }
    emit(prefix)
    if (next === 4096) {
      emit(clearCode)
      table = new Map()
      next = endCode + 1
      codeSize = minCodeSize + 1
    } else {
      // پیش از افزودن کد تازه، اگر از ظرفیت پهنای فعلی گذشتیم یک بیت اضافه می‌شود
      if (next >= 1 << codeSize) codeSize++
      table.set(key, next++)
    }
    prefix = k
  }
  emit(prefix)
  emit(endCode)
  if (bitCount > 0) bytes.push(bitBuf & 0xff)
  return bytes
}

// تبدیل رشته‌ی بایت‌های LZW به بلوک‌های ≤۲۵۵ بایتی GIF
function pushSubBlocks(out, bytes) {
  for (let i = 0; i < bytes.length; i += 255) {
    const chunk = bytes.slice(i, i + 255)
    out.push(chunk.length, ...chunk)
  }
  out.push(0)
}

// اندازه‌های GIF روی چند بایت کم‌ارزش اول
function pushU16(out, value) {
  out.push(value & 0xff, (value >> 8) & 0xff)
}

// ساخت GIF متحرک؛ frames = آرایه‌ی فریم‌های RGBA
export function encodeGif({ width, height, frames, delayMs = 80, loop = 0, paletteSize = 256 }) {
  if (!frames || !frames.length) return new Uint8Array(0)
  const palette = buildPalette(frames, width, height, paletteSize)
  const out = []
  // سرصفحه + شناسه‌ی صفحه (رنگ‌های ۸ بیتی، جدول رنگ سراسری ۲۵۶ رنگ)
  for (const ch of 'GIF89a') out.push(ch.charCodeAt(0))
  pushU16(out, width)
  pushU16(out, height)
  out.push(0xf7, 0, 0)
  for (let i = 0; i < 256 * 3; i++) out.push(palette[i] || 0)
  // حلقه‌ی بی‌پایان (Netscape 2.0)
  out.push(0x21, 0xff, 0x0b)
  for (const ch of 'NETSCAPE2.0') out.push(ch.charCodeAt(0))
  out.push(0x03, 0x01)
  pushU16(out, loop)
  out.push(0x00)
  const delay = Math.max(2, Math.round(delayMs / 10))
  frames.forEach((frame) => {
    const indices = mapFrameToIndices(frame, width, height, palette)
    // کنترل گرافیکی: disposal = 1 (نگاه‌داشتن فریم)، بدون شفافیت
    out.push(0x21, 0xf9, 0x04, 0x04)
    pushU16(out, delay)
    out.push(0x00, 0x00)
    // توصیفگر تصویر (تمام کادر، بدون جدول رنگ محلی)
    out.push(0x2c)
    pushU16(out, 0)
    pushU16(out, 0)
    pushU16(out, width)
    pushU16(out, height)
    out.push(0x00)
    out.push(8) // حداقل اندازه‌ی کد
    pushSubBlocks(out, lzwEncode(indices, 8))
  })
  out.push(0x3b)
  return Uint8Array.from(out)
}
