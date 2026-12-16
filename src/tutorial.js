import { controls } from './simulation.js'

const levers = [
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
    id: 'slot',
    key: 'KeyE',
    title: 'Emergency brake',
    text: 'A full pull on the red lever drives a wedge into the cable slot. During a drive, this ends your run. Try it safely here.',
    shortcut: 'Press E for an emergency stop',
  },
]

export class LeverGuide {
  index = 0
  get lesson() {
    return levers[this.index]
  }
  get stage() {
    return this.lesson.id
  }
  get count() {
    return levers.length
  }
  get last() {
    return this.index === this.count - 1
  }
  // Use the actual lever travel and ratchet sounds, with the street frozen.
  // The red handle is a visual preview and never calls Run.emergency().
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
    run.parked = false
    run.levers(dt, input)
  }
}
