import { clamp } from './lines.js'

export const complaints = [
  'Whoa! Easy on the brakes!',
  'Hey! Give us a little warning!',
  'Oh no! My coffee!',
  'A little smoother, please!',
]
export const comfortCost = 15

// Model a standing rider as a damped spring. Use measured velocity change
// so braking against a pulling cable, on a hill or at rest feels different.
export class Ride {
  deceleration = 0
  lean = 0
  leanRate = 0
  cooldown = 0
  count = 0

  step(dt, before, after, braking) {
    const previous = this.deceleration
    const decel = (before - after) / dt
    this.deceleration += (decel - previous) * (1 - Math.exp(-dt / 0.085))
    const jerk = (this.deceleration - previous) / dt
    const load = clamp(this.deceleration, -3, 5)
    const target = load * (load > 0 ? 0.005 + 0.0038 * load : 0.004)
    // When the wheels stop, the driver rocks back and settles.
    if (before > 0 && after === 0) this.leanRate -= Math.max(0, load) * 0.14
    this.leanRate += (210 * (target - this.lean) - 10 * this.leanRate) * dt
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
