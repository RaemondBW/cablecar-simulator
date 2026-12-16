import test from 'node:test'
import assert from 'node:assert/strict'
import { BellPull } from '../src/bell.js'
import { Turntable, rimSweep, RimStroke } from '../src/turntable.js'

test('rope can be held between accents with no repeats or release strikes', () => {
  const rope = new BellPull()
  rope.grab(1, 0, 0, 0, 60)
  const soft = rope.move(1, 0, 35, 300)
  assert.ok(soft > 0)
  assert.equal(rope.move(1, 0, 75, 340), undefined)
  rope.update(0.5)
  assert.equal(rope.travel, 1)
  assert.equal(rope.move(1, 0, 52, 380), undefined)
  assert.equal(rope.move(1, 0, 86, 415), undefined)
  rope.move(1, 0, 12, 452)
  const accent = rope.move(1, 12, 54, 492)
  assert.ok(accent > soft)
  assert.equal(rope.release(1, 497), undefined)
  rope.update(3)
  assert.equal(rope.travel, 0)
  assert.equal(rope.sway, 0)
})
test('no extra hits from canceled gestures, small pulls or tapping during rebound', () => {
  const rope = new BellPull()
  rope.grab(1, 0, 0, 0, 60)
  assert.equal(rope.release(1, 45, true), undefined)
  rope.grab(2, 0, 0, 50, 60)
  assert.equal(rope.move(2, 0, 11, 70), undefined)
  assert.equal(rope.release(2, 105), undefined)
  rope.strike(1)
  rope.grab(3, 0, 0, 150, 60)
  assert.equal(rope.move(3, 0, 0, 185), undefined)
  assert.ok(rope.release(3, 185))
})
function sweep(t, sign = 1) {
  const stroke = new RimStroke()
  for (let i = 0; i <= 12; i++) {
    const a = (sign * i * Math.PI) / 24
    t.sweep(stroke, { x: 5 * Math.cos(a), z: 5 * Math.sin(a) })
  }
}
test('only curved strokes along the rim can rotate the table', () => {
  for (const sign of [-1, 1]) {
    const t = new Turntable()
    t.advance('spin')
    t.shove(10)
    for (const z of [1, 3, 4.5]) {
      const stroke = new RimStroke()
      for (let x = -6; x < 6; x += 0.1) t.sweep(stroke, { x, z })
    }
    t.update(1)
    assert.equal(t.angle, 0)
    assert.equal(t.spinSign, 0)
    sweep(t, sign)
    t.update(3)
    assert.equal(t.spinSign, sign)
    const angle = t.angle
    assert.ok(angle > 0 && angle < 90)
    sweep(t, -sign)
    t.update(2)
    assert.equal(t.angle, angle)
  }
})
test('turntable coasts between pushes and stops automatically at each stage', () => {
  const t = new Turntable()
  const hold = (seconds) => {
    for (let i = 0; i < 120 * seconds; i++) t.update(1 / 120)
  }
  hold(3)
  assert.equal(t.position, 0)
  t.shove(1)
  hold(4)
  assert.equal(t.phase, 'load')
  assert.ok(t.position > 0 && t.position < 0.2)
  assert.equal(t.speed, 0)
  const pushUntil = (phase) => {
    for (let i = 0; i < 30 && t.phase !== phase; i++) {
      if (t.phase === 'spin') sweep(t)
      else t.shove(1)
      hold(0.5)
    }
    assert.equal(t.phase, phase)
    assert.equal(t.speed, 0)
    assert.equal(t.effort, 0)
  }
  pushUntil('spin')
  assert.equal(t.angle, 0)
  sweep(t)
  hold(0.3)
  const before = t.angle
  hold(0.1)
  assert.ok(t.angle > before)
  hold(3)
  assert.ok(t.angle < 180)
  assert.equal(t.speed, 0)
  pushUntil('exit')
  assert.equal(t.angle, 180)
  assert.equal(t.position, 1)
  assert.equal(t.branch, -1)
  t.selectBranch(1)
  assert.equal(t.branch, -1)
  pushUntil('done')
  t.selectBranch(1)
  assert.equal(t.branch, 1)
  t.selectBranch(-1)
  assert.equal(t.branch, -1)
  assert.equal(t.position, 0)
  assert.equal(t.offset * Math.cos(Math.PI), 11)
})

test('a rim push uses the tangent and allows either rotation from rest', () => {
  const front = { x: 0, z: 5 }
  assert.equal(rimSweep(front, { x: 0, z: 3 }), 0)
  assert.equal(rimSweep(front, { x: -5, z: 0 }), Math.PI / 2)
  assert.equal(rimSweep(front, { x: 5, z: 0 }), -Math.PI / 2)
  assert.equal(rimSweep(front, { x: 0, z: 0 }), 0)
  const half = new Turntable(),
    full = new Turntable()
  half.shove(0.5)
  full.shove(1)
  assert.equal(full.speed, 0)
  full.update(0.05)
  assert.ok(full.position > 0)
  full.update(1.95)
  half.update(2)
  assert.ok(full.position > half.position && half.position > 0)
  assert.equal(full.speed, 0)
})
