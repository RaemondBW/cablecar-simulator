import { clamp } from './lines.js'
import { deckDistance } from './track.js'

export const MPH = 2.236936292
export const ROPE = 9.5 / MPH

// Count each started percent once, even for very small initial scrapes.
// Ignore floating-point noise at whole percentages such as 0.28 * 100.
export const damagePercent = (damage) => Math.ceil(damage * 100 - 1e-10)

// Coordinates are in the outbound distance system. Markers and pickup
// windows are fitted to the simulator's level intersections, not surveyed.
// SFMTA Rules 10.24–25, 10.37 and the museum's Powell crossing description.
export function cablePlan(line, direction) {
  const zones = []
  const outbound = direction === 1
  const { route, blocks } = line
  let rope =
    route.street === 'California'
      ? 'California'
      : route.short
        ? 'Hyde'
        : outbound
          ? 'Powell'
          : route.name === 'Powell–Mason'
            ? 'Mason'
            : 'Hyde'
  const initial = rope
  const at = (name) => blocks.find((b) => b.cross === name)?.d
  function zone(name, d, pickup, next, location = name, lead = 6) {
    zones.push({ name, mark: d - direction * lead, pickup, location, from: rope, to: next })
    rope = next
  }
  if (route.street === 'Powell') {
    const hyde = route.name === 'Powell–Hyde'
    if (outbound) {
      zone('California', line.drop, line.pickup, 'Mason', 'Jackson')
      if (hyde && !route.practice) zone('Mason', at('Mason'), at('Mason'), 'Hyde')
    } else {
      // The game retraces Jackson instead of using inbound Washington.
      zone('Jackson', line.pickup, line.pickup, 'Powell')
      zone('California', line.drop, line.drop - 10, 'Powell', 'California dip')
    }
  }
  if (route.street === 'California' && outbound) {
    zone('Mason', at('Mason'), at('Mason'), 'California')
    zone('Hyde', at('Hyde'), at('Hyde'), 'California', 'Hyde', 15)
  }
  if (!route.practice) {
    const last = outbound ? blocks.at(-1) : blocks[0]
    const coast = ['Market', 'Taylor'].includes(last.cross) ? 30.48 - deckDistance : 9
    zone(last.cross, last.d, null, null, last.cross, coast)
  }
  return { initial, zones }
}

// This is a game wear model. Friction work is in joules, but the thermal
// scale, wear rates and inspection limits are estimates, not fleet data.
export class Equipment {
  trackWear = 0
  wheelWear = 0
  heat = 0
  wear = 0
  damage = { Powell: 0, Mason: 0, Hyde: 0, California: 0 }
  slipPower = 0
  faults = []
  warning = ''
  abuse = 0
  adjustment = 1

  get capacity() {
    const setting = [0.55, 1, 0.77][this.adjustment]
    return 28500 * setting * (1 - 0.46 * this.wear) * (1 - 0.42 * clamp((this.heat - 0.58) / 0.42))
  }

  get travel() {
    return this.adjustment === 2 ? 0.74 : 1
  }

  brakeWork(distance, track, foot) {
    // Sliding distance times shoe force. A parked brake does no work.
    this.trackWear = clamp(this.trackWear + (21800 * track * distance) / 180e6)
    this.wheelWear = clamp(this.wheelWear + (10600 * foot * distance) / 320e6)
    if (this.trackWear >= 1 || this.wheelWear >= 1) return 'Brake linings worn out'
  }

  cool(dt) {
    this.heat *= Math.exp(-dt / 38)
    this.slipPower = 0
    this.warning = ''
  }

  slide(dt, rope, pressure, v0, v1, force, brakes, tightening) {
    this.cool(dt)
    // No friction work when fully synchronized or running free. Use
    // signed velocity so a rollback increases the sliding distance.
    const slip = (Math.abs(ROPE - v0) + Math.abs(ROPE - v1)) * 0.5
    this.slipPower = slip * force
    const work = this.slipPower * dt
    this.heat = clamp(this.heat + work / 680000)
    const skinning = v0 > ROPE + 0.075 && pressure > 0.02
    const dragging = brakes && pressure > 0.075 && slip > 0.45
    const stalled = !tightening && pressure > 0.1 && Math.abs(v0) < 0.09 && Math.abs(v1) < 0.09
    const backing = v0 < -0.25 && pressure > 0.15
    const harmful = skinning || dragging || stalled || backing
    this.abuse = harmful ? this.abuse + dt : Math.max(0, this.abuse - 2 * dt)
    this.wear = clamp(this.wear + work / 72000000 + (work * this.heat ** 3) / 1450000)
    if (skinning || (harmful && this.abuse > 0.65)) {
      // Reverse sliding and prolonged loaded slip score the rope. A
      // normal launch briefly overlaps the parking brake and grip.
      this.damage[rope] = clamp(this.damage[rope] + work / (skinning ? 125000 : 610000))
    }
    if (skinning) this.warning = 'Skinning cable'
    else if (harmful && this.abuse > 0.65)
      this.warning = backing
        ? 'Grip slipping backward'
        : stalled
          ? 'Grip slipping at rest'
          : 'Braking against grip'
    else if (this.heat > 0.63) this.warning = 'Hot grip dies'
    else if (!tightening && pressure > 0 && v0 < ROPE - 0.2 && v1 <= v0 && !brakes)
      this.warning = 'Grip slipping'
    else if (brakes && pressure > 0.3 && Math.abs(v0 - ROPE) < 0.01)
      this.warning = 'Brakes fighting grip'
    if (this.damage[rope] >= 1) return skinning ? 'Skinning cable' : 'Rope damaged by slip'
    if (this.wear >= 1 || this.heat >= 1)
      return this.wear >= 1 ? 'Grip dies worn out' : 'Grip overheated'
  }

  forced(rope, pressure, speed, location) {
    // A free-running cable can still hit the bumper. Carrying a clamped
    // grip into it is much harder on both the dies and the rope.
    const impact = clamp(((0.28 + 1.2 * pressure) * Math.abs(speed)) / ROPE)
    this.damage[rope] = clamp(this.damage[rope] + impact)
    this.wear = clamp(this.wear + 0.55 * impact)
    this.faults.push('Forced release at ' + location)
    if (this.damage[rope] >= 1 || this.wear >= 1) return 'Forced cable release'
  }
}
