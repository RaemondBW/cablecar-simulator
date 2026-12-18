import { Schedule, dwell } from './schedule.js'
import { StopScore, incidentCost } from './scoring.js'
import { StreetTraffic } from './streetTraffic.js'
import { crossings } from './traffic.js'
import { Ride, complaints } from './ride.js'
import { buildLine, clamp } from './lines.js'
import { Equipment, cablePlan, damagePercent, MPH, ROPE } from './cable.js'
export { MPH, ROPE }
const approach = (value, target, step) => value + clamp(target - value, -step, step)

export class Run {
  constructor(line, emit = () => {}, direction = 1, previous) {
    Object.assign(this, {
      ride: new Ride(),
      line,
      emit,
      direction,
      branch: direction,
      stops: direction > 0 ? line.stops : [...line.stops].reverse(),
      traffic: crossings(line),
      s: direction > 0 ? line.start : line.end,
      v: 0,
      grip: 0,
      track: 1,
      parked: true,
      foot: 0,
      slot: false,
      time: 0,
      boarding: 0,
      passengers: 12,
      index: 1,
      served: 0,
      score: 0,
      damageLog: [],
      misses: 0,
      dropped: false,
      warned: false,
      ended: '',
      crash: null,
      best: 0,
      started: false,
      crewEffort: 0,
      stopScore: new StopScore(),
    })
    this.street = new StreetTraffic(line, this.traffic, direction)
    this.equipment = new Equipment()
    const plan = cablePlan(line, direction)
    this.rope = plan.initial
    this.zones = plan.zones
    this.fault = null
    this.schedule = new Schedule(this, ROPE, previous)
  }
  startCutIn() {
    this.entryMode = 'cutIn'
    this.index = this.stops.findIndex((b) => b.cross === 'Green')
    this.s = this.next.d - 69
    this.resetSchedule()
    const lane = this.street.active
    const driver = lane.cars.findLast((c) => c.s > this.s)
    const plan = lane.leftTurn(this.next)
    lane.encounters = lane.encounters.filter((c) => c.s > this.next.d)
    Object.assign(driver, {
      s: this.s - 10,
      speed: plan.speed,
      cruise: plan.speed,
      prefersTrack: false,
      plan,
    })
  }
  startStreetTraffic() {
    this.entryMode = 'traffic'
    this.index = this.stops.findIndex((b) => b.cross === 'Geary')
    this.s = this.stops[this.index - 1].d + 11
    this.resetSchedule()
    const crossing = this.traffic.find((c) => c.block === this.next)
    crossing.clock = 9.5
    crossing.update(0, this.s)
    const lead = this.street.active.cars.findLast((c) => c.s > this.s)
    Object.assign(lead, { s: this.s + 23, prefersTrack: true, railBlend: 1, offset: 1.6 })
  }
  resetSchedule() {
    // A practice start can skip one or more rope changes.
    while (this.toPickup < -5) this.rope = this.zones.shift().to
    this.schedule = new Schedule(this, ROPE)
  }
  get rang() {
    return this.stopScore.rang
  }
  chargeDamage(label, amount = incidentCost, where = this.next?.name ?? this.terminal) {
    if (!amount || !this.schedule) return
    this.score -= amount
    const last = this.lastDamage
    if (last?.label === label && last.where === where && this.time - last.time < 3) {
      last.amount += amount
      last.time = this.time
    } else {
      this.lastDamage = { label, amount, where, time: this.time }
      this.damageLog.push(this.lastDamage)
    }
  }
  chargeGripDamage(before, fault) {
    const after = this.equipment.damage[this.rope]
    if (after > before) this.chargeDamage('Cable damage', damagePercent(after) - damagePercent(before))
    // A destroyed rope has already been charged in full.
    if (fault && after < 1) this.chargeDamage('Grip failure')
  }
  get terminal() {
    return this.direction > 0 ? this.line.route.to : this.line.route.from
  }
  get atTurntable() {
    return (
      this.ended === 'Terminus reached' &&
      (this.direction > 0 ? this.line.track.terminal : this.line.track.market)
    )
  }
  returnTrip(branch = -this.direction) {
    // The lesson joins Hyde at Lombard, but service from Beach goes
    // all the way downtown. Never reuse short-line traffic coordinates.
    const route = this.line.route.returnRoute
    const line = route ? buildLine(route) : this.line
    const next = new Run(line, this.emit, -this.direction, this.schedule)
    for (const key of ['score', 'served', 'misses', 'best', 'passengers']) next[key] = this[key]
    if (line === this.line) {
      next.traffic = this.traffic
      next.street = this.street
    }
    next.equipment = this.equipment
    next.damageLog = this.damageLog.slice()
    next.branch = branch
    next.street.setBranch(branch)
    next.ride.count = this.ride.count
    return next
  }
  get signal() {
    const sign = this.direction * (this.v < -0.02 ? -1 : 1)
    for (const crossing of this.traffic) {
      const distance = (crossing.block.d - this.s) * sign
      if (distance >= 8 && distance <= 70) return { crossing, distance }
    }
  }
  get bend() {
    const b = this.line.blocks.find(
      (b) => b.turn && (b.d - this.s) * this.direction >= -16 && (b.d - this.s) * this.direction < 67,
    )
    if (!b) return
    return { street: this.direction > 0 ? b.cross : b.street, left: b.turn * this.direction < 0 }
  }
  get next() {
    return this.stops[this.index]
  }
  get remaining() {
    return this.direction * ((this.next?.d ?? this.stops.at(-1).d) - this.s)
  }
  get grade() {
    return this.direction * this.line.at(this.s).g
  }
  get speed() {
    return this.v * MPH
  }
  get zone() {
    return this.zones[0]
  }
  get toMarker() {
    return this.zone ? this.direction * (this.zone.mark - this.s) : Infinity
  }
  get toPickup() {
    return this.zone?.pickup != null ? this.direction * (this.zone.pickup - this.s) : Infinity
  }
  get drifting() {
    return this.dropped && this.toMarker <= 10 && this.toPickup > 5
  }
  get pickupReady() {
    return (
      this.dropped &&
      !this.drifting &&
      !this.v &&
      !this.boarding &&
      !this.fault &&
      !this.crash &&
      !this.slot &&
      !this.ended
    )
  }
  get limit() {
    const clearance = this.line.track.clearance(this.s)
    const curve = this.line.blocks.some(
      (b) => b.turn && Math.abs(this.s - b.d) < 19 && !(this.direction < 0 && b.cross === 'Greenwich'),
    )
    return curve || (clearance >= 6 && clearance <= 12) ? 4.75 : 9.5
  }
  fail(cause) {
    this.fault = { cause, rope: this.rope, speed: this.speed, location: this.zone?.name }
    this.equipment.slipPower = 0
    this.grip = 0
    this.dropped = true
    this.crewEffort = 0
    this.emit('lineStop')
  }
  checkMarker(before) {
    const z = this.zone
    if (!z || this.v <= 0 || (z.mark - before) * this.direction < 0 || this.toMarker > 0 || this.dropped)
      return
    const damage = this.equipment.damage[this.rope]
    const fault = this.equipment.forced(this.rope, this.grip, this.v, z.name)
    this.chargeGripDamage(damage, fault)
    this.drop()
    this.emit('forced')
    if (fault) this.fail(fault)
  }
  adjustGrip(setting) {
    if (this.v || this.grip || this.slot || this.fault || ![0, 1, 2].includes(setting)) return false
    this.equipment.adjustment = setting
    this.emit('latch')
    return true
  }
  get locked() {
    return this.grip > 0 && Math.abs(this.v - ROPE) < 0.001
  }
  get gripForce() {
    return this.equipment.capacity * this.grip ** 1.4
  }
  get mass() {
    return 7000 + this.passengers * 75
  }
  bell(count = 1, strength) {
    this.emit('gong', count, strength)
    this.street.ring(this)
    if (this.remaining < 42 && this.remaining >= -5) this.stopScore.rang = true
  }
  emergency() {
    if (this.slot || this.boarding || this.fault) return
    this.grip = 0
    this.slot = true
    this.started = true
    this.emit('set')
  }
  drop() {
    if (this.boarding || this.dropped) return
    this.grip = 0
    this.dropped = true
    this.emit('set')
  }
  get canPush() {
    return (
      this.dropped &&
      this.drifting &&
      !this.crash &&
      !this.fault &&
      !this.slot &&
      !this.ended &&
      !this.boarding &&
      this.v >= -0.05 &&
      this.v < 1.15
    )
  }
  pushOff(keys, amount = 1, start = true) {
    if (!this.canPush || keys.Space || keys.KeyD || keys.track > 0 || this.foot > 0.01) return
    this.parked = false
    this.track = 0
    this.started = true
    this.crewEffort = Math.min(1.65, this.crewEffort + 1.65 * amount)
    if (start) this.emit('push')
  }
  crewAssist() {
    if (this.pickupReady) {
      if (this.toPickup <= 5) {
        this.rope = this.zone.to
        this.zones.shift()
      }
      this.dropped = false
      this.parked = true
      this.track = 1
      this.crewEffort = 0
      this.emit('pickup')
    } else if (!this.v && this.track < 0.01) this.pushOff({})
  }
  // Hands supply the force. Releasing either hand unloads its lever.
  // During a parked start, ease the brake as the grip takes the load so
  // a single pointer can drive. A still permits a manual coast start.
  levers(dt, keys) {
    const oldGrip = this.grip,
      oldTrack = this.track
    const gripTarget =
      this.dropped || keys.KeyS ? 0 : Math.min(this.equipment.travel, keys.grip ?? keys.KeyW)
    // A hand follows the pointer in either direction. Keyboard pulls build
    // gradually. Releasing a lever lets it travel back under its own load.
    const gripRate = keys.KeyS ? 3.3 : keys.grip != null ? 3 : this.grip < gripTarget ? 0.62 : 1.65
    this.grip = approach(this.grip, gripTarget, dt * gripRate)
    if (keys.KeyA || keys.KeyD || keys.track != null) this.parked = false
    // Even a light sustained pull can start the car. Releasing before it
    // moves restores the parking brake.
    let parkingPressure = this.grip ? Math.max(0, this.track - 10 * this.grip * dt) : 1
    // During a progressive uphill start, keep enough brake to balance
    // gravity until the grip takes the load. A manual release overrides it.
    if (this.parked && this.grip > oldGrip && this.grade > 0) {
      const downhill = (this.mass * 9.81 * this.grade) / Math.hypot(1, this.grade)
      parkingPressure = Math.max(parkingPressure, clamp((downhill - this.gripForce) / 21800))
    }
    const trackTarget = keys.KeyA ? 0 : (keys.track ?? (this.parked ? parkingPressure : keys.KeyD))
    const trackRate =
      keys.track != null ? 3.8 : this.parked || keys.KeyA ? 2.2 : this.track < trackTarget ? 0.94 : 1.15
    this.track = approach(this.track, trackTarget, dt * trackRate)
    if (this.track === 0 || this.v !== 0) this.parked = false
    this.foot = approach(this.foot, +keys.Space, dt * 4)
    if (oldGrip !== this.grip || oldTrack !== this.track || this.foot) this.started = true
    if (
      Math.floor(oldGrip * 12) !== Math.floor(this.grip * 12) ||
      Math.floor(oldTrack * 10) !== Math.floor(this.track * 10)
    )
      this.emit('latch')
  }
  rideMotion(dt, before) {
    const braking = this.slot || this.track > 0 || this.foot > 0
    if (this.ride.step(dt, before, this.v, braking && this.passengers > 0)) {
      this.stopScore.rough = true
      this.emit('complaint', (this.ride.count - 1) % complaints.length)
    }
  }
  // Estimate normal acceleration v² * curvature over the truck spacing.
  // These thresholds tune the game challenge, not real vehicle limits.
  checkTrack() {
    const speed = Math.abs(this.speed)
    if (this.s < 0 || this.s > this.line.end) {
      this.s = clamp(this.s, 0, this.line.end)
      if (speed >= 6) return this.impact('end of track')
      this.v = 0
      if (this.remaining === 0 && this.grip > 0) this.ended = 'Terminus missed'
      return
    }
    if (speed < 12) return
    const front = this.line.track.point(this.s + 2, this.branch),
      rear = this.line.track.point(this.s - 2, this.branch)
    const lateral = (this.v ** 2 * (front.a - rear.a)) / 4
    const vertical = (this.v ** 2 * (front.g - rear.g)) / 4
    if (Math.abs(lateral) > 2.6) return this.impact('curve', lateral * this.direction)
    // The leading truck must actually reach the bend in the vertical
    // profile. A constant grade, however fast, cannot launch the car.
    const forward = Math.sign(this.v) * this.direction
    const leading = forward * (forward > 0 ? front.g : rear.g)
    const trailing = forward * (forward > 0 ? rear.g : front.g)
    if (vertical > 1.45 && leading >= 0.55 * trailing)
      this.impact('grade change', lateral * this.direction, vertical)
  }
  impact(cause, lateral = 0, compression = 0) {
    const nearest = this.line.blocks.reduce((a, b) =>
      Math.abs(b.d - this.s) < Math.abs(a.d - this.s) ? b : a,
    )
    this.chargeDamage(cause === 'traffic' ? 'Collision' : 'Derailment', incidentCost, nearest.name)
    this.crash = {
      cause,
      speed: Math.abs(this.speed),
      backwards: this.v < 0,
      age: 0,
      direction: lateral > 0 ? -1 : 1,
      street: nearest.name,
    }
    if (cause === 'grade change') {
      // Exaggerate the kick at the bump for gameplay. Redirect a fraction
      // of the incoming velocity upward, then let gravity take over.
      const rise = Math.min(6.6, Math.abs(this.v) * clamp(0.22 + compression * 0.036, 0.22, 0.45))
      this.crash.jump = { start: this.s, y: this.line.at(this.s).y, rise, height: 0, landed: null }
      this.v = Math.sign(this.v) * Math.sqrt(this.v ** 2 - rise ** 2)
    }
    this.grip = 0
    this.dropped = true
    this.emit(this.crash.jump ? 'launch' : 'crash')
  }
  updateCrash(dt) {
    const crash = this.crash
    crash.age += dt
    const { jump, age } = crash
    if (jump && jump.landed === null) {
      this.s = clamp(jump.start + this.direction * this.v * age, 0, this.line.end)
      // Integrate in world height. The street falls away and then levels
      // out under the car, so landing time depends on the actual profile.
      const y = jump.y + jump.rise * age - 0.5 * 9.81 * age * age
      jump.height = Math.max(0, y - this.line.at(this.s).y)
      if (jump.height > 0) return
      jump.landed = age
      jump.distance = Math.abs(this.s - jump.start)
      this.emit('landing')
      return
    }
    const sliding = age - (jump?.landed ?? 0)
    this.v = approach(this.v, 0, dt * (sliding < 0.19 ? 19 : 8.6))
    if (crash.cause !== 'traffic')
      this.s = clamp(this.s + this.direction * this.v * dt, 0, this.line.end)
    if (!this.v && sliding > 2.3)
      this.ended = crash.cause === 'traffic' ? 'Traffic collision' : 'Car derailed'
  }
  update(dt, keys) {
    if (this.ended) return
    if (this.crash) return this.updateCrash(dt)
    if (this.fault) {
      // Simulate a service interruption and a crew stop, never a reset
      // that immediately reconnects a failed grip to a running cable.
      const before = this.v
      this.track = approach(this.track, 1, dt * 2)
      this.foot = approach(this.foot, 1, dt * 4)
      const braking = (21800 * this.track + 10600 * this.foot) / this.mass
      const gravity = (-9.81 * this.grade) / Math.hypot(1, this.grade)
      this.v = approach(before + gravity * dt, 0, braking * dt)
      this.s = clamp(this.s + this.direction * (before + this.v) * 0.5 * dt, 0, this.line.end)
      this.rideMotion(dt, before)
      if (!this.v) this.ended = 'Service suspended'
      return
    }
    // Hold the practice lineup until the player touches a control.
    const trafficStep =
      (this.entryMode === 'traffic' || this.entryMode === 'cutIn') && !this.started ? 0 : dt
    const rail = this.line.track.offset(this.s, this.branch)
    for (const crossing of this.traffic) {
      if (crossing.update(trafficStep, this.s, rail)) {
        this.impact('traffic')
        if (crossing.hit.bus) this.crash.maneuver = 'bus'
        return
      }
    }
    const incident = this.street.update(trafficStep, this, rail)
    if (incident) {
      this.impact('traffic')
      this.crash.maneuver = incident
      return
    }
    this.schedule?.tick(dt, this.v !== 0)
    if (this.started) this.time += dt
    if (this.boarding > 0) {
      this.equipment.cool(dt)
      this.rideMotion(dt, 0)
      // The car is secured at rest. Take up the hand brake progressively
      // before lifting off the pedal instead of teleporting both controls.
      this.track = approach(this.track, 1, 1.6 * dt)
      if (this.track >= 0.35) this.foot = approach(this.foot, 0, 3 * dt)
      this.boarding = Math.max(0, this.boarding - dt)
      if (this.next && !this.boarding) this.emit('clear')
      if (!this.boarding && !this.next) this.ended = 'Terminus reached'
      return
    }
    if (this.slot) {
      const before = this.v
      this.v = approach(this.v, 0, 7.5 * dt)
      this.rideMotion(dt, before)
      this.s = clamp(this.s + this.direction * this.v * dt, 0, this.line.end)
      if (!this.v) this.ended = 'Slot brake set'
      return
    }
    const previousGrip = this.grip
    this.levers(dt, keys)
    if (!this.started) return
    // Static and sliding friction constraints. Passive brakes oppose motion
    // toward zero, while the sliding grip drives toward a MOVING reference.
    const mass = this.mass,
      grade = this.grade
    const gravity = (-9.81 * grade) / Math.hypot(1, grade)
    const resistance = 0.044 + 0.003 * this.v * this.v
    const brake = (21800 * this.track + 10600 * this.foot) / mass + resistance
    const force = this.gripForce
    const traction = force / mass
    const before = this.s
    const v0 = this.v
    if (this.track || this.foot || !this.drifting || !this.dropped) this.crewEffort = 0
    const shove = Math.min(this.crewEffort, dt * 2.6)
    this.crewEffort -= shove
    const free = v0 + gravity * dt + shove
    const braked = approach(free, 0, brake * dt)
    this.v =
      braked > ROPE
        ? approach(braked, ROPE, traction * dt)
        : Math.min(ROPE, approach(free + traction * dt, 0, brake * dt))
    this.rideMotion(dt, v0)
    this.s += this.direction * (v0 + this.v) * dt * 0.5
    this.best = Math.max(this.best, Math.abs(this.speed))
    this.checkTrack()
    if (this.crash) return
    const brakeFault = this.equipment.brakeWork(Math.abs(this.s - before), this.track, this.foot)
    if (brakeFault) {
      this.chargeDamage('Brake failure')
      return this.fail(brakeFault)
    }
    const damage = this.equipment.damage[this.rope]
    const fault = this.equipment.slide(
      dt,
      this.rope,
      this.grip,
      v0,
      this.v,
      force,
      !this.parked && (this.track > 0.1 || this.foot > 0.1),
      this.grip > previousGrip,
    )
    this.chargeGripDamage(damage, fault)
    if (fault) return this.fail(fault)
    this.checkMarker(before)
    if (this.fault) return
    // A missed dip cannot pick the cable up in motion. Keep the grip
    // empty and require a stopped crew recovery beyond the pickup.
    if (this.dropped && this.toPickup < -5) {
      this.equipment.faults.push('Missed pickup at ' + this.zone.location)
      this.rope = this.zones.shift().to
      this.emit('missedPickup')
    }
    if (this.v < 0) return
    if (this.remaining < 38 && !this.warned) {
      this.emit('request')
      this.warned = true
    }
    if (this.remaining < -6) {
      this.advance(false)
      return
    }
    if (
      this.v === 0 &&
      !this.grip &&
      Math.abs(this.remaining) <= 5 &&
      (this.track > 0.15 || this.foot > 0.3)
    ) {
      this.parked = true
      this.boarding = dwell
      this.advance(true)
    }
  }
  advance(served) {
    const row = this.schedule?.next
    const onTimeBonus = this.schedule?.record(served) ?? 0
    const result = this.stopScore.finish(served, this.remaining, onTimeBonus, this.ride.smooth)
    if (row) {
      row.score = result
      row.scoredAt = this.time
    }
    if (served) {
      this.served++
      this.score += result.points
      this.passengers = 12 + ((this.served * 7) % 35)
      this.emit('stop', result.points)
    } else {
      this.misses++
      this.emit('missed')
    }
    this.index++
    this.warned = false
    this.stopScore = new StopScore()
    if (!this.next && !served) this.ended = 'Terminus missed'
  }
}
export function controls() {
  return { KeyW: 0, KeyS: 0, KeyD: 0, KeyA: 0, Space: 0 }
}
