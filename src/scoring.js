import { smoothBonus } from './ride.js'
import { punctualityBonus } from './schedule.js'

export const basePoints = 100
export const bellBonus = 25
export const perfectStop = basePoints + bellBonus + punctualityBonus + smoothBonus
export const incidentCost = 100

// Stop awards are independent of damage already charged to the run.
export class StopScore {
  rang = false
  rough = false

  get bell() {
    return this.rang ? bellBonus : 0
  }

  finish(served, distance, timeBonus, smooth = false) {
    if (!served) return { served, points: 0, accuracy: 0, bell: 0, timeBonus: 0, smoothBonus: 0 }
    const accuracy = Math.max(0, Math.round(basePoints - 8 * Math.abs(distance)))
    const comfort = smooth && !this.rough ? smoothBonus : 0
    return {
      served,
      accuracy,
      bell: this.bell,
      smoothBonus: comfort,
      timeBonus,
      points: accuracy + this.bell + comfort + timeBonus,
    }
  }
}
