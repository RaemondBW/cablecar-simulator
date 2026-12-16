import { middle } from './track.js'
// Times in seconds, offsets in metres. Both the renderer and the impact
// test use these poses. Each cross street has its own offset in the cycle.
const cycle = 34
const release = 21
const clearance = 19
const signals = new Set([
  'Ellis',
  'Geary',
  'Sutter',
  'Bush',
  'California',
  'Broadway',
  'Union',
  'Bay',
  'North Point',
  'Battery',
  'Montgomery',
  'Grant Ave',
  'Polk',
])

// Destination displays are representative. Headways follow the game signal cycle.
const routes = {
  'Powell/Geary': '38R  GEARY RAPID',
  'Hyde/Union': '45  UNION',
  'Mason/Union': '45  UNION',
  'Hyde/North Point': '30  STOCKTON',
  'California/Polk': '19  POLK',
}
const busRamp = (t) => (t < 3.2 ? t * t : 6.4 * (t - 1.6))

// Accelerate at 4 m/s² for two seconds, then cruise.
const ramp = (t) => (t < 2 ? 2 * t * t : 8 * (t - 1))
export class Crossing {
  constructor(block, offset) {
    this.block = block
    this.clock = offset % cycle
    this.cars = Array.from({ length: 6 }, (_, i) => ({ side: i % 2 ? -1 : 1, rank: i >> 1 }))
    this.route = routes[block.street + '/' + block.cross]
    if (this.route) this.cars[1].bus = this.route
    this.update(0, Infinity)
  }
  get light() {
    return this.clock < 16 ? 'green' : this.clock < clearance ? 'amber' : 'red'
  }
  update(dt, s, rail = 0) {
    const gap = s - this.block.d
    // A tram already in the junction gets clearance, even while boarding.
    this.clock = (this.clock + dt) % cycle
    if (Math.abs(gap) < 8 && this.clock >= clearance && this.clock < release) this.clock = clearance
    for (const car of this.cars) {
      const { side, rank } = car
      const t = this.clock - release - rank * 1.9 - (side < 0 ? 0.6 : 0)
      // Queue behind the full rear overhang. Cars behind the bus follow
      // its slower acceleration so they stay separated through the junction.
      const convoy = this.route && side < 0
      const start = -13 - 6 * rank - (convoy ? (rank ? 7.8 : 3.9) : 0)
      const advance = convoy ? busRamp : ramp
      // Approach the line, wait in a queue, then accelerate across.
      const lead = Math.max(0, 11 + rank * 2 - this.clock)
      const move = advance(Math.max(0, t))
      car.braking = t <= 0 && lead < 2
      car.x = middle + side * (start + move - advance(lead))
      car.along = -side * 1.85
    }
    this.busCrossing = !!this.route && Math.abs(this.cars[1].x - middle) < 14
    this.hit =
      Math.abs(gap) < 7 &&
      this.cars.find(
        (c) =>
          Math.abs(c.x - rail) < (c.bus ? 7.3 : 3.35) && Math.abs(gap - c.along) < (c.bus ? 5.35 : 4.9),
      )
    return !!this.hit
  }
}
export function crossings(line) {
  return line.blocks
    .filter((b) => b.d > 0 && b.d < line.end && !b.turn && signals.has(b.cross))
    .map((b, i) => new Crossing(b, (i * 13 + 9) % cycle))
}
