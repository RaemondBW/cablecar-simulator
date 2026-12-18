import { Turntable, RimStroke } from '../src/turntable.js'
import { LeverGuide } from '../src/tutorial.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { routes, buildLine } from '../src/lines.js'
import { Run, controls, ROPE } from '../src/simulation.js'

const dt = 1 / 120
function step(r, seconds, input = {}) {
  const k = { ...controls(), ...input }
  for (let i = 0; i < seconds * 120; i++) r.update(dt, k)
}
function car(n = 0) {
  return new Run(buildLine(routes[n]))
}

test('the moving cable both pulls and restrains a loaded car', () => {
  for (const grade of [-0.21, 0, 0.18]) {
    const r = car()
    r.line.at = () => ({ g: grade })
    r.passengers = 45
    r.grip = 1
    r.track = 0
    r.parked = false
    r.started = true
    step(r, 6, { KeyW: 1 })
    assert.equal(r.speed, 9.5)
    r.v = ROPE + 0.7
    step(r, 2, { KeyW: 1 })
    assert.equal(r.v, ROPE)
  }
})

test('free-running jaws allow downhill acceleration, a dropped rope needs pickup', () => {
  const r = car()
  r.track = 0
  r.parked = false
  r.started = true
  step(r, 1)
  assert.ok(r.v > 1.4)
  r.drop()
  step(r, 1, { KeyW: 1 })
  assert.equal(r.grip, 0)
  r.crewAssist()
  assert.ok(r.dropped)
  step(r, 3, { Space: 1, KeyD: 1 })
  assert.equal(r.v, 0)
  r.crewAssist()
  assert.equal(r.dropped, false)
})

test('wheel pedal and track brake spring back and the red wedge ends the run', () => {
  const r = car(3)
  r.track = 0
  r.parked = false
  r.v = ROPE
  r.started = true
  step(r, 0.3, { Space: 1, KeyD: 1 })
  const partial = r.track
  assert.ok(r.foot === 1 && r.v < ROPE)
  step(r, 0.32)
  assert.ok(partial > 0 && partial < 1)
  assert.equal(r.track, 0)
  assert.equal(r.foot, 0)
  r.emergency()
  step(r, 1)
  assert.equal(r.v, 0)
  assert.equal(r.ended, 'Slot brake set')
})

test('a loose grip and unbraked grade can cause rollback or overspeed', () => {
  const r = car()
  r.track = 0
  r.parked = false
  r.started = true
  step(r, 6)
  assert.ok(r.speed > 17)
  assert.equal(r.ended, '')
  step(r, 8)
  assert.equal(r.ended, 'Car derailed')
  assert.equal(r.crash.street, 'Chestnut St')
  assert.equal(r.crash.cause, 'grade change')
  assert.ok(r.crash.speed > 25)
  assert.equal(r.v, 0)
  const hill = car(4)
  hill.s = 30
  hill.started = true
  hill.track = 0
  hill.parked = false
  hill.grip = 0.1
  step(hill, 1, { grip: 0.1 })
  assert.ok(hill.v < 0 && hill.s < 30)
  assert.equal(hill.ended, '')
  step(hill, 3, { KeyD: 1, Space: 1 })
  assert.equal(hill.v, 0)
  assert.equal(hill.crash, null)
})

test('carrying a clamped grip into the California bumper damages the cable and suspends service', () => {
  const r = car(4)
  r.s = r.line.drop - 6
  r.v = ROPE
  r.grip = 1
  r.track = 0
  r.parked = false
  r.started = true
  step(r, 1, { KeyW: 1 })
  assert.equal(r.dropped, true)
  assert.equal(r.score, -100)
  assert.equal(r.fault.cause, 'Forced cable release')
  assert.equal(r.equipment.damage.Powell, 1)
  assert.ok(r.equipment.wear > 0)
  step(r, 4, { KeyW: 1 })
  r.crewAssist()
  assert.equal(r.ended, 'Service suspended')
  assert.equal(r.score, -100)
  assert.equal(r.v, 0)
  assert.ok(r.dropped && !r.grip)
})

test('missed stops and accurate service score differently', () => {
  const miss = car()
  miss.s = miss.next.d + 6
  miss.v = ROPE
  miss.started = true
  step(miss, 0.1)
  assert.equal(miss.misses, 1)
  assert.equal(miss.score, 0)
  const good = car()
  good.s = good.next.d
  good.started = true
  good.bell()
  step(good, 0.1)
  assert.equal(good.score, 125)
  step(good, 2, { KeyW: 1, KeyA: 1 })
  assert.equal(good.v, 0)
})

for (const [index, route] of routes.entries())
  for (const direction of index < 3 ? [1, -1] : [1])
    test('serve every stop on ' + route.name + ' · ' + route.run + ' · ' + direction, (t) => {
      // Keep each route's traffic reproducible when debugging a failed trip.
      let seed = 173 + index * 2 + direction
      t.mock.method(Math, 'random', () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 2 ** 32
      })
      const outward = new Run(buildLine(route))
      const r = direction === 1 ? outward : outward.returnTrip()
      // Drive through the same fixed steps as the game, with key inputs only.
      for (let i = 0; i < 1500 / dt && !r.ended; i++) {
        const k = controls(),
          d = r.remaining
        if (!r.boarding) {
          const waymo = r.street.ahead(r)
          if (waymo && !waymo.called) r.bell()
          const lead = r.street.lead
          if ((lead && lead.distance < 14 && lead.car.speed < 4.4) || (waymo && waymo.distance < 20)) {
            r.update(dt, { ...k, KeyD: 1, KeyS: 1, Space: 1 })
            continue
          }
          // Extra uphill starts in traffic can heat the grip. Cool at rest.
          if (r.v === 0 && !r.grip && r.grade > 0.12 && r.equipment.heat > 0.28) {
            r.update(dt, { ...k, KeyD: 1, Space: 1 })
            continue
          }
          const signal = r.signal
          if (
            signal &&
            signal.distance < 21 &&
            signal.distance > 11 &&
            signal.crossing.light !== 'green'
          ) {
            r.update(dt, { ...k, KeyD: 1, KeyS: 1, Space: 1 })
            continue
          }
          if (!r.dropped && r.toMarker < 2) r.drop()
          if (r.pickupReady) r.crewAssist()
          if (d < 32 && !r.rang) r.bell()
          if (r.dropped && r.toPickup <= 5) {
            k.KeyD = 1
            k.Space = 1
          } else if (d < 8) {
            k.KeyS = 1
            k.Space = 1
          } else {
            if (!r.dropped) k.KeyW = 1
            if (r.grip > 0.4 || r.dropped) k.KeyA = 1
            if (r.dropped && r.v === 0 && r.track === 0) r.crewAssist()
            if (r.dropped && r.speed > 9.5) k.Space = 1
            if (d < 19 && r.grade < -0.03 && r.track < 0.4) {
              k.KeyD = 1
              k.KeyA = 0
            }
          }
        }
        r.update(dt, k)
      }
      assert.equal(
        r.ended,
        'Terminus reached',
        JSON.stringify([r.s, r.next?.cross, r.speed, r.crash, r.misses, r.grade]),
      )
      assert.equal(r.misses, 0)
      assert.deepEqual(r.equipment.faults, [])
      assert.equal(r.served, r.line.stops.length - 1)
      assert.ok(r.score > r.served * 90)
    })
test('drag values control each lever only as long as held', () => {
  const r = car()
  step(r, 1, { grip: 0.31 })
  assert.equal(r.grip, 0.31)
  assert.equal(r.track, 0)
  assert.ok(r.speed > 0 && !r.locked)
  step(r, 3, { grip: 1 })
  assert.ok(r.locked)
  assert.equal(r.track, 0)
  step(r, 0.8, { track: 0.44 })
  assert.equal(r.grip, 0)
  assert.equal(r.track, 0.44)
  step(r, 0.5)
  assert.equal(r.track, 0)
})
for (const mouse of [false, true])
  test(
    'control guide stays parked and advances only on request with ' + (mouse ? 'drags' : 'keys'),
    () => {
      const game = car(),
        guide = new LeverGuide()
      const start = game.s
      const tryLever = (input) => {
        for (let i = 0; i < 240; i++) guide.update(dt, game, { ...controls(), ...input })
      }
      const grip = mouse ? { grip: 0.4 } : { KeyW: 0.4 }
      const track = mouse ? { track: 0.65 } : { KeyD: 0.65 }
      tryLever({ ...grip, ...track, Space: 1 })
      assert.equal(guide.stage, 'sound')
      assert.equal(game.grip + game.track + game.foot, 0)
      guide.index++
      tryLever({ ...grip, ...track })
      assert.equal(guide.stage, 'grip')
      assert.equal(game.grip, 0.4)
      assert.equal(game.track, 0)
      tryLever({})
      assert.equal(game.grip, 0)
      guide.index++
      tryLever({ ...grip, ...track })
      assert.equal(guide.stage, 'track')
      assert.equal(game.track, 0.65)
      assert.equal(game.grip, 0)
      guide.index++
      tryLever({ Space: 1, KeyE: 1, ...grip, ...track })
      assert.equal(guide.stage, 'foot')
      assert.equal(game.foot, 1)
      assert.equal(game.grip, 0)
      assert.equal(game.track, 0)
      tryLever({})
      assert.equal(game.foot, 0)
      assert.ok(guide.last && !game.slot)
      assert.equal(game.s, start)
      assert.equal(game.v, 0)
      assert.equal(game.served, 0)
      assert.equal(game.street.clock, 0)
      assert.equal(game.schedule.elapsed, 0)
    },
  )

test('an early two-brake recovery can save a runaway above 17 mph', () => {
  const r = car()
  step(r, 0.05, { KeyA: 1 })
  for (let i = 0; i < 1200 && r.speed < 18; i++) r.update(dt, controls())
  assert.ok(r.speed >= 18)
  step(r, 5, { KeyD: 1, Space: 1 })
  assert.equal(r.v, 0)
  assert.equal(r.crash, null)
  assert.equal(r.ended, '')
})

test('a fast car can leave the rails on a tight turn', () => {
  const r = car(4)
  r.s = r.line.pickup - 10
  r.v = 8.2
  r.started = true
  r.parked = false
  r.track = 0
  r.index = r.line.stops.findIndex((stop) => stop.d === r.line.pickup)
  step(r, 3)
  assert.equal(r.crash.cause, 'curve')
  assert.equal(r.ended, 'Car derailed')
})

test('partial grip transmits increasing force and can slip on a steep descent', () => {
  const speeds = [0.1, 0.25, 0.5, 1].map((grip) => {
    const r = car(3)
    step(r, 1.6, { grip })
    return r.speed
  })
  assert.ok(speeds[0] > 0)
  for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] > speeds[i - 1])
  const r = car()
  step(r, 4, { grip: 0.25 })
  assert.ok(r.speed > 9.5)
  step(r, 3, { grip: 0.8 })
  assert.ok(r.locked)
})

function rollingCar() {
  const r = car(3)
  Object.assign(r, { parked: false, track: 0, started: true, v: ROPE })
  return r
}

test('a harder pull stops sooner, pitches the cab forward, rebounds and settles', () => {
  const pulls = [0.25, 0.5, 1].map((track) => {
    const r = rollingCar()
    let pitch = 0,
      rebound = 0
    const events = []
    r.emit = (name) => events.push(name)
    for (let i = 0; i < 1200; i++) {
      step(r, dt, { track })
      pitch = Math.max(pitch, r.ride.lean)
      if (!r.v) rebound = Math.min(rebound, r.ride.lean)
    }
    assert.equal(r.v, 0)
    assert.equal(r.ride.lean, 0)
    assert.equal(events.filter((name) => name === 'complaint').length, track === 1 ? 1 : 0)
    return { distance: r.s, pitch, rebound }
  })
  for (let i = 1; i < pulls.length; i++) {
    assert.ok(pulls[i].distance < pulls[i - 1].distance)
    assert.ok(pulls[i].pitch > pulls[i - 1].pitch)
  }
  assert.ok(pulls[2].rebound < -0.003)
})

test('passengers react to rough braking without charging for damage', () => {
  const r = rollingCar()
  r.s = r.next.d - 4
  const stop = r.next.d
  step(r, 2, { track: 1 })
  assert.equal(r.served, 1)
  assert.equal(r.ride.count, 1)
  assert.equal(r.score, Math.round(100 - 8 * Math.abs(stop - r.s)))
  step(r, 3, { track: 1 })
  assert.equal(r.ride.count, 1)
  assert.equal(r.damageLog.length, 0)
  assert.equal(r.ride.lean, 0)
  const resisting = rollingCar()
  resisting.grip = 1
  step(resisting, 1, { grip: 1, track: 1 })
  assert.equal(resisting.v, ROPE)
  assert.equal(resisting.ride.count, 0)
  const stopped = car(3)
  step(stopped, 1, { track: 1, Space: 1 })
  assert.equal(stopped.ride.count, 0)
})

test('the control guide can be read without moving the controls', () => {
  const guide = new LeverGuide()
  assert.equal(guide.count, 4)
  for (const [i, key] of ['KeyB', 'KeyW', 'KeyD', 'Space'].entries()) {
    guide.index = i
    assert.equal(guide.lesson.key, key)
    assert.ok(guide.lesson.text.length > 0)
    assert.equal(guide.last, i === 3)
  }
})

test('yanking to three quarters is rougher than building the same pressure gradually', () => {
  const sudden = rollingCar()
  const gradual = rollingCar()
  for (let i = 1; i <= 120; i++) {
    step(sudden, dt, { track: 0.75 })
    step(gradual, dt, { track: 0.75 * i * dt })
  }
  assert.equal(sudden.track, gradual.track)
  assert.equal(sudden.ride.count, 1)
  assert.equal(gradual.ride.count, 0)
  assert.ok(sudden.v < gradual.v)
})

test('a sustained rollback gathers speed, then derails near Bush', () => {
  const r = car(1)
  r.index = r.stops.findIndex((b) => b.cross === 'Pine')
  r.s = r.next.d - 24
  step(r, 4, { KeyA: 1 })
  assert.ok(r.speed < -10 && !r.ended)
  step(r, 10)
  assert.equal(r.ended, 'Car derailed')
  assert.ok(r.crash.backwards && r.crash.speed > 20)
  assert.equal(r.crash.street, 'Bush St')
  assert.equal(r.served + r.misses, 0)
})
test('return on the same streets reverses both Powell–Hyde turns and grade', () => {
  const r = car(1)
  r.score = 300
  const back = r.returnTrip()
  assert.equal(back.line, r.line)
  assert.equal(back.score, 300)
  assert.equal(back.s, r.line.end)
  assert.equal(back.next.cross, 'North Point')
  assert.equal(back.stops.at(-1).cross, 'Market')
  for (const [name, delta, street] of [
    ['Jackson', -1, 'Powell'],
    ['Hyde', 1, 'Jackson'],
  ]) {
    const d = r.line.blocks.find((b) => b.cross === name).d
    assert.ok(Math.abs(r.line.at(d + 18).a - r.line.at(d - 18).a - (delta * Math.PI) / 2) < 0.00001)
    back.s = r.s = d + 38
    assert.equal(back.grade, -r.grade)
    assert.deepEqual(back.bend, { left: delta > 0, street })
  }
})
test('two-way traffic crosses on red and waits for a car already in the junction', () => {
  const r = car(1),
    light = r.traffic[0]
  r.s = light.block.d
  light.clock = 15
  step(r, 18)
  assert.equal(light.light, 'red')
  assert.equal(r.crash, null)
  r.s -= 14
  step(r, 4.8)
  assert.ok(light.cars.some((c) => Math.abs(c.x) < 3.35))
  r.s = light.block.d
  step(r, 3)
  assert.equal(r.ended, 'Traffic collision')
  assert.equal(r.crash.street, 'Ellis St')
})
test('crew push frees the parking brake only during a drift and respects held brakes', () => {
  const r = car(1)
  r.pushOff(controls())
  assert.equal(r.v, 0)
  r.s = r.line.drop + 1
  r.index = r.stops.findIndex((b) => b.cross === 'Sacramento')
  r.traffic.find((c) => c.block.d === r.line.drop).clock = 0
  r.dropped = true
  r.pushOff({ ...controls(), Space: 1 })
  assert.equal(r.v, 0)
  r.pushOff(controls())
  assert.equal(r.parked, false)
  assert.equal(r.track, 0)
  assert.equal(r.v, 0)
  r.pushOff(controls())
  assert.equal(r.crewEffort, 1.65)
  step(r, 0.2)
  assert.ok(r.v > 0 && r.v < 0.7)
  step(r, 0.6)
  assert.ok(r.v > 1.5 && r.v < 1.7)
  assert.equal(r.crewEffort, 0)
})

test('driving straight through a red signal hits a crossing car at Ellis', () => {
  const r = car(1)
  step(r, 23, { KeyW: 1 })
  assert.equal(r.ended, 'Traffic collision')
  assert.equal(r.traffic[0].light, 'red')
  assert.equal(r.crash.street, 'Ellis St')
  assert.equal(r.crash.speed, 9.5)
  assert.equal(r.score, -100)
  assert.equal(r.damageLog[0].where, 'Ellis St')
})

test('a car above 37 mph stays on a straight grade until it reaches the bump', () => {
  const r = car()
  Object.assign(r, { s: 32, v: 18, started: true, parked: false, track: 0 })
  step(r, 2)
  assert.ok(r.speed > 37)
  assert.equal(r.crash, null)
  const bottom = r.next.d
  while (r.s < bottom - 19 && !r.crash) step(r, dt)
  assert.equal(r.crash, null)
  step(r, 0.5)
  assert.equal(r.crash?.cause, 'grade change')
  assert.ok(r.crash.jump.start > bottom - 19 && r.crash.jump.start < bottom - 8)
})

test('a runaway flies over Chestnut, lands once on the street and then skids to rest', () => {
  const events = []
  const r = new Run(buildLine(routes[0]), (name) => events.push(name))
  step(r, 0.2, { KeyA: 1 })
  for (let i = 0; i < 1200 && !r.crash; i++) step(r, dt)
  const jump = r.crash.jump
  const speed = r.v
  step(r, 0.6)
  assert.equal(jump.landed, null)
  assert.ok(jump.height > 1.5)
  assert.equal(r.v, speed)
  assert.ok(r.s > jump.start + 7)
  assert.ok(
    Math.abs(r.line.at(r.s).y + jump.height - (jump.y + jump.rise * 0.6 - 4.905 * 0.6 ** 2)) < 1e-6,
  )
  step(r, 0.9)
  assert.ok(jump.landed > 1 && jump.landed < 1.5)
  assert.equal(jump.height, 0)
  assert.ok(jump.distance > 14 && r.s > jump.start + jump.distance)
  assert.ok(r.v > 0 && r.v < speed)
  step(r, 3)
  assert.equal(r.ended, 'Car derailed')
  assert.deepEqual(
    events.filter((e) => ['launch', 'landing', 'gong', 'crash'].includes(e)),
    ['launch', 'landing'],
  )
})

test('backwards flight follows the direction of travel and faster approaches jump farther', () => {
  const distances = [10, 14].map((speed) => {
    const r = car(1)
    const pine = r.stops.findIndex((b) => b.cross === 'Pine')
    Object.assign(r, {
      index: pine,
      s: r.stops[pine - 1].d + 18,
      v: -speed,
      started: true,
      parked: false,
      track: 0,
    })
    step(r, 4)
    assert.equal(r.crash.cause, 'grade change')
    const jump = r.crash.jump
    assert.ok(r.s < jump.start - jump.distance)
    return jump.distance
  })
  assert.ok(distances[1] > distances[0])
})

test('the short route returns via Union Square and both ends have working turntables', () => {
  const short = car(0)
  short.s = short.line.end - 2
  short.ended = 'Terminus reached'
  short.score = 460
  assert.ok(short.atTurntable)
  assert.equal(short.terminal, 'Hyde & Beach')
  const back = short.returnTrip()
  assert.equal(back.terminal, 'Powell & Market')
  assert.equal(back.next.cross, 'North Point')
  assert.equal(back.line.route, routes[1])
  assert.equal(back.traffic.length, car(1).traffic.length)
  assert.deepEqual(
    back.stops.slice(-3).map((b) => b.cross),
    ['Geary', 'O’Farrell', 'Market'],
  )
  assert.match(back.schedule.rows.at(-3).name, /Union Square/)
  assert.equal(back.schedule.previous, short.schedule)
  assert.equal(back.score, 460)
  back.s = 3
  back.index = back.stops.length - 1
  back.started = true
  step(back, 4)
  assert.ok(back.atTurntable)
  const table = new Turntable(undefined, back)
  assert.equal(table.entry, 14)
  assert.equal(table.branch, -1)
  for (let i = 0; i < 70 && table.phase !== 'done'; i++) {
    if (table.phase === 'spin') {
      const stroke = new RimStroke()
      for (let a = 0; a < 1.6; a += 0.25) table.sweep(stroke, { x: 5 * Math.cos(a), z: 5 * Math.sin(a) })
    } else table.shove(1)
    table.update(0.5)
  }
  assert.equal(table.phase, 'done')
  assert.equal(table.branch, 1)
  const outbound = back.returnTrip(table.branch)
  assert.equal(outbound.direction, 1)
  assert.equal(outbound.terminal, 'Hyde & Beach')
  assert.equal(outbound.next.cross, 'O’Farrell')
  assert.equal(outbound.s, 0)
  assert.equal(outbound.schedule.previous, back.schedule)
  assert.equal(outbound.score, back.score)
})
