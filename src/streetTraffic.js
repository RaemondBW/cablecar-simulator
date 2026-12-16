import { clamp } from './lines.js'
import { middle, passingPosition } from './track.js'

const curb = 6.3,
  lane = 4.18,
  blocked = 3.48
const smooth = (t) => {
  const u = clamp(t)
  return u * u * (3 - 2 * u)
}
const slope = (t) => (t > 0 && t < 1 ? 6 * t * (1 - t) : 0)

// A reserved space belongs to the street, even once its driver has left.
// Use the same block numbers on the short Hyde lesson and the full route.
export function curbActivity(line, i, dir) {
  const b = line.blocks[i],
    next = line.blocks[i + 1]
  if (
    !next ||
    b.parkEntrance ||
    line.route.practice ||
    (i === 0 && line.track.market) ||
    (b.landmark && dir > 0)
  )
    return
  // Leave the full descent available for the Bush rollback exercise.
  if (b.street === 'Powell' && b.cross === 'Bush') return
  const n = i - line.blocks.findIndex((b) => b.cross === 'Lombard')
  const phase = (((n + (dir > 0 ? 0 : 2)) % 5) + 5) % 5
  const lo = b.d + (b.turn ? 25 : 12),
    hi = next.d - (next.turn ? 25 : 12)
  if (hi - lo < 51) return
  // Reserve a short loading space even on runs when no courier is here.
  if (phase === 2 || phase === 4) return { dir, s: (lo + hi) / 2 - dir * 13, delivery: true }
  const double = phase === 1
  const s = (lo + hi) / 2 + (double ? 0 : -dir * 6)
  return { dir, s, double }
}

function vehicle(s, dir, id, speed = 0) {
  return {
    s,
    dir,
    kind: id % 3,
    shade: (id * 5 + 1) % 12,
    cruise: 7.4 + (id % 6) * 0.44,
    speed,
    offset: lane,
    steer: 0,
    travel: 0,
    braking: false,
    indicator: 0,
    prefersTrack: id % 2 === 0,
    railBlend: 0,
  }
}

// Lateral paths and their tangents are functions of distance driven, so a
// driver who has to stop halfway through a maneuver also holds the wheel.
function steer(car, obstacle, share, move) {
  car.offset = lane
  car.steer = car.indicator = 0
  if (car.plan?.committed && !car.plan.obstacle) {
    const t = (car.plan.merge - (car.plan.s - car.s) * car.dir) / 13
    car.offset -= (lane - 1.6) * smooth(t)
    car.steer = Math.atan(((lane - 1.6) * slope(t)) / 13)
    car.indicator = -1
  } else if (car.clearing != null) {
    const t = ((car.s - car.clearing) * car.dir) / 6
    car.offset = blocked + (lane - blocked) * smooth(t)
    car.steer = -Math.atan(((lane - blocked) * slope(t)) / 6)
    car.indicator = 1
    if (t >= 1) car.clearing = null
  } else if (car.departure != null) {
    const d = (car.s - car.departure) * car.dir
    if (car.delivery) {
      // Curvature of the same path drives the rider's lean, changing
      // sign as the scooter straightens up at the end of the merge.
      const width = curb - (car.joinRails ? 1.6 : lane)
      const t = d / 12
      car.offset = curb - width * smooth(t)
      car.steer = Math.atan((width / 12) * slope(t))
      car.lean = clamp(((((6 - 12 * t) * width) / 144) * car.speed ** 2) / 9.81, -0.27, 0.27)
      if (d < 10) car.indicator = -1
      if (t >= 1) {
        car.railBlend = car.joinRails ? 1 : 0
        car.lean = 0
        car.departure = null
      }
      return
    }
    const out = d / 9,
      back = (d - 9) / 8
    car.offset = curb - 3.05 * smooth(out) + 0.93 * smooth(back)
    car.steer = Math.atan((3.05 / 9) * slope(out) - (0.93 / 8) * slope(back))
    if (d < 10) car.indicator = -1
    if (d >= 17) car.departure = null
  } else if (obstacle && Math.abs(car.s - obstacle.s) < 20) {
    const d = (obstacle.s - car.s) * car.dir
    const t = (20 - Math.abs(d)) / 14
    const shift = lane - (obstacle.offset - 2.34)
    car.offset -= shift * smooth(t)
    car.steer = Math.atan(((Math.sign(d) * shift) / 14) * slope(t))
    if (d < 30 && d > 5) car.indicator = -1
    if (d < -3 && d > -20) car.indicator = 1
  } else {
    // Keep a car in the running lane across blocks. Ease it out well
    // before a turntable or a second-row obstruction.
    car.railBlend = clamp(car.railBlend + ((share ? 1 : -1) * move) / 15)
    car.offset -= (lane - 1.6) * smooth(car.railBlend)
    if (car.railBlend > 0 && car.railBlend < 1) {
      car.steer = Math.atan(((share ? 1 : -1) * (lane - 1.6) * slope(car.railBlend)) / 15)
      car.indicator = share ? -1 : 1
    }
  }
}

class Lane {
  constructor(line, dir, signals, random) {
    this.dir = dir
    this.practice = line.route.practice
    this.signals = dir > 0 ? signals : [...signals].reverse()
    this.ellis = line.track.market ? line.blocks[1].d : null
    this.low = (this.ellis ?? 0) - 65
    this.high = line.roadEnd + 64
    this.terminal = line.track.terminal ? line.roadEnd : null
    this.cars = []
    this.waiting = []
    this.doubles = []
    this.serial = dir > 0 ? 1 : 12
    for (let i = 0; i < line.blocks.length; i++) {
      const spot = curbActivity(line, i, dir)
      if (!spot) continue
      const car = vehicle(spot.s, dir, i + this.serial)
      if (spot.delivery) {
        const b = line.blocks[i]
        const featured = dir === 1 && (b.cross === 'O’Farrell' || b.cross === 'Francisco')
        if (!featured && random() < 0.32) continue
        car.delivery = true
        car.s += (random() - 0.5) * 5
        car.offset = curb
        car.delay = 0.55 + random() * 0.85
        car.trigger = 23 + random() * 10
        car.cruise = 5.3 + random() * 2.2
        car.prefersTrack = false
        this.waiting.push(car)
      } else if (spot.double) {
        car.kind = 3
        car.prefersTrack = false
        car.shade = 9
        car.indicator = 2
        car.braking = true
        this.doubles.push(car)
      } else {
        car.offset = curb
        car.delay = 1.4
        this.waiting.push(car)
      }
    }
    if (dir < 0) this.doubles.reverse()
    // Leader first. Leave junctions and the approaches to obstructions empty.
    for (
      let s = dir > 0 ? line.roadEnd - 35 : (this.ellis ?? 0) + 53;
      s >= (this.ellis ?? 0) && s <= line.roadEnd;
      s -= dir * (79 + (this.serial % 4) * 12)
    ) {
      if (
        s < 20 ||
        signals.some((c) => Math.abs(c.block.d - s) < 17) ||
        this.doubles.some((c) => Math.abs(c.s - s) < 25)
      )
        continue
      this.cars.push(vehicle(s, dir, this.serial++, 6))
    }
    this.delay = dir > 0 ? 1 : 4
    this.random = random
    this.turning = []
    this.planEncounters(line, random)
  }

  // Pick turns once per trip. Each driver approaches from behind or is
  // already alongside. Never materialize a stopped car in the player's view.
  planEncounters(line, random) {
    this.encounters = []
    if (this.practice) return
    for (const obstacle of this.doubles) {
      this.encounters.push({
        s: obstacle.s,
        obstacle,
        trigger: 71 + random() * 7,
        speed: 8.6 + random() * 1.5,
        wait: 1.4 + random() * 3.6,
      })
    }
    for (let i = 1; i < line.blocks.length - 1; i++) {
      const block = line.blocks[i],
        approach = line.blocks[i - this.dir]
      if (
        (block.street === 'Hyde' && block.cross === 'Lombard') ||
        block.turn ||
        approach.turn ||
        block.cross === 'Ellis' ||
        (block.cross === 'Chestnut' && line.route.short) ||
        Math.abs(block.d - approach.d) < 83 ||
        this.doubles.some((c) => (block.d - c.s) * this.dir > 0 && (block.d - c.s) * this.dir < 92) ||
        random() > 0.66
      )
        continue
      this.encounters.push(this.leftTurn(block))
    }
    this.encounters.sort((a, b) => (a.s - b.s) * this.dir)
  }
  leftTurn(block) {
    return {
      s: block.d,
      trigger: 69 + this.random() * 8,
      speed: 7.7 + this.random() * 1.8,
      merge: 34 + this.random() * 9,
      wait: 5 + this.random() * 5,
      signal: this.signals.find((c) => c.block === block),
    }
  }
  approach(run) {
    const { dir, encounters, cars } = this
    if (!run.started || run.direction !== dir || run.v < 1.5 || run.v > 5.4) return
    while (encounters.length) {
      const plan = encounters[0]
      const distance = (plan.s - run.s) * dir
      if (distance > plan.trigger) return
      encounters.shift()
      if (
        distance < 50 ||
        run.dropped ||
        run.toMarker < distance + 6 ||
        (run.entryMode === 'traffic' && plan.signal?.block.cross === 'Geary') ||
        (plan.obstacle && !this.doubles.includes(plan.obstacle))
      )
        continue
      if (plan.obstacle) this.pendingPass = plan
      const s = run.s - dir * 10
      // Leave the junction clear and never insert into an existing queue.
      let car = cars.find((c) => (c.s - s) * dir >= -12 && (c.s - s) * dir <= 25)
      if (!car) {
        if (
          (this.ellis && s < this.ellis + 10) ||
          (this.terminal && s > this.terminal - 10) ||
          this.signals.some((c) => Math.abs(c.block.d - s) < 11 && c.light !== 'green') ||
          this.doubles.some((c) => Math.abs(c.s - s) < 22)
        )
          continue
        car = vehicle(s, dir, this.serial++, plan.speed)
        const i = cars.findIndex((c) => (c.s - s) * dir < 0)
        cars.splice(i < 0 ? cars.length : i, 0, car)
      }
      if (
        car.delivery ||
        car.kind === 3 ||
        car.departure != null ||
        car.railBlend ||
        car.plan ||
        car.offset !== lane
      )
        continue
      if (!plan.obstacle) car.plan = plan
      car.cruise = plan.speed
      car.prefersTrack = false
      return
    }
  }

  // Commit only with braking room for the tram. A late driver stays in
  // the outer lane and misses the turn if the opening closes.
  maneuver(car, run, opposite, other, dt) {
    const plan = car.plan
    const d = (plan.s - car.s) * this.dir
    const gap = (car.s - run.s) * this.dir
    if (!plan.committed) {
      if (!plan.obstacle && (d > plan.merge || (gap < 13 && d > 30))) return Infinity
      if (gap < 13 || gap > 40 || run.direction !== this.dir || run.v > 5.5) {
        car.plan = null
        return Infinity
      }
      if (!plan.obstacle) plan.merge = d
      plan.committed = true
    }
    if (plan.obstacle && d < -20) {
      car.plan = null
      return Infinity
    }
    const remaining = d - (plan.obstacle ? 8 : 11)
    if (remaining <= 0.01 && car.speed < 0.1) {
      plan.wait -= dt
      if (plan.wait <= 0) {
        if (plan.obstacle) plan.passing = true
        else {
          const clear = (s, speed) => {
            const distance = (s - plan.s) * this.dir
            return distance < -6 || distance > 6 + speed * 4
          }
          if (
            (!plan.signal || (plan.signal.light === 'green' && plan.signal.clock < 14)) &&
            (other == null || clear(other, 3.6)) &&
            opposite.cars.every((c) => clear(c.s, c.speed))
          ) {
            plan.turning = 0
          }
        }
      }
    }
    return plan.passing ? Infinity : remaining
  }

  driveTurns(dt) {
    for (let i = this.turning.length - 1; i >= 0; i--) {
      const car = this.turning[i]
      car.speed = Math.min(6, car.speed + dt * 2.4)
      car.braking = false
      car.travel += car.speed * dt
      const travel = (car.plan.turning += car.speed * dt)
      // From the stop line, follow an eight-metre quarter circle onto
      // the right half of the cross street. Keep the rear live on the rails.
      const arc = Math.max(0, travel - 4.7)
      const angle = Math.min(Math.PI / 2, arc / 8)
      car.s = car.plan.s + car.dir * (-11 + Math.min(travel, 4.7) + 8 * Math.sin(angle))
      car.offset = 1.6 - 8 * (1 - Math.cos(angle)) - Math.max(0, arc - 4 * Math.PI)
      car.steer = angle
      if (angle === Math.PI / 2) car.indicator = 0
      if (travel > 70) this.turning.splice(i, 1)
    }
  }

  // A strike is latched while a driver already alongside finishes passing.
  // Following traffic waits outside the merge until the Waymo is rolling.
  clearWaymo(dt) {
    for (const car of this.doubles) {
      if (car.response == null || (car.response -= dt) > 0) continue
      if (
        this.cars.some(
          (c) => Math.abs(c.s - car.s) < 19.99 || (c.plan?.committed && c.plan.obstacle === car),
        )
      )
        continue
      const i = this.cars.findIndex((c) => (c.s - car.s) * this.dir < 0)
      car.clearing = car.s
      this.cars.splice(i < 0 ? this.cars.length : i, 0, car)
      this.doubles.splice(this.doubles.indexOf(car), 1)
      break
    }
  }

  departures(dt, run) {
    for (const car of this.waiting) {
      const ahead = (car.s - run.s) * run.direction
      if (
        !car.indicator &&
        run.started &&
        ahead > 11 &&
        ahead < (run.direction === this.dir ? (car.trigger ?? 30) : 46)
      ) {
        car.indicator = -1
        car.braking = true
      }
      if (!car.indicator || (car.delay -= dt) > 0) continue
      const index = this.cars.findIndex((other) => (other.s - car.s) * this.dir < 0)
      const follower = this.cars[index],
        leader = index < 0 ? this.cars.at(-1) : this.cars[index - 1]
      if (follower && Math.abs(follower.s - car.s) < 9 + follower.speed * 2.6) continue
      if (leader && Math.abs(leader.s - car.s) < 17) continue
      const gap = (car.s - run.s) * this.dir
      if (run.branch === this.dir && gap > -26 && gap < 14) continue
      if (
        follower?.plan?.committed &&
        follower.plan.obstacle &&
        (follower.plan.s - car.s) * this.dir > 0
      )
        continue
      car.joinRails = car.delivery && run.branch === this.dir && run.direction === this.dir && gap >= 14
      car.departure = car.s
      this.cars.splice(index < 0 ? this.cars.length : index, 0, car)
      this.waiting.splice(this.waiting.indexOf(car), 1)
      break
    }
  }

  update(dt, run, other, opposite) {
    const { dir, cars, doubles, signals } = this
    this.driveTurns(dt)
    if (run.branch === dir) this.approach(run)
    this.clearWaymo(dt)
    this.departures(dt, run)
    const start = dir > 0 ? this.low : this.high
    const finish = dir > 0 ? this.high : this.low
    if (cars.length && (cars[0].s - finish) * dir >= 0) cars.shift()
    if ((this.delay -= dt) <= 0 && (!cars.length || Math.abs(cars.at(-1).s - start) > 26)) {
      cars.push(vehicle(start, dir, this.serial++, 7))
      this.delay = 6 + this.random() * 8
    }
    // Sweep from the rear to find the next signal and obstruction for
    // every driver without scanning all intersections per car.
    let j = 0,
      k = 0
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i]
      while (signals[j] && (signals[j].block.d - car.s) * dir < -8) j++
      while (doubles[k] && (doubles[k].s - car.s) * dir < -20) k++
      const light = signals[j],
        obstruction = doubles[k],
        leader = cars[i - 1]
      let target = car.cruise,
        room = Infinity
      if (leader) {
        const gap = (leader.s - car.s) * dir - 6.8
        room = gap
        target = Math.min(
          target,
          Math.sqrt(Math.max(0, leader.speed ** 2 + 5 * (gap - 0.8 * car.speed))),
        )
      }
      if (light && light.light !== 'green') {
        const enter = dir > 0 && light.block.d === this.ellis
        const distance = (light.block.d - car.s) * dir - (enter ? 4 : 11)
        // A car already beyond the decision point clears the crossing.
        if (distance >= -0.01 && (light.light === 'red' || distance >= car.speed ** 2 / 8))
          room = Math.min(room, distance)
      }
      // Only the first driver in the queue may commit to passing. A
      // follower waiting for the leader must never hold the Waymo in place.
      if (
        this.pendingPass &&
        this.pendingPass.obstacle === obstruction &&
        !car.plan &&
        !car.delivery &&
        car.kind !== 3 &&
        car.departure == null &&
        (!leader || (leader.s - obstruction.s) * dir > 0)
      ) {
        const d = (obstruction.s - car.s) * dir
        const gap = (car.s - run.s) * dir
        if (d >= 20 && d <= 38 && gap >= 13 && gap <= 40 && obstruction.response == null) {
          car.plan = this.pendingPass
          this.pendingPass = null
          car.prefersTrack = false
        }
      }
      if (car.plan) {
        room = Math.min(room, this.maneuver(car, run, opposite, other, dt))
        if (car.plan?.committed) {
          if (car.plan.obstacle) {
            if ((car.plan.s - car.s) * dir < 19) target = Math.min(target, 3.7)
          } else target = Math.min(target, 5.2)
        }
      }
      if (obstruction) {
        const d = (obstruction.s - car.s) * dir
        if (d >= 20 && d < 48 && !(car.plan?.committed && car.plan.obstacle === obstruction)) {
          // Wait in the outer lane until there is space to borrow the rails.
          const tram = dir === run.branch ? run.s : other
          const gap = (obstruction.s - tram) * dir
          if (obstruction.response != null || (tram != null && gap > -15 && gap < 48))
            room = Math.min(room, d - 20)
        }
      }
      if (
        (this.ellis && Math.abs(car.s - this.ellis) < 18) ||
        (this.terminal && Math.abs(car.s - this.terminal) < 18)
      )
        target = Math.min(target, 4.6)
      const desired = Math.min(target, Math.sqrt(Math.max(0, 6 * room)))
      car.braking = desired < car.speed - 0.1 || desired < 0.15
      car.speed += clamp(desired - car.speed, -4 * dt, 2.1 * dt)
      const move = Math.max(0, Math.min(room, car.speed * dt))
      car.s += dir * move
      car.travel += move
      const ahead = (car.s - run.s) * dir
      const passing = obstruction && (obstruction.s - car.s) * dir < 44
      const shared =
        run.direction === dir &&
        run.branch === dir &&
        !this.practice &&
        (car.prefersTrack || (car.delivery && car.joinRails && car.travel < 34)) &&
        (ahead > 16 || car.railBlend > 0) &&
        !passing &&
        (!this.ellis || car.s > this.ellis + 32) &&
        (!this.terminal || car.s < this.terminal - 39)
      steer(car, obstruction, shared, move)
      if (car.plan?.turning != null) {
        cars.splice(i, 1)
        this.turning.push(car)
      }
    }
  }
}

// Follow the cross streets at Ellis and the waterfront to keep vehicles
// off both rotating decks. Each right turn has a six-metre radius.
export function streetPose(line, car) {
  const { dir, s, offset } = car
  let along = s,
    lateral = offset,
    steer = car.steer
  const atMarket = line.track.market && s < line.blocks[1].d + 10
  if (atMarket || (line.track.terminal && s > line.roadEnd - 10)) {
    const sign = atMarket ? -1 : 1
    const corner = atMarket ? line.blocks[1].d + 10 : line.roadEnd - 10
    const distance = (s - corner) * sign
    const angle = Math.min(Math.PI / 2, distance / 6)
    along = corner + sign * 6 * Math.sin(angle)
    lateral += 6 * (1 - Math.cos(angle)) + Math.max(0, distance - 3 * Math.PI)
    steer -= dir * sign * angle
  }
  // At Beach only the rails curve into the park. Cars stay on the street grid.
  if (line.roadEnd < line.end && along > line.roadEnd - 16) {
    const p = line.at(line.roadEnd - 16, middle + lateral * dir)
    const distance = along - (line.roadEnd - 16)
    p.x += Math.sin(p.a) * distance
    p.z -= Math.cos(p.a) * distance
    return { ...p, steer }
  }
  const p = line.at(along, middle + lateral * dir)
  if (along < 0) p.z -= along
  return { ...p, steer }
}

export class StreetTraffic {
  constructor(line, signals, branch, random = Math.random) {
    this.lanes = [1, -1].map((dir) => new Lane(line, dir, signals, random))
    this.setBranch(branch)
    this.clock = 0
    this.warning = ''
  }
  setBranch(branch) {
    // Vehicles on the opposing side leave clearance for passing service.
    this.responding = null
    this.active = this.lanes.find((l) => l.dir === branch)
    for (const l of this.lanes)
      for (const car of l.doubles) car.offset = l === this.active ? blocked : lane
  }
  ahead(run) {
    if (this.responding?.clearing != null) {
      const car = this.responding
      return { car, distance: (car.s - run.s) * run.direction, called: true, moving: true }
    }
    for (const car of this.active.doubles) {
      const distance = (car.s - run.s) * run.direction
      if (distance >= 0 && distance <= 50) return { car, distance, called: car.response != null }
    }
  }
  ring(run) {
    const target = this.ahead(run)
    if (target && !target.called) {
      target.car.response = 0.85
      this.responding = target.car
    }
  }
  update(dt, run, rail) {
    this.clock += dt
    this.warning = ''
    this.lead = null
    if (this.responding?.travel >= 6) this.responding = null
    const other = passingPosition(run)
    for (const lane of this.lanes) {
      lane.update(dt, run, other, this.lanes[lane.dir === 1 ? 1 : 0])
      if (run.branch !== lane.dir) continue
      for (const car of lane.doubles) {
        if (Math.abs(car.s - run.s) < 6.3) return 'waymo'
      }
      for (const car of lane.waiting) {
        const gap = (car.s - run.s) * run.direction
        if (car.delivery && car.indicator && gap > 0 && gap < 34) this.warning = 'DoorDash rider at curb'
      }
      for (const group of [lane.cars, lane.turning])
        for (const car of group) {
          const gap = (car.s - run.s) * run.direction
          if (Math.abs(gap) > 46) continue
          if (car.delivery && car.departure != null && gap > 0)
            this.warning = 'DoorDash rider pulling out'
          if (car.offset >= 4.17) continue
          const clearance = Math.abs(middle + car.dir * car.offset - rail)
          const length = car.delivery ? 5.05 : 6.15
          const reach =
            (car.delivery ? 1.63 : 2.18) + (car.delivery ? 0.8 : 1.8) * Math.abs(Math.sin(car.steer))
          if (Math.abs(gap) < length && clearance < reach) {
            if (car.plan?.committed) return car.plan.obstacle ? 'overtake' : 'left'
            if (car.delivery) return 'delivery'
            if (car.clearing != null) return 'waymo'
            if (car.departure != null) return 'pullout'
            return car.railBlend > 0 ? 'following' : 'overtake'
          }
          if (gap <= 0 || clearance > reach + 0.2 || gap > 32) continue
          if (this.lead && gap - length >= this.lead.distance) continue
          if (car.plan?.committed)
            this.warning = car.plan.obstacle ? 'Car passing a Waymo' : 'Car turning left'
          else if (car.clearing != null) this.warning = 'Waymo clearing the track'
          else if (car.delivery)
            this.warning = car.departure != null ? 'DoorDash rider pulling out' : 'Moped on the tracks'
          else if (car.departure != null) this.warning = 'Car pulling out'
          else if (car.railBlend > 0)
            this.warning = car.braking ? 'Car braking ahead' : 'Car on the tracks'
          else this.warning = 'Car passing a Waymo'
          if (clearance < reach) this.lead = { car, distance: gap - length }
        }
    }
  }
}
