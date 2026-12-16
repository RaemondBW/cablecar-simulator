import test from 'node:test'
import assert from 'node:assert/strict'
import { buildLine, routes } from '../src/lines.js'
import { Run, controls } from '../src/simulation.js'
import { streetPose } from '../src/streetTraffic.js'

function step(run, seconds, input = {}) {
  const keys = { ...controls(), ...input }
  for (let i = 0; i < 120 * seconds; i++) run.update(1 / 120, keys)
}

test('street traffic travels in both directions and turns clear of the Market plaza', () => {
  const run = new Run(buildLine(routes[1]))
  const ellis = run.line.blocks[1].d
  for (const lane of run.street.lanes) {
    const car = lane.cars[0]
    const before = car.s
    step(run, 0.5)
    assert.ok((car.s - before) * lane.dir > 1)
    const turn = streetPose(run.line, { ...car, s: ellis - 25 })
    assert.ok(-turn.z > -run.line.at(ellis).z)
    assert.ok(Math.abs(turn.x) > 25)
    assert.equal(turn.steer, (lane.dir * Math.PI) / 2)
    const exit = streetPose(run.line, { ...car, s: run.line.end + 25 })
    const end = run.line.at(run.line.end)
    assert.ok(Math.hypot(exit.x - end.x, exit.z - end.z) > 25)
    assert.equal(exit.steer, (-lane.dir * Math.PI) / 2)
  }
})

test('a curb departure signals at rest, noses out, straightens and drives away', () => {
  const r = new Run(buildLine(routes[0]))
  const lane = r.street.active,
    car = lane.waiting[0],
    space = car.s
  const input = { KeyW: 1 }
  step(r, 1, input)
  assert.equal(car.indicator, -1)
  assert.equal(car.s, space)
  step(r, 2.8, input)
  assert.ok(car.offset < 4.18 && car.steer > 0 && car.s > space)
  assert.ok(lane.cars.includes(car) && !lane.waiting.includes(car))
  assert.equal(r.street.warning, 'Car pulling out')
  step(r, 2, input)
  assert.equal(car.indicator, 0)
  assert.equal(car.steer, 0)
  assert.equal(car.offset, 4.18)
  assert.ok(car.travel > 17 && !r.crash)
})

test('red lights hold street traffic behind the crosswalk, then release the queue', () => {
  const r = new Run(buildLine(routes[3]))
  const light = r.traffic[0],
    lane = r.street.active
  const car = lane.cars.at(-1)
  lane.cars = [car]
  car.s = light.block.d - 26
  light.clock = 21
  step(r, 6)
  assert.equal(car.s, light.block.d - 11)
  assert.ok(car.braking && !car.speed)
  step(r, 11)
  assert.ok(car.s > light.block.d && car.speed > 0)
})

for (const dir of [1, -1]) {
  test('only a local player bell moves the blocking Waymo in direction ' + dir, () => {
    const events = []
    const r = new Run(buildLine(routes[1]), (name) => events.push(name), dir)
    const lane = r.street.active,
      waymo = lane.doubles[0]
    const other = r.street.lanes.find((l) => l.dir !== dir).doubles[0]
    const original = waymo.s
    r.s = original - dir * 51
    r.bell()
    r.s = original - dir * 22
    step(r, 5)
    assert.equal(waymo.s, original)
    assert.equal(waymo.indicator, 2)
    assert.ok(!r.street.ahead(r).called)
    assert.equal(events.filter((e) => e === 'gong').length, 1)
    r.bell(2)
    step(r, 0.6)
    assert.ok(r.street.ahead(r).called)
    assert.equal(waymo.s, original)
    r.bell()
    step(r, 0.5)
    assert.ok(r.street.ahead(r).moving)
    assert.ok((waymo.s - original) * dir > 0)
    step(r, 3)
    assert.ok(!r.street.ahead(r))
    assert.ok(lane.cars.includes(waymo) && !lane.doubles.includes(waymo))
    assert.equal(waymo.indicator, 0)
    assert.equal(waymo.offset, 4.18)
    assert.equal(other.travel, 0)
  })
}

test('ignoring the hazards causes a collision, while an early ring lets the tram pass', () => {
  for (const ring of [true, false]) {
    const r = new Run(buildLine(routes[1]))
    const target = r.street.active.doubles[0]
    const start = target.s
    r.s = start - 21
    if (ring) r.bell()
    step(r, 9, { KeyW: 1 })
    if (ring) assert.ok(r.s > start + 6 && !r.crash)
    else {
      assert.equal(r.crash.maneuver, 'waymo')
      assert.equal(r.ended, 'Traffic collision')
      assert.equal(target.travel, 0)
    }
  }
})

test('a bell during a pass is remembered until the merging lane is clear', () => {
  const r = new Run(buildLine(routes[1]))
  const lane = r.street.active,
    waymo = lane.doubles[0]
  const car = lane.cars.at(-1)
  lane.cars = [car]
  car.s = waymo.s - 12
  r.s = waymo.s - 40
  r.bell()
  step(r, 1.8)
  assert.ok(car.offset < 1.5)
  assert.equal(waymo.travel, 0)
  step(r, 4)
  assert.ok(car.s - waymo.s > 20 && waymo.travel > 0)
})

test('Muni buses queue with room behind them, wait for clearance and cross on red', () => {
  const run = new Run(buildLine(routes[1]))
  const geary = run.traffic.find((c) => c.block.cross === 'Geary')
  const bus = geary.cars.find((c) => c.bus)
  assert.match(bus.bus, /38R/)
  const following = geary.cars.find((c) => c.side === bus.side && c.rank === 1)
  geary.clock = 18.9
  for (let i = 0; i < 60; i++) assert.equal(geary.update(0.1, geary.block.d), false)
  assert.equal(geary.clock, 19)
  assert.ok(bus.braking && !geary.busCrossing)
  let crossed = false
  for (let i = 0; i < 149; i++) {
    geary.update(0.1, geary.block.d - 15)
    assert.ok(following.x - bus.x > 8.5)
    if (geary.busCrossing) {
      crossed = true
      assert.equal(geary.light, 'red')
    }
  }
  assert.ok(crossed && bus.x < -35)
})

test('the trailing end of the bus still crosses the rail after its centre passes', () => {
  const r = new Run(buildLine(routes[1]))
  const geary = r.traffic.find((c) => c.block.cross === 'Geary')
  r.s = geary.block.d + 3
  geary.clock = 26.5
  step(r, 1 / 120)
  assert.equal(r.crash.maneuver, 'bus')
  assert.ok(geary.hit.x < -5 && geary.hit.x > -7.3)
})

test('traffic practice starts behind a car and a delivery rider arcs onto the rails', () => {
  const r = new Run(buildLine(routes[1]))
  r.startStreetTraffic()
  step(r, 5)
  assert.equal(r.street.clock, 0)
  assert.equal(r.street.lead.car.offset, 1.6)
  const rider = r.street.active.waiting.find((c) => c.delivery)
  assert.ok(rider && rider.s > r.s)
  let turned = false,
    merged = false
  for (let i = 0; i < 120 * 18; i++) {
    r.update(1 / 120, { ...controls(), KeyW: 1 })
    if (rider.steer > 0.08 && Math.abs(rider.lean) > 0.01) turned = true
    if (r.street.lead?.car === rider && rider.offset === 1.6) merged = true
  }
  assert.ok(turned && merged && rider.travel > 35)
  assert.equal(r.crash, null)
})

test('a stopped car in the running lane can be followed safely or hit', () => {
  for (const brake of [true, false]) {
    const r = new Run(buildLine(routes[1]))
    r.startStreetTraffic()
    const geary = r.traffic.find((c) => c.block.cross === 'Geary')
    geary.clock = 19
    const car = r.street.active.cars.at(-1)
    car.s = geary.block.d - 11
    car.speed = 0
    r.s = car.s - 19
    Object.assign(r, { started: true, parked: false, v: 4.2, track: 0, grip: 1 })
    step(r, 4, brake ? { KeyD: 1, KeyS: 1, Space: 1 } : { KeyW: 1 })
    if (brake) assert.ok(!r.crash && r.street.lead.car === car)
    else assert.equal(r.crash.maneuver, 'following')
  }
})

test('a moped in the track lane has its own shorter impact distance', () => {
  const r = new Run(buildLine(routes[1]))
  r.startStreetTraffic()
  step(r, 8, { KeyW: 1 })
  const rider = r.street.lead.car
  assert.ok(rider.delivery)
  r.s = rider.s - 5.8
  step(r, 1 / 120)
  assert.equal(r.crash, null)
  r.s = rider.s - 4.8
  step(r, 1 / 120)
  assert.equal(r.crash.maneuver, 'delivery')
})
