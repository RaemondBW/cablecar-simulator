import test from 'node:test'
import assert from 'node:assert/strict'
import { routes, buildLine } from '../src/lines.js'
import { Run, ROPE, controls } from '../src/simulation.js'
import { cablePlan } from '../src/cable.js'

function drive(run, seconds, keys = {}) {
  for (let i = 0; i < seconds * 120; i++) run.update(1 / 120, { ...controls(), ...keys })
}
function rolling(speed = ROPE) {
  const r = new Run(buildLine(routes[0]))
  Object.assign(r, { started: true, track: 0, parked: false, v: speed })
  return r
}

test('a locked loaded car dissipates no grip work, even on the steep descent', () => {
  const r = rolling()
  r.passengers = 45
  r.grip = 1
  r.equipment.heat = 0.35
  drive(r, 4, { KeyW: 1 })
  assert.equal(r.speed, 9.5)
  assert.equal(r.equipment.slipPower, 0)
  assert.ok(r.equipment.heat < 0.35)
  assert.equal(r.equipment.wear, 0)
  assert.equal(r.equipment.damage.Hyde, 0)
})
test('overspeed without clamping leaves the cable intact, skinning scores the rope', () => {
  const brake = rolling(ROPE + 1.2),
    grab = rolling(ROPE + 1.2)
  drive(brake, 0.45, { track: 1, Space: 1 })
  drive(grab, 0.45, { grip: 1 })
  assert.equal(brake.equipment.damage.Hyde, 0)
  assert.ok(brake.equipment.trackWear > 0 && brake.equipment.wheelWear > 0)
  assert.equal(grab.equipment.warning, 'Skinning cable')
  assert.ok(grab.equipment.damage.Hyde > 0.05)
  assert.equal(grab.equipment.damage.Powell, 0)
  const inbound = grab.returnTrip()
  assert.equal(inbound.rope, 'Hyde')
  assert.equal(inbound.equipment.damage.Hyde, grab.equipment.damage.Hyde)
  assert.equal(new Run(grab.line).equipment.damage.Hyde, 0)
})
test('loaded slip at rest gets hot, loses traction and takes the car out of service', () => {
  const r = new Run(buildLine(routes[1]))
  const initial = r.equipment.capacity
  const held = { grip: 0.72, track: 1, Space: 1 }
  drive(r, 2, held)
  assert.equal(r.v, 0)
  assert.equal(r.equipment.warning, 'Grip slipping at rest')
  assert.ok(r.equipment.heat > 0.1 && r.equipment.wear > 0)
  assert.ok(r.equipment.capacity < initial)
  assert.equal(r.equipment.trackWear, 0)
  drive(r, 25, held)
  assert.equal(r.ended, 'Service suspended')
  assert.equal(r.grip, 0)
  assert.equal(r.fault.cause, 'Rope damaged by slip')
  assert.equal(r.equipment.damage.Powell, 1)
  assert.equal(r.score, -100)
  assert.equal(r.atTurntable, false)
})
test('full drop clears the bumper, upright jaws still cause a forced release', () => {
  const events = []
  for (const drop of [true, false]) {
    const r = new Run(buildLine(routes[4]), (name) => events.push(name))
    Object.assign(r, { s: r.zone.mark - 0.3, v: ROPE, track: 0, parked: false, started: true })
    if (drop) r.drop()
    drive(r, 0.15)
    assert.equal(r.dropped, true)
    assert.equal(r.equipment.damage.Powell > 0, !drop)
    assert.equal(r.score, drop ? 0 : -28)
    assert.equal(r.equipment.wear > 0, !drop)
    assert.equal(r.fault, null)
    assert.equal(r.drifting, true)
  }
  assert.equal(events.filter((x) => x === 'forced').length, 1)
  assert.equal(events.includes('gong'), false)
})
test('Jackson pickup requires stopping, clearance and an explicit pickup request', () => {
  const r = new Run(buildLine(routes[1]))
  r.index = r.stops.findIndex((stop) => stop.cross === 'Jackson')
  Object.assign(r, { s: r.line.pickup - 2, v: 1, started: true, track: 0, parked: false })
  r.drop()
  r.crewAssist()
  assert.ok(r.dropped)
  drive(r, 1.1, { track: 1 })
  assert.ok(r.boarding)
  r.crewAssist()
  assert.equal(r.pickupReady, false)
  drive(r, 4, { KeyW: 1 })
  assert.equal(r.grip, 0)
  assert.ok(r.pickupReady)
  r.crewAssist()
  assert.equal(r.rope, 'Mason')
  assert.equal(r.dropped, false)
  assert.equal(r.zone.name, 'Mason')
  drive(r, 1, { KeyW: 1 })
  assert.ok(r.v > 0)
})
test('wrong adjustment limits either clamping force or travel and cannot change in motion', () => {
  for (const setting of [0, 1, 2]) {
    const r = new Run(buildLine(routes[0]))
    r.passengers = 45
    assert.ok(r.adjustGrip(setting))
    drive(r, 4, { grip: 1 })
    assert.equal(r.locked, setting === 1)
    assert.equal(r.equipment.travel < 1, setting === 2)
    assert.equal(r.adjustGrip(1), false)
  }
})
test('both directions on Powell must drop at California, with different pickups', () => {
  const line = buildLine(routes[1])
  const north = cablePlan(line, 1).zones[0]
  const south = cablePlan(line, -1).zones.find((z) => z.name === 'California')
  assert.equal(north.pickup, line.pickup)
  assert.ok(north.mark < line.drop && south.mark > line.drop && south.pickup < line.drop)
  assert.equal(
    cablePlan(buildLine(routes[3]), 1).zones.some((z) => z.name === 'Powell'),
    false,
  )
  const r = new Run(line, undefined, -1)
  r.s = 300
  r.resetSchedule()
  assert.equal(r.rope, 'Powell')
  assert.equal(r.zone.name, 'Market')
})
test('a moving car misses the pickup and cannot automatically regrip beyond the dip', () => {
  const r = new Run(buildLine(routes[4]))
  r.index = r.stops.findIndex((stop) => stop.cross === 'Jackson')
  Object.assign(r, { s: r.line.pickup + 4, v: 2, started: true, track: 0, parked: false })
  r.drop()
  drive(r, 0.75, { KeyW: 1 })
  assert.ok(r.dropped && r.v > 0 && !r.grip)
  assert.deepEqual(r.equipment.faults, ['Missed pickup at Jackson'])
  assert.equal(r.score, 0)
  r.crewAssist()
  assert.ok(r.dropped)
  drive(r, 2, { track: 1 })
  r.crewAssist()
  assert.equal(r.dropped, false)
})

test('progressively taking the load on the California drill does not scrape the rope', () => {
  const r = new Run(buildLine(routes[4]))
  r.s = r.line.drop - 36
  r.resetSchedule()
  for (let i = 0; i < 1200 && r.toMarker > 9; i++) {
    r.update(1 / 120, { ...controls(), KeyW: 1 })
    assert.ok(r.v >= 0)
  }
  assert.ok(r.toMarker <= 9)
  r.drop()
  drive(r, 1)
  assert.ok(r.equipment.heat > 0 && r.equipment.wear > 0)
  assert.equal(r.equipment.damage.Powell, 0)
  assert.equal(r.fault, null)
})
