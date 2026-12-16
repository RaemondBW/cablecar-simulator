import test from 'node:test'
import assert from 'node:assert/strict'
import { Sound } from '../src/sound.js'
import { Run, controls } from '../src/simulation.js'
import { buildLine, routes } from '../src/lines.js'

test('the sound check waits for playback even when the bell is queued at time zero', () => {
  const sound = Object.create(Sound.prototype)
  sound.ctx = { state: 'suspended', currentTime: 0 }
  const strike = { when: 0, force: 0.84 }
  sound.strikes = [strike]
  assert.equal(sound.takeStrike(), false)
  sound.ctx.state = 'running'
  assert.equal(sound.takeStrike(), strike)
  assert.equal(sound.takeStrike(), false)
})

test('requests and clearance are silent, manual single and double strikes still sound', () => {
  const audio = []
  const events = []
  const sound = Object.create(Sound.prototype)
  sound.play = (name) => audio.push(name)
  sound.ring = (count) => audio.push(count)
  const run = new Run(buildLine(routes[0]), (name, value) => {
    events.push(name)
    sound.event(name, value)
  })
  run.started = true
  run.s = run.next.d
  for (let tick = 0; tick < 430; tick++) run.update(1 / 120, controls())
  assert.deepEqual(events, ['request', 'stop', 'clear'])
  assert.deepEqual(audio, [])
  run.bell()
  run.bell(2)
  assert.deepEqual(audio, [1, 2])
})
