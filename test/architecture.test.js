import test from 'node:test'
import assert from 'node:assert/strict'
import { routes, buildLine } from '../src/lines.js'
import { stopLayout } from '../src/stops.js'
import { frontage } from '../src/architecture.js'

function lots(line, b, dir) {
  const next = line.blocks[line.blocks.indexOf(b) + 1]
  const span = (next?.d ?? line.end + 76) - b.d - (b.turn ? 24 : 10) - (next?.turn ? 24 : 10)
  return { plan: frontage(b, dir, span), span }
}
const full = buildLine(routes[1])
test('Powell–Hyde landmarks occupy their own block and side, including after turns', () => {
  for (const [cross, side, landmark, position] of [
    ['Geary', -1, 'francis', 0],
    ['Geary', 1, 'square', 0],
    ['Mason', -1, 'barn', 0],
    ['Francisco', -1, 'park', 0],
    ['North Point', -1, 'cafe', -1],
  ]) {
    const b = full.blocks.find((b) => b.cross === cross)
    assert.equal(lots(full, b, side).plan.at(position).kind, landmark)
    assert.ok(!lots(full, b, -side).plan.some((l) => l.kind === landmark))
  }
  const mason = buildLine(routes[2])
  assert.ok(
    !mason.blocks.some((b) =>
      lots(mason, b, -1).plan.some((l) => ['park', 'cafe', 'barn'].includes(l.kind)),
    ),
  )
})
test('tutorial and full Hyde runs share the same lots and architectural details', () => {
  const tutorial = buildLine(routes[0])
  for (const b of tutorial.blocks)
    for (const dir of [-1, 1]) {
      const corresponding = full.blocks.find((k) => k.cross === b.cross)
      assert.deepEqual(lots(tutorial, b, dir), lots(full, corresponding, dir))
    }
})
test('both sidewalks stay filled between intersections across every route', () => {
  for (const line of routes.map(buildLine))
    for (const b of line.blocks)
      for (const dir of [-1, 1]) {
        const { span, plan } = lots(line, b, dir)
        let edge = 0
        for (const l of plan) {
          assert.ok(l.width > 0)
          assert.ok(Math.abs(l.center - l.width / 2 - edge) < 1e-6)
          edge += l.width
        }
        assert.ok(Math.abs(edge - span) < 1e-6)
      }
})

test('Nob Hill landmarks face California Street in east-to-west order', () => {
  const line = buildLine(routes[3])
  for (const [cross, buildings] of [
    ['Powell', ['fairmont']],
    ['Mason', ['club', 'huntington']],
    ['Taylor', ['cathedral']],
  ]) {
    const b = line.blocks.find((b) => b.cross === cross)
    assert.deepEqual(
      lots(line, b, 1).plan.map((l) => l.kind),
      buildings,
    )
    assert.ok(lots(line, b, -1).plan.every((l) => !buildings.includes(l.kind)))
  }
})

test('Hyde stops have distinct corners that stay consistent across route lengths', () => {
  const short = buildLine(routes[0])
  const layouts = short.stops.slice(0, -1).map((stop) => {
    const match = full.stops.find((b) => b.cross === stop.cross && b.street === stop.street)
    for (const side of [-1, 1]) assert.deepEqual(stopLayout(stop, side), stopLayout(match, side))
    return stopLayout(stop, 1)
  })
  assert.equal(layouts[0].destination, 'LOMBARD STREET')
  assert.equal(layouts[1].feature, 'flowers')
  assert.equal(layouts[2].feature, 'bench')
  assert.equal(layouts[3].destination, 'AQUATIC PARK')
  assert.ok(layouts[2].groups > layouts[1].groups)
})
