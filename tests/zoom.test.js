// تست‌های منطق زوم و پیمایش نقشه‌ها (بدون DOM). اجرا: npm test
import test from 'node:test'
import assert from 'node:assert/strict'

import { ZOOM_MIN, ZOOM_MAX, ZOOM_STEP, PAN_SLACK, zoomLevel, isFitted, zoomAt, zoomBy, panBy, viewBoxOf } from '../src/lib/zoom.js'

const base = { x: 0, y: 0, w: 1000, h: 800 }

test('بزرگ‌نمایی بین حداقل و حداکثر می‌ماند', () => {
  let box = base
  for (let i = 0; i < 40; i += 1) box = zoomBy(box, base, 1)
  assert.ok(zoomLevel(box, base) <= ZOOM_MAX + 1e-9)
  assert.ok(Math.abs(zoomLevel(box, base) - ZOOM_MAX) < 1e-9)
  assert.ok(Math.abs(box.h - base.h / ZOOM_MAX) < 1e-9)

  for (let i = 0; i < 60; i += 1) box = zoomBy(box, base, -1)
  assert.ok(Math.abs(zoomLevel(box, base) - ZOOM_MIN) < 1e-9)
})

test('زوم نقطه‌ی زیر نشانگر را سر جایش نگه می‌دارد', () => {
  const focus = { x: 250, y: 600 }
  const next = zoomAt(base, base, ZOOM_STEP, focus)
  // نسبت فاصله‌ی نقطه تا لبه‌های کادر قبل و بعد از زوم یکی است
  const before = { x: (focus.x - base.x) / base.w, y: (focus.y - base.y) / base.h }
  const after = { x: (focus.x - next.x) / next.w, y: (focus.y - next.y) / next.h }
  assert.ok(Math.abs(before.x - after.x) < 1e-9)
  assert.ok(Math.abs(before.y - after.y) < 1e-9)
  assert.ok(zoomLevel(next, base) > 1)
})

test('زوم از مرکز، مرکز کادر را ثابت می‌گذارد', () => {
  const next = zoomBy(base, base, 1)
  const center = { x: base.x + base.w / 2, y: base.y + base.h / 2 }
  assert.ok(Math.abs(next.x + next.w / 2 - center.x) < 1e-9)
  assert.ok(Math.abs(next.y + next.h / 2 - center.y) < 1e-9)
})

test('پیمایش کادر را جابه‌جا می‌کند ولی نقشه را گم نمی‌کند', () => {
  const zoomed = zoomBy(base, base, 3)
  const panned = panBy(zoomed, base, 100000, 100000)
  assert.equal(panned.w, zoomed.w)
  assert.equal(panned.h, zoomed.h)
  // حداکثر فاصله از نقشه = حاشیه‌ی مجاز
  assert.ok(panned.x <= base.x + base.w + base.w * PAN_SLACK - zoomed.w + 1e-9)
  assert.ok(panned.y <= base.y + base.h + base.h * PAN_SLACK - zoomed.h + 1e-9)

  const other = panBy(zoomed, base, -100000, -100000)
  assert.ok(other.x >= base.x - base.w * PAN_SLACK - 1e-9)
  assert.ok(other.y >= base.y - base.h * PAN_SLACK - 1e-9)
})

test('کادر کامل «جا داده شده» شناخته می‌شود و viewBox درست ساخته می‌شود', () => {
  assert.equal(isFitted(null, base), true)
  assert.equal(isFitted(base, base), true)
  const zoomed = zoomBy(base, base, 2)
  assert.equal(isFitted(zoomed, base), false)
  assert.equal(viewBoxOf(zoomed), `${zoomed.x} ${zoomed.y} ${zoomed.w} ${zoomed.h}`)
  assert.equal(zoomLevel(null, base), 1)
})
