import { deckDistance } from './track.js'
import { clamp } from './lines.js'

// Each push adds a finite impulse. The car coasts between strokes.
// Coordinates are local to the rotating deck. Once rotated, negative z
// points back along the single lead to the switch.
export class Turntable {
  phase = 'load'
  position = 0
  angle = 0
  speed = 0
  push = false
  brake = false
  entry = deckDistance
  branch = 1
  constructor(emit = () => {}, car) {
    this.emit = emit
    this.car = car
    this.departure = -(car?.direction ?? 1)
    if (car) {
      this.branch = car.branch
      this.entry += car.direction > 0 ? car.line.end - car.s : car.s
    }
  }
  get offset() {
    return (1 - this.position) * (this.phase === 'load' ? this.entry : -deckDistance)
  }
  get progress() {
    if (this.phase === 'load') return this.position
    if (this.phase === 'spin') return this.angle / 180
    return 1 - this.position
  }
  release() {
    this.push = this.brake = false
  }
  effort = 0
  spinSign = 0
  press(brake = false) {
    if (this.phase === 'done') return
    if (brake) {
      this.brake = true
      this.effort = 0
      this.speed = Math.max(0, this.speed - 0.22)
    } else if (this.phase !== 'spin' && !this.push && !this.brake) {
      this.push = true
      this.shove(1)
    }
  }
  // A stroke contributes force over time. Longer pushes build momentum.
  // Simply holding contact has no effect once the stroke is spent.
  shove(amount, start = true) {
    if (this.phase === 'spin' || this.phase === 'done') return
    this.#apply(amount, start)
  }
  sweep(stroke, point) {
    if (this.phase !== 'spin' || this.brake) return
    const arc = stroke.move(point)
    if (!arc) return
    this.spinSign ||= Math.sign(arc)
    if (arc * this.spinSign <= 0) return
    this.#apply(Math.abs(arc) * 1.45, !stroke.pushed)
    stroke.pushed = true
  }
  #apply(amount, start) {
    if (this.brake || amount <= 0) return
    if (start) this.emit('push')
    this.effort = Math.min(0.78, this.effort + 0.52 * amount)
  }
  update(dt) {
    if (this.phase === 'done' || (!this.speed && !this.effort)) return
    // Integrate in short steps even when a mobile frame takes 100 ms.
    while (dt > 0 && (this.speed || this.effort)) {
      const step = Math.min(1 / 120, dt)
      dt -= step
      const force = Math.min(this.effort, step * 2.35)
      this.effort -= force
      const before = this.speed
      this.speed = clamp(before + force - step * (this.brake ? 3.8 : 0.52))
      const travel = (before + this.speed) * 0.5 * step
      if (this.phase === 'spin') {
        this.angle = Math.min(180, this.angle + 32 * travel)
        if (this.angle >= 180) this.advance('exit')
      } else {
        this.position = clamp(
          this.position + travel * 3.2 * (this.phase === 'load' ? 1 / this.entry : -1 / deckDistance),
        )
        if (this.phase === 'load' && this.position === 1) this.advance('spin')
        else if (this.phase === 'exit' && this.position === 0) this.advance('done')
      }
    }
  }
  selectBranch(branch) {
    if (this.phase !== 'done' || ![-1, 1].includes(branch) || this.branch === branch) return
    this.branch = branch
    this.emit('lock')
  }
  advance(phase) {
    this.release()
    this.phase = phase
    if (phase === 'exit') this.branch = this.departure
    this.speed = this.effort = 0
    this.emit('lock')
  }
}

// Project a sweep onto the rim of the horizontal deck. The first push
// chooses a rotation direction. Reset strokes must not add momentum.
export function rimSweep(a, b) {
  if (!a || !b || Math.hypot(a.x, a.z) < 0.7 || Math.hypot(b.x, b.z) < 0.7) return 0
  return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)
}

// Sample by angular distance, independent of pointer event frequency.
// A straight chord changes polar angle too. Require two successive chords
// that bend in the direction of travel before crediting any of the arc.
export class RimStroke {
  constructor(point) {
    this.move(point)
  }
  move(point) {
    const radius = point && Math.hypot(point.x, point.z)
    if (!radius || radius < 3.55 || radius > 6.55) {
      this.last = this.previous = null
      return 0
    }
    const a = this.previous,
      b = this.last
    const arc = rimSweep(b, point)
    if (b && Math.abs(arc) < 0.23) return 0
    this.last = point
    if (!b || Math.abs(arc) > 1.05) {
      this.previous = null
      this.moving = false
      return 0
    }
    this.previous = b
    if (!a) return 0
    const before = rimSweep(a, b)
    const bend = rimSweep({ x: b.x - a.x, z: b.z - a.z }, { x: point.x - b.x, z: point.z - b.z })
    if (before * arc <= 0 || bend * Math.sign(arc) < 0.09 || Math.abs(bend) > 1.35) {
      this.moving = false
      return 0
    }
    const travel = this.moving ? arc : before + arc
    this.moving = true
    return travel
  }
}
