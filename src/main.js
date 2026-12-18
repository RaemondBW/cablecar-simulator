import { clock, punctualityBonus, tolerance } from './schedule.js'
import { Turntable, RimStroke } from './turntable.js'
import { BellPull } from './bell.js'
import { complaints, smoothBonus } from './ride.js'
import { scoreboard, scoreBreakdown, pointsLost } from './scoreboard.js'
import { LeverGuide } from './tutorial.js'
import { gripDemo, inspection, incident } from './guide.js'
import './style.css'
import {
  createIcons,
  Hand,
  ChevronDown,
  MapPin,
  Pause,
  BookOpen,
  BellRing,
  Trophy,
  Volume2,
  VolumeX,
  MoveDownRight,
  X,
  Play,
  Route,
  RotateCcw,
  Lightbulb,
  UsersRound,
  TramFront,
  MoveUpRight,
  ArrowRight,
} from 'lucide'
import { buildLine, routes, clamp } from './lines.js'
import { Run, controls } from './simulation.js'
import { view } from './view.js'
import { Sound } from './sound.js'

const $ = (s) => document.querySelector(s)
const icons = () =>
  createIcons({
    icons: {
      Hand,
      ChevronDown,
      MapPin,
      Pause,
      BookOpen,
      BellRing,
      Trophy,
      Volume2,
      VolumeX,
      MoveDownRight,
      X,
      Play,
      Route,
      RotateCcw,
      Lightbulb,
      UsersRound,
      TramFront,
      MoveUpRight,
      ArrowRight,
    },
  })
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const pull = new BellPull(),
  pedals = new Set(),
  sound = new Sound(),
  dialog = $('#dialog'),
  canvas = $('#view')
let overlook,
  turn,
  tutorial,
  savedRide,
  lessonStamp = '',
  emergencyPull = 0
const mobile = matchMedia('(pointer: coarse), (max-width: 650px)')
const STORAGE = 'sf-first-drive-v1'
function firstVisit() {
  try {
    return !localStorage.getItem(STORAGE)
  } catch {
    return true
  }
}
function remember() {
  try {
    localStorage.setItem(STORAGE, 'seen')
  } catch {}
}
let game,
  run,
  lineIndex = 0,
  keys = controls(),
  hits = 0,
  lastStrike,
  toastTimer,
  passengerTimer,
  hoverLever,
  yaw = 0,
  pitch = 0,
  tip = '',
  gradeIcon = '',
  paused = false
function say(msg, duration = 2500) {
  clearTimeout(toastTimer)
  $('#toast').textContent = msg
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), duration)
}
function passenger(index) {
  clearTimeout(passengerTimer)
  const el = $('#passenger')
  el.hidden = index == null
  if (el.hidden) return
  el.querySelector('small').textContent = 'Passenger · Rough stop'
  el.querySelector('span').textContent = '“' + complaints[index] + '”'
  passengerTimer = setTimeout(() => passenger(), 3200)
}
function event(name, points, strength) {
  sound.event(name, points, strength)
  if (name === 'complaint') passenger(points)
  if (name === 'crash' || name === 'launch') {
    resetKeys()
    say(
      (run.crash.cause === 'traffic'
        ? 'Collision · '
        : run.crash.backwards
          ? 'Rollback derailment · '
          : 'Derailment · ') +
        run.crash.speed.toFixed(1) +
        ' mph',
      2100,
    )
  }
  if (name === 'push')
    say(
      'Crew pushing · ' +
        (run.zone.pickup == null ? 'Coast to the terminus' : 'Coast to ' + run.zone.location),
    )
  if (name === 'clear') say('Clear to depart')
  if (name === 'request') say('Stop requested · ' + (run.next.landmark ?? run.next.name))
  if (name === 'stop') {
    const result = run.schedule?.history.at(-1)
    const smooth = result?.score.smoothBonus
    const timing = result?.score.timeBonus ? 'On time +' + result.score.timeBonus : result?.status
    say([smooth ? 'Smooth stop +' + smooth : 'Boarding', timing].filter(Boolean).join(' · '), 3150)
  }
  if (name === 'missed') say('Stop missed · ' + run.next.name)
  if (name === 'pickup') say('Cable pickup · Pull the grip')
  if (name === 'missedPickup') say('Missed pickup · Stop for the crew')
  if (name === 'forced') say('Forced release · Check grip and cable', 3600)
  if (name === 'lineStop') {
    resetKeys()
    say('Equipment fault · Crew stopping the car')
  }
}
function start(i, training = false, direction = 1) {
  if (training && !tutorial && run && !run.ended && !run.crash) savedRide = { run, lineIndex }
  if (!training) {
    if (tutorial) remember()
    savedRide = undefined
  }
  sound.cancelGongs()
  tutorial = training ? new LeverGuide() : null
  lessonStamp = ''
  lineIndex = i
  run = new Run(buildLine(routes[i]), event, direction)
  if (training) {
    run.schedule = null
    run.track = 0
  }
  $('#lineName').textContent = routes[i].name
  $('#direction').textContent = 'To ' + (direction > 0 ? routes[i].destination : run.terminal)
  yaw = pitch = 0
  say('')
  passenger()
  resume()
}
function exitLesson() {
  remember()
  if (!savedRide) {
    start(0)
    return
  }
  tutorial = null
  run = savedRide.run
  lineIndex = savedRide.lineIndex
  $('#lineName').textContent = routes[lineIndex].name
  $('#direction').textContent =
    'To ' + (run.direction < 0 ? run.line.route.from : routes[lineIndex].destination)
  savedRide = undefined
  sound.cancelGongs()
  resetKeys()
  say('')
  passenger()
  lessonStamp = ''
  hud()
}
const leverFor = { KeyW: 'grip', KeyD: 'track' }
const groups = [
  ['Pull grip', ['KeyW', 'W', 'Drag up here or pull the center lever down']],
  ['Track brake', ['KeyD', 'D', 'Drag up here or pull the right lever down']],
  ['Foot brake', ['Space', 'Space', 'Hold wheel brake']],
  ['Bell', ['KeyB', 'B', 'Ring gong'], ['Double', '×2', 'Double ring (Shift + B)']],
]
for (const [label, ...buttons] of groups) {
  const div = document.createElement('div')
  div.className = 'control'
  div.dataset.control = buttons[0][0]
  for (const [code, key, title] of buttons) {
    const b = document.createElement('button')
    b.dataset.key = code
    b.innerHTML = '<kbd>' + key + '</kbd>'
    if (code === 'Space') b.innerHTML += '<span class="thumb"><i></i>Foot brake</span>'
    b.title = title
    b.setAttribute('aria-label', title)
    b.onpointerdown = (e) => {
      e.preventDefault()
      if (code === 'Space') {
        if (game && !paused) beginDrag(e, code)
        return
      }
      if (leverFor[code]) {
        if (game && !paused) beginDrag(e, leverFor[code], true)
        return
      }
      b.setPointerCapture(e.pointerId)
      press(code)
    }
    b.onlostpointercapture = (e) => (leverFor[code] || code === 'Space' ? endDrag(e) : release(code))
    if (leverFor[code]) {
      b.style.cursor = 'ns-resize'
      b.onpointermove = (e) => {
        if (drags.has(e.pointerId)) moveDrag(e)
      }
    }
    b.onclick = (e) => {
      if (e.detail === 0 && !e.pointerType) {
        press(code)
        setTimeout(() => release(code), 210)
      }
    }
    div.append(b)
  }
  const text = document.createElement('span')
  text.textContent = label
  div.append(text)
  $('#keys').append(div)
}
const buttonFor = (code) => document.querySelector('[data-key="' + code + '"]')
function ring(count = 1, strength) {
  if (pull.practice) sound.ring(count, strength)
  else run.bell(count, strength)
}
function press(code, half = false) {
  if (paused || !game || ((run.crash || run.fault) && !pull.practice)) return
  if (pull.practice && code !== 'KeyB' && code !== 'Double') return
  if (code === 'Space') pedals.add('key')
  if (code in keys) keys[code] = half && leverFor[code] ? 0.5 : 1
  buttonFor(code)?.classList.add('on')
  if (code === 'KeyB' || code === 'Double') ring(code === 'Double' ? 2 : 1)
  if (tutorial) return
  // Catch brief parking brake releases even between two animation frames.
  if (code === 'KeyA' && !run.boarding) run.parked = false
  if (code === 'KeyX') run.drop()
  if (code === 'KeyE') run.emergency()
  if (code === 'KeyP') run.pushOff(keys)
  if (code === 'KeyR' && !run.drifting) run.crewAssist()
}
function release(code, id = 'key') {
  if (code === 'Space') {
    pedals.delete(id)
    if (pedals.size) return
  }
  if (code in keys) keys[code] = 0
  buttonFor(code)?.classList.remove('on')
}
function resetKeys() {
  keys = controls()
  drags.clear()
  pedals.clear()
  pull.reset()
  hoverLever = undefined
  emergencyPull = 0
  canvas.style.cursor = ''
  yaw = pitch = 0
  document.querySelectorAll('.on').forEach((o) => o.classList.remove('on'))
}
function soundPlaying() {
  return sound.enabled && sound.ctx?.state === 'running'
}
function soundIcon() {
  const playing = soundPlaying()
  const button = $('#sound')
  button.innerHTML = icon(playing ? 'volume-2' : 'volume-x')
  button.setAttribute('aria-label', playing ? 'Mute sound' : 'Enable sound')
  button.title = playing ? 'Mute sound (M)' : 'Enable sound (M)'
  icons()
  if (tutorial?.stage === 'sound') updateSoundCheck()
}
let unlockTap = false
function setSound(enabled) {
  sound.enabled = enabled
  unlockTap = false
  if (sound.enabled) sound.start()
  if (sound.ctx) sound.ctx.onstatechange = soundIcon
  soundIcon()
}
function mute() {
  setSound(unlockTap || !soundPlaying())
}
// A touch pointerdown can precede browser activation. Retry on touchend
// and on later gestures after an iOS audio interruption or a tab switch.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'])
  window.addEventListener(
    type,
    (e) => {
      if (e.target.closest?.('#playMuted')) return
      if (type === 'pointerdown')
        unlockTap = !!e.target.closest?.('#sound') && sound.ctx?.state !== 'running'
      if (sound.enabled && sound.ctx?.state !== 'running') {
        sound.start()
        if (sound.ctx) sound.ctx.onstatechange = soundIcon
      }
    },
    { capture: true, passive: true },
  )
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  if (overlook) {
    if (e.code === 'Escape') showOverlook(null)
    else if (e.code === 'KeyM') mute()
    return
  }
  if (turn) {
    if (e.code === 'Escape') leaveTable()
    else if (e.code === 'KeyM') mute()
    else if (e.code === 'KeyP') {
      if (turn.phase === 'done') driveBack()
      else turn.shove(1)
    }
    return
  }
  if (e.code === 'Escape') {
    e.preventDefault()
    if (pull.practice) bellPractice(false)
    else paused ? resume() : menu('pause')
    return
  }
  if (e.code === 'KeyG' && !paused && !pull.practice && !tutorial && game) {
    menu('equipment')
    return
  }
  if (e.code === 'KeyH') {
    if (!pull.practice) paused ? resume() : menu('help')
    return
  }
  if (e.code === 'KeyM') {
    mute()
    return
  }
  if (paused || !game) return
  if (e.code === 'Space') e.preventDefault()
  if (e.key === 'Shift') for (const code in leverFor) if (keys[code]) keys[code] = 0.5
  press(e.code === 'KeyB' && e.shiftKey ? 'Double' : e.code, e.shiftKey)
})
window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift' && !e.shiftKey) for (const code in leverFor) if (keys[code]) keys[code] = 1
  release(e.code)
  if (e.code === 'KeyB') release('Double')
})
window.addEventListener('blur', () => {
  if (turn) return
  resetKeys()
  if (game && run.started && !paused && !pull.practice) menu('pause')
})
const drags = new Map()
canvas.oncontextmenu = (e) => e.preventDefault()
// A second mouse button does not trigger pointerdown during a drag.
canvas.onmousedown = (e) => {
  if (!turn && e.button === 2) {
    press('KeyB')
    setTimeout(() => release('KeyB'), 100)
  }
}
canvas.onpointerdown = (e) => {
  if (!game || paused || turn) return
  let key = game.hit(e.clientX, e.clientY)
  // Give the exposed metal handles at least a finger-width target on small screens.
  if (!key && mobile.matches && !pull.practice && !pitch && !yaw) {
    let nearest = 26
    for (const [code, lever] of Object.entries(leverFor)) {
      const [x, y] = game.handle(code)
      const dx = Math.abs(e.clientX - x)
      if (dx < nearest && e.clientY >= y - 8 && e.clientY <= y + Math.min(135, innerHeight * 0.18)) {
        key = lever
        nearest = dx
      }
    }
  }
  if (pull.practice && key !== 'KeyB') return
  if (e.button !== 0) return
  if (tutorial && key === 'KeyE') return
  beginDrag(e, key)
}
function beginDrag(e, key, shortcut = false) {
  if (!pull.practice && (run.crash || run.ended)) return
  e.currentTarget.setPointerCapture(e.pointerId)
  if (key === 'KeyB')
    pull.grab(
      e.pointerId,
      e.clientX,
      e.clientY,
      e.timeStamp,
      clamp(innerHeight * (pull.practice ? 0.09 : 0.078), 38, 88),
    )
  if (key === 'Space') {
    pedals.add(e.pointerId)
    keys.Space = 1
    buttonFor('Space').classList.add('on')
  }
  drags.set(e.pointerId, { x: e.clientX, y: e.clientY, key, shortcut, initial: run[key] || 0 })
  hoverLever = undefined
  canvas.style.cursor = 'grabbing'
}
canvas.onpointerleave = () => {
  hoverLever = undefined
}
canvas.onpointermove = moveDrag
function moveDrag(e) {
  if (!game || paused || turn) return
  const drag = drags.get(e.pointerId)
  if (!drag) {
    const hit = game.hit(e.clientX, e.clientY)
    hoverLever = hit
    canvas.style.cursor =
      hit === 'KeyB' ? 'grab' : hit === 'Space' ? 'pointer' : hit ? 'ns-resize' : 'grab'
    return
  }
  const dx = e.clientX - drag.x,
    dy = (e.clientY - drag.y) * (drag.shortcut ? -1 : 1)
  if (drag.key === 'Space') return
  if (drag.key === 'KeyB') {
    const samples = e.getCoalescedEvents?.()
    for (const point of samples?.length ? samples : [e]) {
      const force = pull.move(e.pointerId, point.clientX, point.clientY, point.timeStamp)
      if (force) ring(1, force)
    }
    return
  }
  if (!drag.key) {
    yaw = clamp((dx / innerWidth) * 3.65, -1.67, 1.67)
    pitch = clamp((-dy / innerHeight) * 1.1, -0.7, 0.49)
    return
  }
  if (run.boarding || run.ended || run.slot) return
  if (drag.key === 'KeyE') {
    emergencyPull = clamp(dy / Math.min(105, innerHeight * 0.12))
    if (!tutorial && emergencyPull === 1) run.emergency()
    return
  }
  if (drag.key === 'grip' && run.dropped) return
  if (Math.abs(dy) < 3 && !drag.moved) return
  drag.moved = true
  const distance = Math.min(116, innerHeight * 0.14)
  const value = drag.initial + dy / distance
  if (!tutorial && !drag.shortcut && drag.key === 'grip' && value < -0.55) {
    run.drop()
    return
  }
  keys[drag.key] = clamp(value)
  // Start easing immediately when reversing out of the full-pull stop.
  if (value > 1) {
    drag.initial = 1
    drag.y = e.clientY
  }
}
canvas.onpointerup = endDrag
canvas.onpointercancel = endDrag
canvas.onlostpointercapture = endDrag
function endDrag(e) {
  const drag = drags.get(e.pointerId)
  if (!drag) return
  drags.delete(e.pointerId)
  if (drag.key === 'KeyB') {
    if (e.type === 'pointerup') {
      const stroke = pull.move(e.pointerId, e.clientX, e.clientY, e.timeStamp)
      if (stroke) ring(1, stroke)
    }
    const force = pull.release(e.pointerId, e.timeStamp, e.type !== 'pointerup')
    if (force) ring(1, force)
  } else if (drag.key === 'Space') release('Space', e.pointerId)
  else if (drag.key === 'KeyE') emergencyPull = 0
  else if (drag.key) delete keys[drag.key]
  else yaw = pitch = 0
  canvas.style.cursor = 'grab'
}
function driverName(car) {
  if (car.plan?.committed) return car.plan.obstacle ? 'Passing car' : 'Car turning left'
  return car.delivery ? 'Moped' : 'Car'
}
function advice() {
  const r = run,
    d = r.remaining
  if (r.crash) return ''
  if (r.fault) return 'Cable service suspended · Crew braking'
  if (!r.slot && Math.abs(r.speed) >= 13) return 'Runaway · Hold <b>D</b> + <b>Space</b> now'
  if (emergencyPull > 0) return 'Keep pulling down for an emergency stop'
  if (r.slot) return 'Emergency slot brake applied'
  if (r.boarding) {
    const stop = r.stops[r.index - 1]
    return (r.next ? 'Boarding at ' : 'Unloading at ') + (stop.landmark ?? stop.name)
  }
  if (r.speed < -0.2) return 'Rolling back · Hold <b>D</b> + <b>Space</b>'
  const lead = r.street.lead
  if (lead && lead.distance < 15 && lead.car.speed < Math.max(1, r.v + 0.3)) {
    const who = driverName(lead.car)
    return (
      who +
      (lead.car.plan?.committed ? ' · ' : ' ahead · ') +
      (r.v < 0.1 ? 'Hold until clear' : 'Brake now')
    )
  }
  const waymo = r.street.ahead(r)
  if (lead?.car.plan?.committed && lead.car.plan.obstacle && waymo?.called)
    return 'Car passing the Waymo · Wait for both to clear'
  if (waymo?.moving) return 'Waymo pulling away · Give it room'
  if (waymo && waymo.distance < 20 && r.v > 0.5) return 'Brake now · Wait for the Waymo to move'
  if (waymo && !waymo.called)
    return mobile.matches
      ? 'Tap the hanging bell handle to clear the track'
      : 'Pull the bell handle or press <b>B</b> to clear the track'
  if (waymo) return 'Bell heard · Wait for the Waymo to move'
  const signal = r.signal
  if (signal?.crossing.busCrossing) return 'Muni bus crossing · Wait for green'
  if (signal && signal.crossing.light !== 'green' && signal.distance < 39)
    return r.speed < 0.1 ? 'Hold the brakes until green' : 'Stop before the crosswalk · Use both brakes'
  if (!r.dropped && r.toMarker >= 0 && r.toMarker <= 9)
    return 'Open the grip fully · Drop cable <b>X</b>'
  if (r.pickupReady) return 'Take the cable at rest · Press <b>R</b>'
  if (r.dropped && r.toPickup <= 5 + (r.v * r.v) / 4 && r.v > 0)
    return 'Brake to a full stop for the pickup'
  if (!r.dropped && r.speed > 9.5) return 'Release the grip · Use <b>D</b> + <b>Space</b>'
  if (
    r.equipment.warning === 'Grip slipping at rest' ||
    r.equipment.warning === 'Braking against grip' ||
    r.equipment.warning === 'Brakes fighting grip'
  )
    return 'Release the grip before braking or holding'
  if (r.street.warning) return r.street.warning + ' · Give it room'
  if (r.limit < 9.5 && r.speed > r.limit + 0.2) return 'Half speed · Ease the grip and use the brakes'
  if (r.canPush && (r.foot > 0.01 || keys.KeyD || keys.track > 0))
    return 'Release both brakes before the crew pushes'
  if (r.canPush && Math.abs(r.v) < 0.05) return 'Cable out · Swipe up on Push or tap <b>P</b>'
  if (r.entryMode === 'hill' && r.parked) return 'Tap <b>A</b> to release the brake and roll back'
  if (!r.v && !r.parked && !r.grip && r.grade > 0.08)
    return 'Build grip with <b>W</b> before easing the brakes'
  if (r.drifting && r.speed > 9.5) return 'Use <b>D</b> + <b>Space</b> to control your speed'
  if (r.bend && r.speed > 4.75 && d > 11 && d < 33) return 'Slow to 4.75 mph for the turn'
  if (r.speed > 10.5) return 'Slow down · Hold <b>D</b> and <b>Space</b>'

  if (r.speed > 0.08 && d < (r.dropped ? 10.6 : 10)) {
    // Leave room for the pedal to build pressure. Only suggest easing off
    // when pedal braking alone can stop inside the boarding zone.
    const pedal = 10600 / r.mass + 9.81 * r.grade
    const releaseTime = r.grip / 1.65
    if (pedal > 0 && r.v * (0.25 + releaseTime) + r.v ** 2 / (2 * pedal) < d + 4) {
      if (r.grip > 0.01) return 'Release the grip · Finish on the pedal'
      return r.track > 0.1
        ? 'Ease off the lever · Hold <b>Space</b>'
        : 'Hold <b>Space</b> for a smooth stop'
    }
    return r.grip > 0.01
      ? 'Let go of the grip and hold <b>D</b> to brake'
      : 'Use both brakes · Hold <b>D</b> + <b>Space</b>'
  }
  if (r.dropped) {
    if (d < 38 && r.speed > 2 && !r.rang) return 'Press <b>B</b> to warn the stop'
    if (r.drifting)
      return r.zone.pickup == null
        ? 'Cable out · Coast to the terminus'
        : 'Cable out · Coast to ' + r.zone.location + ' and brake at stops'
    return Math.abs(r.speed) > 0.05
      ? 'Brake to a stop to recover the cable'
      : 'Press <b>R</b> for a crew cable pickup'
  }
  if (r.toMarker < 26 && r.toMarker > 0) return 'Let-go ahead · Prepare to open the jaws'
  if (d < 23 && r.speed > 2) return 'Hold the grip until the brake cue'
  if (d < 38 && r.speed > 2 && !r.rang) return 'Tap <b>B</b> to warn people ahead'
  if (r.track > 0 && !r.parked && !r.grip && r.v > 0) return 'Ease the lever forward for a smoother stop'
  if (!r.grip) return 'Pull the center lever down or hold <b>W</b>'
  if (r.grip >= r.equipment.travel - 0.01 && !r.locked && r.equipment.adjustment !== 1)
    return 'Stop and check grip adjustment'
  if (!r.locked && r.grip < 0.99)
    return r.speed > 9.5 ? 'Release the grip and use the brakes' : 'Build pressure gradually'
  if (!r.locked) return 'Keep holding until the grip locks'
  return 'Keep holding the grip · 9.5 mph'
}
function touchAdvice(text) {
  if (text.includes('<b>B</b>')) return 'Tap the bell handle to warn the stop'
  if (text.includes('<b>W</b>'))
    return run.grade > 0.08 && !run.parked
      ? 'Pull the grip before easing the brakes'
      : 'Pull the center lever down and hold'
  if (text.includes('<b>D</b>'))
    return text.includes('<b>Space</b>')
      ? run.grip
        ? 'Release grip · Use both brakes'
        : 'Pull the right lever and hold Foot brake'
      : 'Release the grip and pull the right lever'
  if (text.includes('<b>A</b>')) return 'Tap here to release the brake and roll back'
  if (text.includes('<b>P</b>')) return 'Cable out · Swipe up on Push or tap here'
  if (text.includes('<b>X</b>')) return 'Tap to drop the cable before the marker'
  if (text.includes('<b>R</b>')) return 'Tap here for a cable pickup'
  return text.replaceAll('<b>Space</b>', '<b>Foot brake</b>')
}
function updateSoundCheck() {
  const test = $('#testBell')
  if (!test) return
  const playing = soundPlaying()
  if (!playing) tutorial.bellTested = false
  const tested = tutorial.bellTested
  $('#lesson h3').textContent = tested ? 'Did you hear the bell?' : tutorial.lesson.title
  $('#lesson p').textContent = tested
    ? 'If it was quiet, turn up your media volume and ring again. Use the highlighted speaker to mute or restore sound.'
    : tutorial.lesson.text
  test.querySelector('span').textContent = tested
    ? 'Ring again'
    : playing
      ? 'Ring the bell'
      : 'Enable sound & ring bell'
  test.classList.toggle('continue', !tested)
  $('#continue').hidden = !tested
}
function lessonCard() {
  const el = $('#lesson')
  const status = tutorial ? [mobile.matches, tutorial.stage].join('/') : 'off'
  if (lessonStamp === status) return
  lessonStamp = status
  el.hidden = !tutorial
  document.body.classList.toggle('training', !!tutorial)
  $('#sound').classList.toggle('target', tutorial?.stage === 'sound')
  $('#inspect').classList.toggle('target', tutorial?.stage === 'grip')
  $('#brake')
    .closest('div')
    .classList.toggle('target', tutorial?.stage === 'track')
  document.querySelectorAll('#keys button').forEach((b) => {
    b.classList.toggle('target', b.dataset.key === tutorial?.lesson.key)
  })
  if (!tutorial) {
    el.replaceChildren()
    return
  }
  const { title, text, shortcut } = tutorial.lesson
  const { index, count, last } = tutorial
  const check = tutorial.stage === 'sound'
  el.dataset.stage = tutorial.stage
  const cue = mobile.matches ? (tutorial.stage === 'foot' ? 'Hold Foot brake' : 'Try a pull') : shortcut
  const button = last ? (savedRide ? 'Return to my run' : 'Start driving') : 'Next control →'
  el.innerHTML = `
    <div class="lessonTop"><span>Step ${index + 1} of ${count}</span>
      <button id="skip">Skip tutorial</button>
    </div>
    <div class="lessonMeter">${Array.from({ length: count }, (_, i) => '<i class="' + (i <= index ? 'filled' : '') + '"></i>').join('')}</div>
    <div aria-live="polite"><h3>${title}</h3><p>${text}</p></div>
    ${check ? '' : `<div class="cue">${cue} · Car paused</div>`}
    <div class="lessonNav">
      ${index ? '<button id="lessonBack">Back</button>' : ''}
      ${check ? `<button id="testBell">${icon('bell-ring')}<span></span></button>` : ''}
      <button id="continue" class="continue">${check ? 'I heard it →' : button}</button>
    </div>
    ${check ? '<button id="playMuted">Continue muted</button>' : ''}`
  function changeControl(step) {
    resetKeys()
    run.grip = run.track = run.foot = 0
    tutorial.index = index + step
  }
  $('#skip').onclick = exitLesson
  if (check) {
    updateSoundCheck()
    icons()
    $('#testBell').onclick = async (event) => {
      const button = event.currentTarget
      setSound(true)
      try {
        await sound.ring(1)
        // The first tap may still be resuming the device after the sample loads.
        if (sound.ctx?.state === 'suspended') await new Promise((resolve) => setTimeout(resolve, 800))
        if (soundPlaying()) return
      } catch {
        // Loading or decoding the gong can fail even with a running audio context.
      }
      if (button.isConnected && sound.enabled)
        $('#lesson p').textContent =
          'Sound hasn’t started. Check your browser’s audio settings, then try again or continue muted.'
    }
    $('#playMuted').onclick = () => {
      setSound(false)
      changeControl(1)
    }
  }
  if (index) $('#lessonBack').onclick = () => changeControl(-1)
  $('#continue').onclick = last ? exitLesson : () => changeControl(1)
}
function cableHud(r) {
  const button = $('#cableCue'),
    e = r.equipment
  const ft = (m) => Math.round(m * 3.28084) + ' ft'
  const inspect = $('#inspect')
  inspect.disabled = !!tutorial
  inspect.dataset.warn = e.warning || e.damage[r.rope] > 0.05 ? 'yes' : ''
  let text = '',
    action = ''
  if (!tutorial && !r.fault && !r.crash && !r.boarding && !r.slot) {
    if (!r.dropped && r.toMarker >= 0 && r.toMarker <= 28) {
      if (r.toMarker <= 10) {
        text = 'Drop cable · ' + r.zone.name + ' · ' + ft(r.toMarker)
        action = 'KeyX'
      } else text = 'Let-go ahead · ' + r.zone.name + ' · ' + ft(r.toMarker)
    } else if (r.pickupReady) {
      text = 'Pick up ' + (r.toPickup <= 5 ? r.zone.to : r.rope) + ' cable'
      action = 'KeyR'
    } else if (r.dropped && r.toPickup < 24) {
      text = r.toPickup > 5 ? 'Pickup ahead · ' + ft(r.toPickup) : 'Full stop for pickup'
    } else if (e.warning) {
      text = e.warning
    } else if (r.speed > r.limit + 0.2) {
      text = r.limit < 9.5 ? 'Half speed · 4.75 mph' : 'Above cable speed'
    }
  }
  button.hidden = !text
  button.dataset.action = action
  button.disabled = !action
  button.textContent = text
}
$('#inspect').onclick = () => menu('equipment')
$('#cableCue').onclick = () => {
  const action = $('#cableCue').dataset.action
  if (action) press(action)
}
const updateScore = scoreboard($('#scoreboard'))
$('#scoreboard').onclick = () => menu('score')
function hud() {
  const r = run,
    n = r.next,
    percent = (x) => Math.round(x * 100) + '%'
  document.body.classList.toggle('danger', Math.abs(r.speed) >= 13 && !r.crash && !r.slot)
  document.body.classList.toggle('wreck', !!r.crash)
  document.body.classList.toggle('airborne', r.crash?.jump?.landed === null)
  $('#next').classList.toggle('near', r.remaining < 38)
  $('#next').classList.toggle('inZone', Math.abs(r.remaining) <= 5)
  $('#stop').textContent = n?.name ?? 'Terminus'
  const plan = r.schedule
  updateScore(r)
  $('#schedule').hidden = !plan?.next
  if (plan?.next) {
    const pace = plan.getPace(r.remaining, r.boarding)
    $('#times').textContent = clock(plan.elapsed) + ' / ' + clock(plan.next.due)
    $('#pace').textContent = plan.running ? pace : 'Schedule'
    $('#pace').dataset.state = plan.running ? pace.split(' ').at(-1) : ''
  }
  $('#distance').textContent = Math.round(Math.max(0, r.remaining) * 3.28084) + ' ft'
  $('#pushPad').hidden = !!tutorial || !r.canPush
  const prev = r.index === 1 && r.direction > 0 ? r.line.start : r.stops[r.index - 1].d
  const signal = r.signal,
    waymo = r.street.ahead(r),
    lead = r.street.lead,
    bend = r.bend,
    road = $('#roadCue')
  road.hidden = !!tutorial || !!r.crash || (!signal && !bend && !waymo && !lead && r.speed >= -0.2)
  if (
    !road.hidden &&
    waymo &&
    r.speed >= -0.2 &&
    (!signal || waymo.distance < signal.distance) &&
    !(waymo.called && lead && lead.distance < waymo.distance - 6.3)
  ) {
    const feet = Math.round(Math.max(0, waymo.distance - 6.3) * 3.28)
    road.dataset.light = waymo.distance < 20 ? 'red' : 'amber'
    road.textContent = waymo.moving
      ? 'Waymo clearing the track'
      : (waymo.called ? 'Waymo · Wait' : 'Waymo · Ring bell') + ' · ' + feet + ' ft'
  } else if (
    !road.hidden &&
    lead &&
    r.speed >= -0.2 &&
    (!signal || lead.distance < signal.distance - 13)
  ) {
    const stopped = lead.car.speed < 0.2
    road.dataset.light =
      signal && signal.crossing.light !== 'green' ? signal.crossing.light : stopped ? 'red' : 'amber'
    const light = signal?.crossing.light
    const prefix = light === 'red' ? 'Red · ' : light === 'amber' ? 'Yellow · ' : ''
    road.textContent =
      prefix +
      driverName(lead.car) +
      (stopped ? ' · Stop' : lead.car.plan?.committed ? '' : ' ahead') +
      ' · ' +
      Math.round(Math.max(0, lead.distance) * 3.28) +
      ' ft'
  } else if (!road.hidden) {
    road.dataset.light = r.speed < -0.2 ? 'red' : signal?.crossing.light || ''
    road.textContent =
      r.speed < -0.2
        ? 'Rolling backward'
        : signal
          ? { green: 'Green', amber: 'Yellow', red: 'Red' }[signal.crossing.light] +
            ' · ' +
            signal.crossing.block.name +
            ' · ' +
            Math.round(Math.max(0, signal.distance - 13) * 3.28) +
            ' ft'
          : bend.street === 'Victorian Park'
            ? '↰  Enter Victorian Park'
            : (bend.left ? '↰  Left on ' : '↱  Right on ') + bend.street + ' St'
  }
  $('#progress').style.width = n ? percent(clamp(1 - r.remaining / Math.abs(n.d - prev))) : '100%'
  $('#mph').textContent = (Math.abs(r.speed) < 0.05 ? 0 : r.speed).toFixed(1)
  $('.scale span').style.width = percent(clamp(Math.abs(r.speed) / 15))
  $('#grade').textContent = (r.grade > 0 ? '+' : '') + Math.round(r.grade * 100) + '% grade'
  const g = r.grade < -0.005 ? 'move-down-right' : r.grade > 0.005 ? 'move-up-right' : 'arrow-right'
  if (g !== gradeIcon) {
    $('#speed small svg')?.remove()
    $('#speed small').insertAdjacentHTML('afterbegin', icon(g))
    gradeIcon = g
    icons()
  }
  cableHud(r)
  $('#grip').textContent = r.dropped ? 'Cable out' : percent(r.grip) + (r.locked ? ' · Held' : '')
  $('#brake').textContent = percent(r.track)
  const bars = document.querySelectorAll('#meters .bar span')
  bars[0].style.width = percent(r.grip)
  bars[1].style.width = percent(r.track)
  lessonCard()
  const hint = $('#handleHint')
  const held = [...drags.values()].find((drag) => drag.key === 'grip' || drag.key === 'track')
  const key = tutorial
    ? tutorial.lesson.key
    : Object.keys(leverFor).find((k) => leverFor[k] === (held?.key ?? hoverLever))
  hint.hidden = !['KeyW', 'KeyD', 'Space'].includes(key) || !!pitch || !!yaw
  if (!hint.hidden) {
    const [x, y] = game.handle(key)
    hint.style.left = x + 'px'
    hint.style.top = y - 7 + 'px'
    if (key === 'Space') {
      hint.textContent = 'Foot brake · ' + (r.foot ? percent(r.foot) : 'Hold')
    } else {
      const action = held?.shortcut ? 'Drag ↑' : 'Drag ↓'
      hint.textContent =
        (key === 'KeyW' ? 'Grip' : 'Brake') +
        ' · ' +
        (held?.moved || keys[key] ? percent(r[leverFor[key]]) : action)
    }
  }
  const viewpoint =
    !tutorial &&
    !pull.practice &&
    r.parked &&
    !r.v &&
    !r.crash &&
    !r.dropped &&
    r.line.blocks.find((b) => b.street === 'Hyde' && b.cross === 'Lombard' && Math.abs(b.d - r.s) <= 5)
  const raw = tutorial ? '' : advice()
  const extra = raw.match(/<b>(X|R|P|A)<\/b>/)
  const a = viewpoint ? 'View Lombard Street' : mobile.matches ? touchAdvice(raw) : raw
  if (a !== tip) {
    tip = a
    $('#tip').disabled = !extra && !viewpoint
    $('#tip').classList.toggle('action', !!extra || !!viewpoint)
    $('#tip').onclick = viewpoint
      ? () => showOverlook(viewpoint)
      : extra
        ? () => {
            const code = 'Key' + extra[1]
            press(code)
            setTimeout(() => release(code), 150)
          }
        : null
    $('#tip').innerHTML = tip
      ? icon(viewpoint ? 'map-pin' : r.boarding ? 'users-round' : 'lightbulb') +
        '<span>' +
        tip +
        '</span>'
      : ''
    icons()
  }
}
function resume() {
  if (run.ended) {
    menu('end')
    return
  }
  dialog.close()
  paused = false
  resetKeys()
}
function option(action, ico, label, detail = '', primary = false) {
  return (
    '<button data-action="' +
    action +
    '" class="option ' +
    (primary ? 'primary' : '') +
    '">' +
    icon(ico) +
    '<span>' +
    label +
    (detail ? '<small>' + detail + '</small>' : '') +
    '</span></button>'
  )
}
function lessonOptions() {
  return (
    option('tutorial', 'play', tutorial ? 'Restart tutorial' : 'Driving tutorial', 'Sound, grip and brakes') +
    option('table', 'rotate-ccw', 'Waterfront turntable', 'Push and turn the car at the Wharf') +
    option('marketTable', 'rotate-ccw', 'Powell & Market turnaround', 'Turn the car and head up Powell')
  )
}
function guideOptions() {
  return lessonOptions() + option('bell', 'bell-ring', 'Bell practice', 'Play the contest bell by hand.')
}
function runPicker() {
  const fullLines = routes
    .map((route, i) => {
      if (route.short || route.practice) return ''
      const stops = route.rows.filter((row) => row[2] !== false).length - 1
      const ends = route.street === 'California' ? 'Drumm → Van Ness' : `${route.from} → ${route.to}`
      return option('run' + i, 'tram-front', route.name, `${ends} · ${stops} stops`)
    })
    .join('')
  const groups = {
    Routes: fullLines,
    Chapters:
      option('run0', 'tram-front', 'Hyde Street descent', 'Four stops to the Wharf') +
      option('lombard', 'map-pin', 'Lombard Street', 'See the eight switchbacks from above') +
      option('downtown', 'map-pin', 'Union Square', 'Three stops to the downtown turntable') +
      option('bends', 'route', 'Both turns', 'Turn onto Jackson, then Hyde') +
      option('run4', 'tram-front', 'Cable crossing', 'Powell & Pine → Jackson & Mason'),
    Traffic:
      option('traffic', 'route', 'Street traffic · Union Square', 'Watch for a delivery rider and the 38R') +
      option('cutIn', 'route', 'Left turn · Hyde at Green', 'Brake for a driver crossing the rails') +
      option('waymo', 'bell-ring', 'Waymo · Powell at Ellis', 'Ring the bell to clear the track'),
    Practice:
      lessonOptions() +
      option('letgo', 'hand', 'Let-go drill · California', 'Drop the cable and coast toward Jackson') +
      option('hill', 'tram-front', 'Uphill start · Powell at Pine', 'Recover from a rollback'),
  }
  const filters = Object.keys(groups).map((name, i) =>
    `<label><input type="radio" name="runGroup" value="${name}" ${i ? '' : 'checked'}>${name}</label>`,
  )
  const panels = Object.entries(groups).map(([name, items], i) =>
    `<div data-runs="${name}" ${i ? 'hidden' : ''}>${items}</div>`,
  )
  return `<div class="runGroups" role="radiogroup" aria-label="Run type">${filters.join('')}</div>${panels.join('')}`
}
function scorecard(plan) {
  const rows = plan.history
  if (!rows.length) return ''
  const onTime = rows.filter((row) => row.status === 'On time').length
  return (
    '<p><b>' +
    onTime +
    ' of ' +
    rows.length +
    ' on time</b> · ' +
    onTime * punctualityBonus +
    ' schedule points</p>'
  )
}
function timetable(plan, active = true) {
  const rows = plan.rows
    .map((row) => {
      const current = active && row === plan.next
      const status = current ? 'Next' : row.status
      return (
        '<tr class="' +
        (current ? 'current' : '') +
        '"><td>' +
        row.name +
        '</td><td>' +
        clock(row.due) +
        '</td><td>' +
        (row.actual == null ? '—' : clock(row.actual)) +
        '</td><td>' +
        status +
        '</td></tr>'
      )
    })
    .join('')
  return (
    '<table class="timetable"><thead><tr><th>Stop</th><th>Due</th><th>Actual</th><th>Status</th></tr></thead><tbody>' +
    rows +
    '</tbody></table>'
  )
}
function trafficReport({ maneuver, street, speed }) {
  const where = ' near ' + street + ' at ' + speed.toFixed(1) + ' mph. '
  if (maneuver === 'bus')
    return (
      'Collision with a Muni bus' +
      where +
      'Wait behind the crosswalk until the whole bus has cleared and the signal turns green.'
    )
  if (maneuver === 'delivery')
    return (
      'Collision with a delivery moped' + where + 'Watch for riders leaving the curb and brake early.'
    )
  if (maneuver === 'left')
    return (
      'Collision with a driver turning left' +
      where +
      'Watch for the left signal and wait until the rear of the car clears the rails.'
    )
  if (maneuver === 'following')
    return (
      'Collision with a car ahead' + where + 'Leave extra braking distance behind traffic on the rails.'
    )
  if (maneuver === 'waymo')
    return (
      'Collision with a Waymo' +
      where +
      'Ring the bell when prompted and brake until the track is clear.'
    )
  if (maneuver) {
    const action = maneuver === 'pullout' ? 'pulling out' : 'passing a Waymo'
    return 'Collision with a car ' + action + where + 'Watch the turn signals and leave room to brake.'
  }
  return 'Collision with cross traffic' + where + 'Wait behind the crosswalk until green.'
}
function menu(type) {
  if (!run) return
  paused = true
  sound.cancelGongs()
  resetKeys()
  const end = !!run.ended
  let title = '',
    body = ''
  if (type === 'score') {
    title = 'Score breakdown'
    body = scoreBreakdown(run) + option('resume', 'play', end ? 'Back to results' : 'Resume', '', true)
  } else if (type === 'equipment') {
    title = 'Grip & cable'
    body = inspection(run) + option('resume', 'play', 'Back to the car', '', true)
  } else if (type === 'schedule') {
    const plan = run.schedule
    title = 'Run schedule'
    body =
      '<p>' +
      run.line.route.name +
      ' · To ' +
      run.terminal +
      '</p>' +
      '<p>Elapsed <b>' +
      clock(plan.elapsed) +
      '</b> · Arrive within ' +
      tolerance +
      ' seconds of each target for <b>+' +
      punctualityBonus +
      ' points</b>. The clock starts when you move and pauses in menus.</p>' +
      scorecard(plan) +
      option('resume', 'play', end ? 'Back to results' : 'Resume', '', true) +
      timetable(plan, !end) +
      (plan.previous
        ? '<details><summary>Previous trip</summary>' + timetable(plan.previous, false) + '</details>'
        : '')
  } else if (type === 'help') {
    title = 'Operator’s guide'
    body =
      guideOptions() +
      `<p>Drive from the grip person’s position. Drag to look around or inspect the foot pedal. Drag a lever down and hold it, or hold its key. Let go to ease off.</p>
  <h3>Take the cable</h3><p>Hold <b>W</b> or pull the center lever down. Start with a short pull and increase pressure gradually. The parked brake eases off as you pull. A light squeeze transmits less force and can slip downhill. Hold enough pressure to match the cable at 9.5 mph. Slide the handle forward to ease off. On desktop, drag up on the W or D shortcut or hold Shift with either key for half travel. On mobile, drag the metal handles directly.</p>
  <h3>Ring the gong</h3><p>Pull the hanging wooden handle on the right or press <b>B</b> near a stop for 25 extra points. Tap twice, press <b>Shift + B</b> or use <b>×2</b> for two strikes. Right-click to ring while holding the grip. For a roll, keep hold of the rope, lift, then snap down again. A faster pull sounds louder. Select <b>Bell practice</b> in this guide to see the mechanism. Only you sound the bell. Watch the screen for stop requests and departure clearance.</p>
  <h3>Check your score</h3><p>Tap the trophy to review stop awards and damage. Cable damage, equipment failures and crashes take points immediately, even below zero. Speed alone costs nothing. Earn +${smoothBonus} by easing the brakes for a gentle finish without a passenger complaint.</p>
  <h3>Keep to the schedule</h3><p>Tap the clock by the next stop for the whole timetable. It shows elapsed time and the next due time. The pace estimate compares your position with the plan. Arrive within ${tolerance} seconds of each target for ${punctualityBonus} extra points. The game allows time for boarding and traffic. Always brake for red lights.</p>
  <h3>Make a stop</h3><p>As the street levels out, release the grip. Pull the right lever down or hold <b>D</b> for track braking. Hold Foot brake or <b>Space</b> to finish smoothly. The pedal is gentler than the track brake. On steep descents, use both together. Try half travel first and ease off just before stopping. A sharp stop can throw you forward. A passenger complaint cancels the smooth-stop bonus. In regular driving you can overlap the controls. The cable runs freely between the jaws. When the distance turns green, stop within 16 feet of the crossing with the grip released. The crew secures the car during boarding.</p>
  <h3>Protect the cable</h3><p>Close the jaws gradually, then hold firmly at cable speed. If you exceed 9.5 mph, release the grip and use the brakes. Pulling back on a faster car scrapes the moving rope. This is called skinning. Holding a stopped car with the grip partly closed heats and wears the metal faces, called dies. Use the brakes to hold at stops. Approach turns and switch points at half cable speed.</p>
  <p>Tap the grip meter or press <b>G</b> for an inspection. Worn or overheated dies lose traction. The crew stops service for severe damage. These are simulated effects for play.</p>
  <h3>Let go and take rope</h3><p>An upright lever leaves the rope in the jaws. At a let-go, push the center lever fully forward, tap the drop prompt or press <b>X</b> before the marker. Missing it can force the rope out and damage both grip and cable.</p>
  <p>On Powell toward the Wharf, coast from California to Jackson. Toward Market, pick up just beyond California. Brake for each stop. If you stall with the cable out, release the brakes and swipe up on Push or tap <b>P</b>. At a pickup, stop fully, wait for boarding to finish and tap <b>Pick up</b> or press <b>R</b>. Then apply the grip gradually. Try this in <b>Let-go drill</b>.</p>
  <h3>Cross traffic and hills</h3><p>Watch the signal above the street. The colored cue counts down to a safe waiting point before the crosswalk. Brake for yellow or red and hold until green. Cars can hit your front or rear. Drivers may cut across the rails and stop to turn left. Wait until the rear of the car clears your track. The car or moped distance counts down to contact. Allow room to brake. Watch for delivery riders with red DoorDash bags leaving the curb. Wait for the whole Muni bus to clear on a red signal and cross only on green. Drivers may swing onto the rails to pass a double-parked Waymo. Watch for a white car with a rooftop sensor and flashing hazards. When “Waymo · Ring bell” appears, tap the hanging handle or press <b>B</b> once. Brake until the Waymo clears your track. In this game it stays put until you ring. Releasing the brakes on a climb lets you roll backward. Pull the track brake and hold the foot brake to catch the car, then build grip before letting go.</p>
  <h3>Turn the car</h3><p>Drive down Hyde to the turntable at Hyde & Beach. Turn there, drive through Union Square to Powell & Market and turn again for the Wharf. To push on and off, slide the palm up, tap Push or press <b>P</b>. To rotate, drag along the gold rim with your finger or mouse. Trace a curve in either direction, then keep sweeping that way. Lift and repeat or draw continuous circles. The car stops automatically at the center of the table and at the switch. The table locks at 180°. The single track splits at a switch. It defaults to the right-hand return track. Select either track, then tap the destination to drive. The real inbound Powell–Hyde service uses Washington instead of Jackson. California cars change ends without turning.</p>
  <h3>Emergency stop</h3><p>Pressing <b>E</b> or dragging the red lever fully down drives a wedge into the slot and ends the run. A loose car can gather speed on a straight hill. Hitting the transition to a level intersection too fast can launch it off the rails. Hold both brakes to recover early.</p>
  <p>Reconstructed streets and estimated physics for play. The speed display and prompts are game aids.</p>
  <a href="https://www.cablecarmuseum.org/archive/Anat/Anat.html" target="_blank" rel="noreferrer">Cable Car Museum</a><details><summary>Field recording credits</summary>
   <p>Edited, filtered and looped excerpts from Freesound. The gong is by <a href="https://freesound.org/people/Halfofthesky/sounds/494802/" target="_blank" rel="noreferrer">Halfofthesky</a>. The rail and mechanical layers are by <a href="https://freesound.org/people/iainmccurdy/sounds/524340/" target="_blank" rel="noreferrer">iainmccurdy</a>. Both use <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. The underlying rumble is by <a href="https://freesound.org/people/jaeisele/sounds/333346/" target="_blank" rel="noreferrer">jaeisele</a> (CC0).</p></details>` +
      option('resume', 'play', 'Back to the car', '', true)
  } else if (type === 'routes') {
    title = 'Choose a run'
    body = runPicker()
  } else {
    title = run.ended || 'Run paused'
    const lost = run.schedule ? pointsLost(run) : 0
    const reason = {
      'Service suspended': run.fault ? incident(run) : '',
      'Traffic collision': run.crash && trafficReport(run.crash),
      'Car derailed':
        run.crash &&
        '<b>' +
          run.crash.speed.toFixed(1) +
          ' mph</b> ' +
          (run.crash.backwards ? 'rolling backward · ' : '') +
          run.crash.cause +
          ' near ' +
          run.crash.street +
          '. ' +
          (run.crash.jump
            ? 'Airborne for ' +
              run.crash.jump.landed.toFixed(1) +
              ' s over ' +
              Math.round(run.crash.jump.distance * 3.28084) +
              ' ft. '
            : '') +
          'Use both brakes early to catch a runaway.',
      'Terminus reached':
        lineIndex === 3
          ? 'California cars are double-ended. The crew changes ends here without a turntable.'
          : 'You’ve reached the end of the line.',
      'Slot brake set':
        'The wedge locks into the street slot. A crew must free the car before it can run again.',
      'Terminus missed': 'Brake earlier and bring the grip upright before the stop.',
    }
    body =
      '<p>' +
      run.line.route.name +
      ' · ' +
      run.terminal +
      '</p><p><b>' +
      run.score +
      ' points</b>' +
      (lost ? ` · <b class="lost">−${lost} for damage</b>` : '') +
      '</p><p>' +
      run.served +
      ' stops served · ' +
      run.misses +
      ' missed</p>' +
      (run.fault
        ? option(run.entryMode || 'run' + lineIndex, 'rotate-ccw', 'Restart run', '', true)
        : '') +
      (run.schedule ? scorecard(run.schedule) : '') +
      (run.ride.count ? '<p>Passenger complaints · ' + run.ride.count + '</p>' : '') +
      (end
        ? run.fault
          ? reason[run.ended]
          : '<p>' + (reason[run.ended] || 'You’ve reached the end of the line.') + '</p>'
        : option('resume', 'play', 'Resume', '', true) +
          option('equipment', 'hand', 'Grip & cable', 'Inspect wear and damage or adjust the grip.') +
          guideOptions() +
          option('help', 'book-open', 'Operator’s guide')) +
      (run.schedule ? option('score', 'trophy', 'Score breakdown', 'Stop awards and damage charges') : '') +
      (run.schedule
        ? option('schedule', 'route', 'View schedule', 'Due times and actual arrivals')
        : '') +
      (run.fault
        ? ''
        : option(run.entryMode || 'run' + lineIndex, 'rotate-ccw', 'Restart run', '', end)) +
      option('routes', 'route', 'Choose a run')
  }
  dialog.innerHTML =
    (!end || type === 'routes'
      ? '<button class="close" aria-label="Close" data-action="resume">' + icon('x') + '</button>'
      : '') +
    '<div class="tag">SAN FRANCISCO CABLE CARS</div><h2>' +
    title +
    '</h2>' +
    body
  if (type === 'help') dialog.querySelector('p').after(gripDemo(run))
  icons()
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  const current = dialog.querySelector('tr.current')
  if (current && current.getBoundingClientRect().bottom > dialog.getBoundingClientRect().bottom)
    current.scrollIntoView({ block: 'center' })
}
dialog.oncancel = (e) => {
  e.preventDefault()
  resume()
}
dialog.onchange = (e) => {
  if (e.target.name !== 'runGroup') return
  for (const panel of dialog.querySelectorAll('[data-runs]'))
    panel.hidden = panel.dataset.runs !== e.target.value
}
dialog.onclick = (e) => {
  const a = e.target.closest('button')?.dataset.action
  if (!a) return
  if (a.startsWith('adjust')) {
    if (run.adjustGrip(Number(a.at(-1)))) menu('equipment')
    return
  }
  if (a === 'equipment') menu('equipment')
  else if (a === 'table' || a === 'marketTable') startTurn(true, a === 'marketTable')
  else if (a === 'letgo') {
    start(4)
    run.entryMode = a
    run.s = run.line.drop - 36
    run.resetSchedule()
    run.traffic.find((c) => c.block.d === run.line.drop).clock = 0
    say('Start gently · Watch for Drop cable', 3700)
  } else if (a === 'traffic') {
    start(1)
    run.startStreetTraffic()
  } else if (a === 'cutIn') {
    start(1)
    run.startCutIn()
  } else if (a === 'waymo') {
    start(1)
    run.entryMode = a
    run.s = run.street.active.doubles[0].s - 21
    run.resetSchedule()
  } else if (a === 'lombard') {
    start(1)
    run.entryMode = a
    run.index = run.stops.findIndex((b) => b.cross === 'Lombard') + 1
    run.s = run.stops[run.index - 1].d
    run.resetSchedule()
    say('Lombard St · Drag left to look right', 3800)
  } else if (a === 'downtown') {
    start(1, false, -1)
    run.entryMode = a
    run.index = run.stops.findIndex((stop) => stop.landmark === 'Union Square')
    run.s = run.next.d + 50
    run.resetSchedule()
    say('Union Square · Next stop Geary St')
  } else if (a === 'hill' || a === 'bends') {
    start(1)
    run.entryMode = a
    run.index = run.stops.findIndex((b) => b.cross === (a === 'hill' ? 'Pine' : 'Jackson'))
    run.s = run.next.d - (a === 'hill' ? 24 : 51)
    if (a === 'bends') run.dropped = true
    run.resetSchedule()
    say(a === 'hill' ? 'Use both brakes to recover' : 'No cable until Jackson · Swipe up to push', 3400)
  } else if (a === 'back') {
    const branch = run.branch
    start(lineIndex, false, run.direction)
    run.branch = branch
    run.street.setBranch(branch)
    run.entryMode = 'back'
  } else if (a === 'bell') bellPractice(true)
  else if (a === 'tutorial') start(0, true)
  else if (a.startsWith('run')) start(+a.slice(3))
  else if (a === 'resume') run.ended ? menu('end') : resume()
  else menu(a)
}
function startTurn(practice, market = false) {
  if (!game) return
  dialog.close()
  resetKeys()
  sound.cancelGongs()
  paused = false
  let car = run
  if (practice) {
    const line = market
      ? run.line.track.market
        ? run.line
        : buildLine(routes[1])
      : run.line.track.terminal
        ? run.line
        : buildLine(routes[0])
    car = new Run(line, event, market ? -1 : 1)
    car.s = market ? 0 : line.end
  }
  turn = new Turntable((kind) => sound.event(kind === 'lock' ? 'set' : 'latch'), car)
  turn.practice = practice
  document.body.classList.add('turning')
  $('#tableLocation').textContent = car.terminal
  $('#points button:first-child').dataset.branch = String(-turn.departure)
  $('#points button:last-child').dataset.branch = String(turn.departure)
  updateTable()
}
function driveBack() {
  if (performance.now() < turn.readyAt) return
  run = turn.car.returnTrip(turn.branch)
  run.entryMode = 'back'
  lineIndex = routes.indexOf(run.line.route)
  savedRide = undefined
  tutorial = null
  lessonStamp = ''
  turn = null
  document.body.classList.remove('turning')
  $('#lineName').textContent = run.line.route.name
  $('#direction').textContent = 'To ' + (run.direction > 0 ? run.line.route.destination : run.terminal)
  say('Next trip · ' + run.terminal)
  passenger()
  resume()
}
function leaveTable() {
  clearStroke()
  const finished = !turn.practice || run.ended
  turn = null
  document.body.classList.remove('turning')
  resetKeys()
  pad.hidden = !!tutorial || !run.canPush
  if (finished) menu('end')
  else game.draw(run, pull, 0, 0, 0)
}
function drawRim() {
  const key = [innerWidth, innerHeight, turn.spinSign].join('|')
  if (turn.rimKey === key) return
  turn.rimKey = key
  const points = game.deckRing()
  const [ring, arrows] = document.querySelectorAll('#rimGuide path')
  ring.setAttribute('d', 'M' + points.join('L') + 'Z')
  const sign = turn.spinSign
  const paths = []
  for (let i = 8; i < points.length; i += 16) {
    const [x, y] = points[i]
    const [u, v] = points[i + (sign || (i % 32 === 8 ? 1 : -1))]
    const angle = Math.atan2(v - y, u - x)
    const endpoints = [angle - 0.65, angle + 0.65].map((a) => [
      x - 12 * Math.cos(a),
      y - 12 * Math.sin(a),
    ])
    paths.push('M' + endpoints[0] + 'L' + points[i] + 'L' + endpoints[1])
  }
  arrows.setAttribute('d', paths.join(''))
  $('#turnStep').textContent = sign
    ? sign > 0
      ? 'Sweep clockwise'
      : 'Sweep counterclockwise'
    : 'Trace the gold rim'
}
function updateTable() {
  const { phase, angle, progress } = turn
  if (turn.displayed !== phase) {
    clearStroke()
    turn.displayed = phase
    $('#tableControls').dataset.phase = phase
    pad.hidden = phase === 'done' || phase === 'spin'
    $('#rimGuide').classList.toggle('active', phase === 'spin')
    $('#turnDepart').hidden = phase !== 'done'
    if (phase === 'done') {
      turn.readyAt = performance.now() + 350
      const route = turn.car.line.route
      $('#turnDepart').textContent =
        'Drive to ' + (turn.departure === 1 ? route.to : (route.returnRoute ?? route).from)
    }
    const [instruction, hint] = {
      load: ['Push onto the table', 'Tap Push, swipe up, or drag the car ↗.'],
      spin: [
        'Trace the gold rim',
        'Drag in a circle with your finger or mouse. Keep sweeping in the same direction.',
      ],
      exit: ['Push off the table', 'Tap Push, swipe up, or drag the car ↙.'],
      done: ['Departure switch', 'Select a track, then tap the destination.'],
    }[phase]
    $('#turnStep').textContent = instruction
    $('#tableControls small').textContent = hint
  }
  if (phase === 'done')
    for (const b of document.querySelectorAll('#points button'))
      b.setAttribute('aria-pressed', String(+b.dataset.branch === turn.branch))
  $('#turnReadout').textContent =
    phase === 'done'
      ? turn.branch === turn.departure
        ? 'Right track'
        : 'Left track'
      : phase === 'spin'
        ? Math.floor(angle) + '° / 180°'
        : Math.floor(progress * 100) + '%'
  $('#turnFill').style.width = progress * 100 + '%'
}
$('#points').onclick = (e) => {
  const b = e.target.closest('[data-branch]')
  if (!turn || !b) return
  turn.selectBranch(+b.dataset.branch)
  updateTable()
}
$('#turnDepart').onclick = () => {
  if (turn?.phase === 'done') driveBack()
}
// A hand can slide back to reset and push again without lifting.
const pad = $('#pushPad')
const hand = $('#pushHand')
let stroke
function pushAmount(amount, start) {
  if (paused || (tutorial && !turn) || pull.practice) return
  if (turn) turn.shove(amount, start)
  else run.pushOff(keys, amount, start)
}
function showHand(e) {
  hand.hidden = false
  hand.style.left = e.clientX + 'px'
  hand.style.top = e.clientY + 'px'
}
function beginStroke(e) {
  const side = e.currentTarget === pad
  if (stroke || e.button !== 0 || (!side && !turn) || turn?.phase === 'done') return
  e.preventDefault()
  e.currentTarget.setPointerCapture(e.pointerId)
  const rim = !side && turn.phase === 'spin'
  stroke = {
    id: e.pointerId,
    side,
    turn,
    run,
    phase: turn?.phase,
    x: e.clientX,
    y: e.clientY,
    rim: rim ? new RimStroke(game.deckPoint(e.clientX, e.clientY)) : null,
    travel: 0,
    applied: 0,
    path: 0,
    moved: false,
  }
  if (!side) showHand(e)
}
function moveStroke(e) {
  const s = stroke
  if (!s || s.id !== e.pointerId || s.turn !== turn || s.phase !== turn?.phase || s.run !== run) return
  const dx = e.clientX - s.x,
    dy = e.clientY - s.y
  s.x = e.clientX
  s.y = e.clientY
  if (!s.side) showHand(e)
  s.path += Math.hypot(dx, dy)
  let delta
  if (s.rim) {
    turn.sweep(s.rim, game.deckPoint(s.x, s.y))
    return
  } else if (s.side) {
    delta = -dy / Math.max(54, pad.clientHeight - 66)
  } else {
    delta = ((0.65 * dx - 0.76 * dy) * (s.phase === 'load' ? 1 : -1)) / Math.min(160, innerHeight * 0.25)
  }
  s.travel = clamp(s.travel + delta, 0, s.side ? 1 : 1.45)
  if (s.side) pad.style.setProperty('--lift', -s.travel * (pad.clientHeight - 63) + 'px')
  if (s.travel < 0.08 && s.applied > 0.08) s.applied = 0
  if (s.travel <= Math.max(0.08, s.applied)) return
  pushAmount(s.travel - s.applied, !s.applied)
  s.applied = s.travel
  s.moved = true
}
function clearStroke(e = {}) {
  if (!stroke || (e.pointerId != null && e.pointerId !== stroke.id)) return
  stroke = null
  pad.style.removeProperty('--lift')
  hand.hidden = true
}
for (const target of [pad, canvas]) {
  target.addEventListener('pointerdown', beginStroke)
  target.addEventListener('pointermove', moveStroke)
  target.addEventListener('pointerup', (e) => {
    if (stroke?.id !== e.pointerId) return
    moveStroke(e)
    if (
      stroke.side &&
      !stroke.moved &&
      stroke.path < 9 &&
      stroke.turn === turn &&
      stroke.phase === turn?.phase &&
      stroke.run === run
    )
      pushAmount(1, true)
    clearStroke(e)
  })
  target.addEventListener('pointercancel', clearStroke)
  target.addEventListener('lostpointercapture', clearStroke)
}
window.addEventListener('blur', clearStroke)
pad.onclick = (e) => {
  if (e.detail === 0 && !e.pointerType) pushAmount(1, true)
}
$('#leaveTable').onclick = leaveTable

function bellPractice(active) {
  if (!game || (run.crash && !run.ended)) return
  dialog.close()
  paused = false
  sound.cancelGongs()
  resetKeys()
  pull.practice = active
  // Pointer events can arrive before the next animation frame on mobile.
  // Publish the new rope transform and hit area with the mode change.
  game.draw(run, pull, 0, 0, 0)
  document.body.classList.toggle('practice', active)
  hits = 0
  lastStrike = undefined
  $('#count').textContent = '0 strikes'
  $('#beat').textContent = 'Ready'
  $('#rhythm').replaceChildren()
  if (!active && run.ended) menu('end')
}
function markStrike({ force, when }) {
  hits++
  $('#count').textContent = hits + (hits === 1 ? ' strike' : ' strikes')
  $('#beat').textContent =
    (force > 0.8 ? 'Accent' : force > 0.52 ? 'Medium' : 'Soft') +
    (lastStrike == null ? '' : ' · ' + Math.round((when - lastStrike) * 1000) + ' ms')
  lastStrike = when
  const bar = document.createElement('i')
  bar.style.height = Math.round(force * 100) + '%'
  const strip = $('#rhythm')
  if (strip.children.length === 16) strip.firstChild.remove()
  strip.append(bar)
}
function showOverlook(block) {
  if (block && (!run.parked || run.v)) return
  resetKeys()
  overlook = block
  paused = !!block
  document.body.classList.toggle('overlook', paused)
  game.draw(run, pull, 0, 0, 0, null, null, overlook)
}
window.addEventListener('resize', () => {
  if (overlook)
    requestAnimationFrame(() => {
      if (overlook) game.draw(run, pull, 0, 0, 0, null, null, overlook)
    })
})
$('#return').onclick = () => (overlook ? showOverlook(null) : bellPractice(false))
$('#schedule').onclick = () => {
  if (run.schedule) menu('schedule')
}
$('#pause').onclick = () => menu('pause')
$('#route').onclick = () => menu('routes')
$('#help').onclick = () => menu('help')
$('#sound').onclick = mute
soundIcon()
icons()
start(0, firstVisit())
async function init() {
  game = await view(canvas)
  let last = performance.now(),
    acc = 0,
    previous = ''
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.15)
    last = now
    if (!paused) {
      if (turn) {
        turn.update(dt)
        updateTable()
        const frameKey = [
          'turn',
          turn.phase,
          turn.spinSign,
          turn.position,
          turn.angle,
          turn.branch,
          innerWidth,
          innerHeight,
        ].join('|')
        if (previous !== frameKey) game.draw(turn.car, pull, 0, 0, 0, turn)
        if (turn.phase === 'spin') drawRim()
        previous = frameKey
        sound.update(run, false, true, true)
        requestAnimationFrame(frame)
        return
      }
      if (!pull.practice) acc += dt
      while (acc >= 1 / 120) {
        if (run.ended && run.slot) run.ride.step(1 / 120, 0, 0, false)
        else if (tutorial) tutorial.update(1 / 120, run, keys)
        else run.update(1 / 120, keys)
        acc -= 1 / 120
      }
      pull.update(dt)
      let strike
      while ((strike = sound.takeStrike())) {
        pull.strike(strike.force)
        if (pull.practice) markStrike(strike)
        else if (tutorial?.stage === 'sound' && soundPlaying()) {
          tutorial.bellTested = true
          updateSoundCheck()
        }
        buttonFor('KeyB').animate([{ filter: 'brightness(2.6)' }, { filter: 'none' }], { duration: 180 })
      }
      const stamp = [
        lineIndex,
        tutorial?.stage,
        hoverLever,
        ...[...drags.values()].map((d) => d.key + '/' + d.moved),
        run.ride.lean,
        emergencyPull,
        run.s,
        run.time,
        run.direction,
        Math.floor(run.street.clock * 24),
        run.foot,
        run.track,
        run.grip,
        run.dropped,
        run.rope,
        run.equipment.adjustment,
        run.fault?.cause,
        run.slot,
        run.boarding,
        run.rang,
        run.crash?.age,
        pull.practice,
        pull.travel,
        pull.sway,
        pull.hit,
        yaw,
        pitch,
        innerWidth,
        innerHeight,
      ].join('|')
      if (stamp !== previous) {
        game.draw(run, pull, yaw, pitch, emergencyPull, null, tutorial?.lesson.key)
        hud()
        previous = stamp
      }
      if (!pull.practice && run.atTurntable && !run.turned) {
        run.turned = true
        startTurn(false)
      } else if (!pull.practice && run.ended && (!run.slot || $('#passenger').hidden)) menu('end')
    }
    sound.update(run, paused, !!tutorial, pull.practice)
    requestAnimationFrame(frame)
  }
  frame(last)
  $('#load').remove()
}
init().catch((err) => {
  console.error(err)
  $('#load').textContent = 'Unable to start the simulator. Check WebGL 2 support and reload.'
})
