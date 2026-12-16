// A fixed game timetable in seconds from departure. Each run gets its
// own clock. Waiting in traffic and boarding use time, menus do not.
export const dwell = 3.5
export const tolerance = 10
export const punctualityBonus = 25
export function clock(seconds) {
  const whole = Math.max(0, Math.floor(seconds + 1e-6))
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
}
export function paceLabel(delta) {
  const seconds = Math.round(delta)
  return Math.abs(seconds) <= tolerance
    ? 'On time'
    : Math.abs(seconds) + 's ' + (seconds < 0 ? 'early' : 'late')
}

export class Schedule {
  elapsed = 0
  running = false
  completed = 0
  constructor(run, cableSpeed, previous) {
    this.previous = previous
    let from = run.s,
      target = 0
    this.rows = run.stops.slice(run.index).map((stop, i) => {
      const distance = Math.abs(stop.d - from)
      const crossings = run.traffic.filter(
        ({ block }) => (block.d - from) * run.direction > 0 && (stop.d - block.d) * run.direction >= 0,
      ).length
      const drift = run.direction === 1 && from >= run.line.drop - 5 && from < run.line.pickup
      // Allow time to secure a new cable, including the extra stop
      // at the southbound California dip between passenger stops.
      const pickups = run.zones.filter(
        (z) =>
          z.pickup != null &&
          (z.pickup - from) * run.direction >= 0 &&
          (stop.d - z.pickup) * run.direction > 0,
      )
      const recovery = pickups.reduce((t, z) => t + (z.pickup === from ? 3 : 8), 0)
      // Allow for the walking-speed bend into or out of Victorian Park.
      const approach = run.line.blocks.some((b) => b.parkEntrance && (b.d - from) * (b.d - stop.d) < 0)
        ? 38 / cableSpeed
        : 0
      const start = target + (i ? dwell : 0)
      // Budget for a typical mix of cut-ins without revealing which
      // intersections will actually be blocked on this trip.
      const traffic = run.line.route.practice ? 0 : distance * 0.045
      target =
        start +
        distance / cableSpeed +
        4 +
        crossings * 7 +
        (drift ? 4 : 0) +
        recovery +
        traffic +
        approach
      const row = {
        name: stop.landmark ? stop.name + ' · ' + stop.landmark : stop.name,
        distance,
        due: Math.round(target),
        start,
        status: 'Upcoming',
      }
      from = stop.d
      return row
    })
  }
  get next() {
    return this.rows[this.completed]
  }
  get history() {
    return [...(this.previous?.history ?? []), ...this.rows.slice(0, this.completed)]
  }
  tick(dt, moving) {
    if (moving) this.running = true
    if (this.running && this.next) this.elapsed += dt
  }
  // Compare against the scheduled position along this block. This is a
  // pace cue, not an extrapolation from instantaneous speed at a red light.
  getPace(remaining, boarding) {
    const row = this.next
    if (!row) return ''
    const fraction = Math.max(0, remaining) / Math.max(row.distance, 1)
    const projected = this.elapsed + boarding + fraction * (row.due - row.start)
    return paceLabel(projected - row.due)
  }
  record(served) {
    const row = this.next
    if (!row) return 0
    this.completed++
    row.actual = Math.round(this.elapsed)
    row.status = served ? paceLabel(row.actual - row.due) : 'Missed'
    return row.status === 'On time' ? punctualityBonus : 0
  }
}
