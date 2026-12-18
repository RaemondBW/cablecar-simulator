import { clamp } from './lines.js'

export const complaints = [
  'Whoa! Easy on the brakes!',
  'Hey! Give us a little warning!',
  'Oh no! My coffee!',
  'A little smoother, please!',
]
export const smoothBonus = 25

// A light pedal application on level track is about 1.3 m/s². Let the
// driver ease out of stronger braking before the wheels stop.
const gentle = 1.45

// Model a standing rider as a damped spring. Use measured velocity change
// so braking against a pulling cable, on a hill or at rest feels different.
export class Ride {
  deceleration = 0
  lean = 0
  leanRate = 0
  rebound = 0
  cooldown = 0
  count = 0
  gentleTime = 0
  smooth = false

  step(dt, before, after, braking) {
    const previous = this.deceleration
    const decel = (before - after) / dt
    this.deceleration += (decel - previous) * (1 - Math.exp(-dt / 0.085))
    const jerk = (this.deceleration - previous) / dt
    const load = clamp(this.deceleration, -3, 5)
    // Judge the actual deceleration, including gravity, rather than how
    // far a brake was pulled. A stationary car cannot earn a smooth stop.
    if (before > 0 && braking && decel > 0 && decel <= gentle && load <= gentle) {
      this.gentleTime += dt
    } else this.gentleTime = 0
    this.smooth = before > 0 && after === 0 && this.gentleTime >= 0.45

    // A driver can brace against a steady load. Only a firm stop produces
    // a rebound. At light loads the spring settles without overshooting.
    const severity = clamp((Math.abs(load) - gentle) / 1.25)
    const target = load * (load > 0 ? 0.002 + 0.0046 * load * severity : 0.004)
    if (before > 0 && after === 0) {
      this.rebound = severity
      this.leanRate -= Math.max(0, load) * 0.14 * severity
    }
    if (after !== 0) this.rebound = 0
    const damping = 30 - 20 * Math.max(severity, this.rebound)
    this.leanRate += (210 * (target - this.lean) - damping * this.leanRate) * dt
    this.lean += this.leanRate * dt
    if (Math.abs(this.lean) + Math.abs(this.leanRate) + Math.abs(load) < 0.0001) {
      this.lean = this.leanRate = this.deceleration = 0
    }

    this.cooldown = Math.max(0, this.cooldown - dt)
    if (!braking || Math.abs(before) < 0.45 || this.cooldown > 0) return false
    // Both sustained high deceleration and a sudden brake application count.
    const sign = Math.sign(before)
    if (sign * load < 2.35 && !(sign * load > 1.55 && sign * jerk > 5)) return false
    this.cooldown = 5
    this.count++
    return true
  }
}
