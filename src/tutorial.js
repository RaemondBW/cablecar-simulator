import { controls } from './simulation.js'

// The lesson pauses the street at each handoff. The levers still move while
// stopped, so a learner can practise a partial pull and try again.
const lessons = [
  [
    'bell',
    1,
    'Ring the bell twice',
    'Snap the hanging rope on the right down twice, lifting between pulls. Or tap B twice or ×2.',
    'KeyB',
  ],
  [
    'pull',
    2,
    'Take the cable',
    'Drag the center lever down a little and hold. Try 25% first, then pull farther to squeeze the cable. W builds grip too.',
    'KeyW',
  ],
  [
    'ride',
    3,
    'Feel the cable take hold',
    'A light grip can slip downhill. Pull farther until the cable holds you at 9.5 mph. Hold until “Stop requested” appears.',
    'KeyW',
  ],
  [
    'warn',
    4,
    'Sound your gong',
    'A passenger requested Chestnut Street. Pull the rope or tap B to warn people ahead. You can let go while the lesson is paused.',
    'KeyB',
  ],
  [
    'approach',
    5,
    'Approach Chestnut Street',
    'Pull the center lever down again or hold W. Keep holding until the brake cue.',
    'KeyW',
  ],
  [
    'release',
    6,
    'Let go of the grip',
    'Release the mouse or W. The jaws open and the moving cable slides freely through them.',
  ],
  [
    'track',
    6,
    'Pull the track brake',
    'Pull the right lever about halfway and hold, or hold Shift + D. Pulling too hard jolts the riders.',
    'KeyD',
  ],
  [
    'foot',
    7,
    'Finish the stop',
    'Ease the right lever forward and release. Hold Foot brake or Space to stop smoothly.',
    'Space',
  ],
  [
    'boarding',
    7,
    'Passengers boarding',
    'Release the foot brake. Wait for “Clear to depart” on screen.',
  ],
  [
    'complete',
    7,
    'First stop complete',
    'Continue to Hyde & Beach. Turn the car there, then drive through Union Square to the Powell & Market turntable.',
  ],
].map(([id, number, title, text, key]) => ({ id, number, title, text, key }))

export class FirstDrive {
  index = 0
  strikes = 0
  slipping = false
  get lesson() {
    return lessons[this.index]
  }
  get stage() {
    return this.lesson.id
  }
  get complete() {
    return this.stage === 'complete'
  }
  strike() {
    if (this.stage === 'bell') {
      if (++this.strikes === 2) this.index++
    } else if (this.stage === 'warn') this.index++
  }
  waiting(keys) {
    switch (this.lesson.key) {
      case 'KeyW':
        return !(keys.grip ?? keys.KeyW) || this.slipping
      case 'KeyD':
        return !(keys.track ?? keys.KeyD)
      case 'Space':
        return !keys.Space
      default:
        return this.stage !== 'boarding'
    }
  }
  update(dt, run, keys) {
    const input = controls()
    if (this.lesson.key === 'KeyW' || this.stage === 'release') {
      input.grip = keys.grip
      input.KeyW = keys.KeyW
    }
    if (this.lesson.key === 'KeyD') {
      input.track = keys.track
      input.KeyD = keys.KeyD
    }
    if (this.lesson.key === 'Space') input.Space = keys.Space
    // Pause only for a handoff or a slipping downhill start. A light pull
    // still moves the car. Let the learner add pressure before running away.
    this.slipping = this.lesson.key === 'KeyW' && run.speed > 9 && run.grip < 0.68 && run.grade < -0.1
    if (this.waiting(keys)) {
      if (this.stage === 'release' && !(input.grip ?? input.KeyW)) this.index++
      run.ride.step(dt, 0, 0, false)
      run.levers(dt, input)
      return
    }
    run.update(dt, input)
    if (
      (this.stage === 'pull' && run.v > 0.15) ||
      (this.stage === 'ride' && run.warned) ||
      (this.stage === 'approach' && run.remaining <= 8) ||
      (this.stage === 'track' && (run.remaining <= 5 || run.boarding)) ||
      (this.stage === 'foot' && run.boarding) ||
      (this.stage === 'boarding' && !run.boarding)
    )
      this.index++
  }
}
