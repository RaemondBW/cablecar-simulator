import { smoothBonus } from './ride.js'
import { controls } from './simulation.js'

const lessons = [
  {
    id: 'sound',
    key: 'KeyB',
    title: 'Turn up your volume',
    text: 'Ring the bell to check your sound. As you drive, listen for the grip slipping, the brakes squealing and passengers reacting to hard stops.',
  },
  {
    id: 'grip',
    key: 'KeyW',
    title: 'Grip lever',
    text: 'Pull the center lever down to close the jaws around the moving cable. A light pull can slip. A firm grip holds 9.5 mph. Let go to coast.',
    shortcut: 'Hold W to pull',
  },
  {
    id: 'track',
    key: 'KeyD',
    title: 'Track brake',
    text: 'Release the grip, then pull the right lever down. Wooden blocks press against the rails. Pull farther to brake harder. Ease off to avoid a jolt.',
    shortcut: 'Hold D to brake',
  },
  {
    id: 'foot',
    key: 'Space',
    title: 'Foot brake',
    text: `Hold the pedal to slow the wheels. Use both brakes on steep hills. As the street levels out, ease off the lever and finish on the pedal for a smooth stop (+${smoothBonus}).`,
    shortcut: 'Hold Space to brake',
  },
]

export class LeverGuide {
  index = 0
  bellTested = false
  get lesson() {
    return lessons[this.index]
  }
  get stage() {
    return this.lesson.id
  }
  get count() {
    return lessons.length
  }
  get last() {
    return this.index === this.count - 1
  }
  // Preview one control at a time with the street frozen.
  update(dt, run, keys) {
    const input = controls()
    if (this.stage === 'grip') {
      input.grip = keys.grip
      input.KeyW = keys.KeyW
    }
    if (this.stage === 'track') {
      input.track = keys.track
      input.KeyD = keys.KeyD
    }
    if (this.stage === 'foot') input.Space = keys.Space
    run.parked = false
    run.levers(dt, input)
  }
}
