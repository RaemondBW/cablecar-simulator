import test from 'node:test'
import assert from 'node:assert/strict'
import { routes, buildLine } from '../src/lines.js'
import { Run, controls } from '../src/simulation.js'
import { toe, split, middle, passingPosition } from '../src/track.js'

test('Powell turntables have a single lead and a smooth split on both departures', () => {
  for (const route of routes.slice(0, 3)) {
    const line = buildLine(route)
    for (const origin of route.short ? [line.end] : [0, line.end]) {
      const sign = origin === 0 ? 1 : -1
      for (let d = 0; d <= toe; d++) {
        const s = origin + sign * d
        assert.deepEqual(line.track.point(s, -1), line.track.point(s, 1))
        assert.equal(line.track.offset(s, 1), middle)
      }
      for (const branch of [1, -1]) {
        let last = 0
        for (let d = toe; d <= split; d += 0.25) {
          const s = origin + sign * d
          const offset = branch * (line.track.offset(s, branch) - middle)
          assert.ok(offset >= last)
          if (d === toe || d === split) assert.equal(line.track.point(s, branch).a, line.at(s).a)
          last = offset
        }
        assert.equal(last, 1.6)
      }
    }
  }
})

test('right-hand running keeps an opposing car to the left through both bends', () => {
  const car = new Run(buildLine(routes[1]))
  for (const run of [car, car.returnTrip()]) {
    for (let s = split; s <= run.line.end - split; s += 1) {
      const p = run.line.track.point(s, run.branch)
      const q = run.line.track.point(s, -run.branch)
      const right = run.direction * ((p.x - q.x) * Math.cos(p.a) + (p.z - q.z) * Math.sin(p.a))
      assert.ok(Math.abs(right - 3.2) < 1e-6)
    }
  }
})

test('switch selection survives a rollback and oncoming cars wait clear of the points', () => {
  const car = new Run(buildLine(routes[1]))
  car.time = 800
  for (const branch of [-1, 1]) {
    const run = car.returnTrip(branch)
    assert.equal(passingPosition(run), run.line.end - 65)
    run.time = 25
    run.s -= 20
    assert.equal(passingPosition(run), run.line.end - split - 5)
    Object.assign(run, { v: -1, started: true, parked: false, track: 0 })
    run.update(1 / 120, controls())
    assert.ok(run.s > run.line.end - 20)
    assert.equal(run.branch, branch)
    assert.equal(Math.sign(run.line.track.offset(run.s, run.branch) - middle), branch)
  }
})

test('cross traffic collision checks follow the occupied pair of rails', () => {
  const r = new Run(buildLine(routes[1]))
  const c = r.traffic[0]
  c.clock = 23.1
  assert.equal(c.update(0, c.block.d, 0), false)
  assert.equal(c.update(0, c.block.d, -3.2), true)
})

test('cross traffic shows brake lights during deceleration and releases them as each car pulls away', () => {
  const light = new Run(buildLine(routes[1])).traffic[0]
  const at = (clock) => {
    light.clock = clock
    light.update(0, Infinity)
    return light.cars.map((c) => c.braking)
  }
  assert.ok(at(7).every((on) => !on))
  assert.deepEqual(at(10), [true, true, false, false, false, false])
  assert.ok(at(17).every(Boolean))
  assert.deepEqual(at(21.25), [false, true, true, true, true, true])
  assert.ok(at(26).every((on) => !on))
})
