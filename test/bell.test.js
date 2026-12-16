import test from 'node:test'
import assert from 'node:assert/strict'
import { Sound } from '../src/sound.js'
import { Run, controls } from '../src/simulation.js'
import { buildLine, routes } from '../src/lines.js'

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
