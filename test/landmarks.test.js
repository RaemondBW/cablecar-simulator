import test from 'node:test'
import assert from 'node:assert/strict'
import { crookedStreet } from '../src/landmarks.js'
import { buildLine, routes } from '../src/lines.js'
import { streetPose } from '../src/streetTraffic.js'
import { Run } from '../src/simulation.js'
import { middle } from '../src/track.js'

test('Lombard descends through eight alternating bends while the cable car stays on Hyde', () => {
  const points = Array.from({ length: 497 }, (_, i) => crookedStreet(i * 0.25))
  const turns = []
  for (let i = 1; i < points.length - 1; i++) {
    const { x, y } = points[i]
    assert.ok(y < points[i - 1].y)
    if ((x - points[i - 1].x) * (points[i + 1].x - x) < 0) turns.push(Math.sign(x))
  }
  assert.deepEqual(turns, [-1, 1, -1, 1, -1, 1, -1, 1])
  assert.ok(Math.abs(points.at(-1).x) < 0.01)
  for (const route of routes.slice(0, 2)) {
    const line = buildLine(route)
    const b = line.blocks.find((b) => b.cross === 'Lombard')
    assert.equal(b.street, 'Hyde')
    assert.equal(b.turn, 0)
  }
})
test('Hyde curves into Victorian Park before the terminal while cars turn onto Beach', () => {
  for (const route of routes.slice(0, 2)) {
    const line = buildLine(route)
    const entrance = line.blocks.find((b) => b.parkEntrance)
    assert.equal(entrance.d, line.roadEnd)
    assert.ok(!line.stops.includes(entrance))
    assert.equal(line.stops.at(-1).cross, 'Beach')
    const start = line.at(entrance.d - 16, middle)
    const finish = line.at(line.end, middle)
    assert.ok(finish.x < start.x - 30 && finish.z < start.z - 40)
    assert.equal(finish.g, 0)
    for (const dir of [-1, 1]) {
      const p = streetPose(line, { s: line.end, dir, steer: 0, offset: 4.18 })
      assert.ok(Math.abs(p.z - start.z + 12) < 0.01)
      assert.ok(Math.abs(p.x - finish.x) > 12)
    }
    const run = new Run(line)
    run.s = line.roadEnd
    assert.equal(run.bend.street, 'Victorian Park')
    assert.equal(run.limit, 4.75)
    const back = run.returnTrip()
    assert.equal(back.next.cross, 'North Point')
    assert.equal(back.bend.street, 'Hyde')
  }
})
