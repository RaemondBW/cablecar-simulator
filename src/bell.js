import { clamp } from './lines.js'

// One hand can keep its grip through a sequence of downstrokes. The
// clapper must return between strikes. Holding tension never auto-repeats.
export class BellPull {
  practice = false
  constructor() {
    this.reset()
  }
  reset() {
    this.hands = new Map()
    this.travel = this.sway = this.speed = this.bounce = this.hit = 0
    this.armed = true
  }
  grab(id, x, y, time, span) {
    this.hands.set(id, {
      x,
      y,
      time,
      span,
      origin: y - span * this.travel,
      lastY: y,
      lastTime: time,
      moved: false,
    })
  }
  move(id, x, y, time) {
    const h = this.hands.get(id)
    if (!h) return
    if (Math.hypot(x - h.x, y - h.y) > 5) h.moved = true
    if (!h.moved) return
    const dt = Math.max(4, time - h.lastTime)
    const velocity = (((y - h.lastY) / h.span) * 1000) / dt
    h.lastTime = time
    h.lastY = y
    this.sway = clamp(((x - h.x) / h.span) * 0.26, -0.65, 0.65)
    this.speed = 0
    this.bounce = 0
    this.travel = clamp((y - h.origin) / h.span)
    // Reversing direction after passing an end stop should respond at once.
    h.origin = y - this.travel * h.span
    if (this.travel <= 0.16) this.armed = true
    if (this.armed && this.travel >= 0.48 && velocity > 0) {
      this.armed = false
      return 0.25 + 0.75 * clamp(velocity / 8)
    }
  }
  release(id, time, canceled = false) {
    const h = this.hands.get(id)
    this.hands.delete(id)
    if (!this.hands.size) {
      this.speed = -this.sway * 2.5
      this.armed = true
    }
    if (!canceled && h && !h.moved && time - h.time < 350) return 0.68
  }
  strike(strength) {
    this.hit = 1
    if (!this.hands.size) {
      this.travel = Math.max(this.travel, 0.6 + 0.34 * strength)
      this.bounce = 0
    }
  }
  update(dt) {
    this.hit = Math.max(0, this.hit - dt * 10)
    if (this.hands.size) return
    for (let t = dt; t > 0; t -= 1 / 120) {
      const step = Math.min(t, 1 / 120)
      this.speed += (-66 * this.sway - 5 * this.speed) * step
      this.sway += this.speed * step
      this.bounce += (-440 * this.travel - 28 * this.bounce) * step
      this.travel += this.bounce * step
    }
    if (Math.abs(this.sway) + Math.abs(this.speed) < 0.001) this.sway = this.speed = 0
    if (Math.abs(this.travel) + Math.abs(this.bounce) < 0.001) this.travel = this.bounce = 0
  }
}
