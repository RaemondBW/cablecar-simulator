import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, controls, ROPE } from '../src/simulation.js'
import { routes, buildLine } from '../src/lines.js'
import { clock, tolerance, punctualityBonus } from '../src/schedule.js'

const newRun = (route = 0) => new Run(buildLine(routes[route]))
const dt = 1 / 120

test('the clock starts with motion, counts waiting and boarding, and preserves targets', () => {
  const r = newRun()
  const plan = r.schedule
  const targets = plan.rows.map((row) => row.due)
  assert.equal(targets.length, 4)
  assert.ok(targets.every((due, i) => due > (targets[i - 1] ?? 0)))
  for (let i = 0; i < 120; i++) r.update(dt, controls())
  assert.equal(plan.elapsed, 0)
  for (let i = 0; i < 120; i++) r.update(dt, { ...controls(), KeyW: 1 })
  assert.ok(plan.elapsed > 0)
  r.v = 0
  r.parked = true
  r.grip = 0
  r.track = 1
  r.s = r.next.d
  plan.elapsed = plan.next.due
  r.update(dt, controls())
  assert.equal(r.score, 100 + punctualityBonus)
  assert.equal(plan.history[0].status, 'On time')
  const arrival = plan.elapsed
  for (let i = 0; i < 600; i++) r.update(dt, controls())
  assert.equal(clock(plan.elapsed - arrival), '0:05')
  assert.deepEqual(
    plan.rows.map((row) => row.due),
    targets,
  )
})

test('early, late and missed arrivals never earn the punctuality bonus', () => {
  for (const [offset, served, result] of [
    [-11, true, '11s early'],
    [11, true, '11s late'],
    [0, false, 'Missed'],
    [tolerance, true, 'On time'],
    [-tolerance, true, 'On time'],
  ]) {
    const r = newRun()
    r.s = r.next.d
    r.schedule.elapsed = r.schedule.next.due + offset
    r.advance(served)
    assert.equal(r.schedule.history[0].status, result)
    assert.equal(r.score, served ? 100 + (result === 'On time' ? punctualityBonus : 0) : 0)
  }
})

test('the pace cue follows progress and a return trip has a fresh clock with shared results', () => {
  const r = newRun(1)
  const plan = r.schedule
  const due = plan.next.due
  plan.tick(due / 2, true)
  assert.equal(plan.getPace(r.remaining / 2, 0), 'On time')
  assert.match(plan.getPace(0, 0), /early/)
  assert.match(plan.getPace(r.remaining, 0), /late/)
  r.advance(false)
  const inbound = r.returnTrip()
  assert.equal(inbound.schedule.history[0].status, 'Missed')
  assert.equal(inbound.schedule.elapsed, 0)
  assert.equal(inbound.schedule.next.name, 'North Point St')
  assert.equal(inbound.schedule.rows.at(-1).name, 'Market St')
})

test('the foot brake makes a gentler level stop and adds force to the track brake', () => {
  const stop = (keys) => {
    const r = newRun(3)
    Object.assign(r, { started: true, parked: false, track: 0, v: ROPE })
    for (let i = 0; i < 600 && r.v !== 0; i++) r.update(dt, { ...controls(), ...keys })
    assert.equal(r.v, 0)
    return r.s
  }
  const foot = stop({ Space: 1 })
  const track = stop({ track: 1 })
  const both = stop({ track: 1, Space: 1 })
  assert.ok(foot > track && track > both)
})
