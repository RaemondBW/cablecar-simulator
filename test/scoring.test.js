import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, controls, ROPE } from '../src/simulation.js'
import { buildLine, routes } from '../src/lines.js'
import { StopScore, perfectStop } from '../src/scoring.js'
import { scoreDisplay, pointsLost, scoreBreakdown } from '../src/scoreboard.js'

const car = () => new Run(buildLine(routes[0]))

test('a smooth, accurate, punctual stop with multiple rings earns the bell bonus once', () => {
  const r = new Run(buildLine(routes[3]))
  Object.assign(r, { parked: false, track: 0, started: true, v: ROPE, s: r.next.d - 6.86 })
  r.schedule.elapsed = r.schedule.next.due - 3
  r.bell(2)
  r.bell()
  assert.equal(r.score, 0)
  assert.equal(scoreDisplay(r).value, 'Up to 175 pts')
  const pedal = { ...controls(), Space: 1 }
  for (let i = 0; i < 600 && !r.boarding; i++) r.update(1 / 120, pedal)
  assert.equal(r.score, perfectStop)
  assert.equal(r.schedule.history[0].score.smoothBonus, 25)
  assert.equal(r.track, 0)
  assert.equal(r.foot, 1)
  assert.equal(scoreDisplay(r).label, 'Perfect stop')
  assert.equal(pointsLost(r), 0)
  for (let i = 0; i < 425; i++) {
    r.update(1 / 120, controls())
    assert.ok(r.ride.lean >= 0, 'the cab should settle without a rebound')
  }
  assert.equal(r.track, 1)
  assert.equal(r.foot, 0)
  assert.equal(scoreDisplay(r).value, 'Up to 175 pts')
})

test('freewheeling above the limit costs nothing until the grip damages the cable', () => {
  const r = car()
  Object.assign(r, { parked: false, track: 0, started: true, v: ROPE + 1.2 })
  for (let i = 0; i < 120; i++) r.update(1 / 120, controls())
  assert.ok(r.speed > r.limit)
  assert.equal(r.score, 0)
  assert.equal(pointsLost(r), 0)
  const keys = { ...controls(), grip: 1 }
  r.update(1 / 120, keys)
  assert.equal(r.score, -1)
  for (let i = 0; i < 50; i++) r.update(1 / 120, keys)
  const cost = Math.ceil(100 * r.equipment.damage.Hyde)
  assert.ok(cost > 1)
  assert.equal(r.score, -cost)
  assert.equal(pointsLost(r), cost)
  assert.equal(r.damageLog.length, 1)
  assert.deepEqual(scoreDisplay(r), { loss: cost, label: 'Cable damage', value: '' })
  assert.match(scoreBreakdown(r), /Cable damage · Chestnut St/)
  r.s = r.next.d - 1.25
  r.schedule.elapsed = r.schedule.next.due
  r.advance(true)
  assert.equal(r.schedule.history[0].score.accuracy, 90)
  assert.equal(r.score, 115 - cost)
  const back = r.returnTrip()
  assert.equal(pointsLost(back), cost)
  assert.equal(back.score, 115 - cost)
  assert.match(scoreBreakdown(back), /Cable damage · Chestnut St/)
  assert.equal(scoreDisplay(back).loss, undefined)
})

test('a collision immediately debits the run once even before the first stop', () => {
  const r = car()
  r.v = ROPE
  r.s = r.next.d
  r.impact('traffic')
  assert.equal(r.ended, '')
  assert.equal(r.score, -100)
  assert.equal(scoreDisplay(r).label, 'Collision')
  for (let i = 0; i < 360; i++) r.update(1 / 120, controls())
  assert.equal(r.ended, 'Traffic collision')
  assert.equal(r.score, -100)
  assert.equal(pointsLost(r), 100)
  assert.match(scoreBreakdown(r), /Collision · Chestnut St/)
  assert.equal(car().score, 0)
})

test('a missed stop earns nothing and cannot erase or repeat damage charges', () => {
  const r = car()
  r.score = 10
  r.chargeDamage('Cable damage', 30)
  assert.equal(r.score, -20)
  r.bell()
  r.advance(false)
  assert.equal(r.score, -20)
  assert.equal(pointsLost(r), 30)
  assert.equal(scoreDisplay(r).label, 'Cable damage')
  r.time += 3.1
  assert.equal(scoreDisplay(r).label, 'This stop')
  r.advance(false)
  assert.equal(scoreDisplay(r).label, 'Missed stop')
  assert.equal(r.score, -20)
})

test('grip and brake failures are charged when the failure occurs', () => {
  for (const brake of [true, false]) {
    const r = car()
    Object.assign(r, { v: ROPE, parked: false, track: 0, started: true })
    if (brake) r.equipment.trackWear = 1
    else r.equipment.wear = 1
    r.update(1 / 120, controls())
    assert.ok(r.fault)
    assert.equal(r.score, -100)
    assert.equal(scoreDisplay(r).label, brake ? 'Brake failure' : 'Grip failure')
  }
})

test('no smooth bonus for standing still, missing the stop or a passenger complaint', () => {
  const r = car()
  r.s = r.next.d
  r.advance(true)
  assert.equal(r.schedule.history[0].score.smoothBonus, 0)
  const score = new StopScore()
  assert.equal(score.finish(false, 0, 0, true).smoothBonus, 0)
  score.rough = true
  assert.equal(score.finish(true, 0, 0, true).smoothBonus, 0)
})
