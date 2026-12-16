import { complaints } from './ride.js'
import { asset } from './assets.js'
// Local edited field recordings. See public/audio/CREDITS.md.
export class Sound {
  constructor() {
    this.samples = {}
    this.loops = {}
    this.enabled = true
    this.sources = {}
    this.joint = null
    this.gongs = new Set()
    this.strikes = []
    this.generation = 0
    for (const name of [
      'gong',
      'rope',
      'rails',
      'set',
      'rub',
      'latch',
      ...complaints.map((_, i) => 'passenger' + i),
    ]) {
      this.sources[name] = fetch(asset('audio/' + name + '.mp3')).then((r) => r.arrayBuffer())
    }
  }
  start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
      return
    }
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'
    } catch {}
    try {
      this.ctx = new Audio()
    } catch {
      // A blocked audio device must not prevent a muted lesson or a later retry.
      return
    }
    const ctx = this.ctx
    // Resume inside the gesture, before fetching or decoding can yield.
    ctx.resume().catch(() => {})
    const unlock = ctx.createBufferSource()
    unlock.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
    unlock.connect(ctx.destination)
    unlock.start()
    this.master = ctx.createGain()
    this.master.gain.value = this.enabled ? 0.86 : 0
    const compressor = ctx.createDynamicsCompressor()
    this.master.connect(compressor).connect(ctx.destination)
    for (const [name, file] of Object.entries(this.sources)) {
      this.samples[name] = file.then((b) => ctx.decodeAudioData(b))
      if (['rope', 'rails', 'rub'].includes(name)) this.play(name, 0, 1, true)
    }
  }
  async play(name, volume = 1, rate = 1, loop = false, cutoff = 0) {
    if (!this.ctx) return
    const buffer = await this.samples[name]
    const ctx = this.ctx,
      source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    source.loop = loop
    gain.gain.value = volume
    source.connect(gain).connect(this.master)
    if (cutoff) {
      gain.gain.setValueAtTime(volume, ctx.currentTime + cutoff * 0.57)
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + cutoff)
    }
    source.start()
    if (cutoff) source.stop(ctx.currentTime + cutoff)
    if (loop) this.loops[name] = { source, gain }
  }
  // Use the audio clock for both strikes, even when the first file is still
  // decoding or a slow graphics frame covers the whole double tap.
  async ring(count, strength) {
    if (!this.ctx) return
    const generation = this.generation
    const buffer = await this.samples.gong
    if (generation !== this.generation) return
    const ctx = this.ctx
    // Direct rope strokes keep the player's cadence. Keyboard doubles
    // retain the familiar spacing of the two shortcut strikes.
    const force = strength ?? 0.84
    const spacing = strength == null ? 0.205 : 0.062
    for (let i = 0; i < count; i++) {
      const previous = this.lastGong
      const when = Math.max(ctx.currentTime, (previous?.when ?? -1) + (i ? 0.285 : spacing))
      if (previous && when - previous.when < 0.8) {
        // Leave the bronze resonance audible but make room for the next attack.
        previous.gain.setTargetAtTime(0.085 * previous.force, Math.max(0, when - 0.022), 0.024)
      }
      const source = ctx.createBufferSource(),
        gain = ctx.createGain()
      source.buffer = buffer
      source.playbackRate.value = previous && when - previous.when < 0.55 ? 1.009 : 1
      gain.gain.setValueAtTime(0.12 + force, when)
      gain.gain.setTargetAtTime(0.16 * force, when + 0.1 + force * 0.055, 0.19)
      const tone = ctx.createBiquadFilter()
      tone.type = 'lowpass'
      tone.frequency.value = 2100 + force ** 2 * 12800
      tone.Q.value = -3
      source.connect(tone).connect(gain).connect(this.master)
      this.gongs.add(source)
      source.onended = () => this.gongs.delete(source)
      this.lastGong = { when, force, gain: gain.gain }
      this.strikes.push({ when, force })
      source.start(when)
    }
  }
  cancelGongs() {
    this.generation++
    for (const source of this.gongs) source.stop()
    this.gongs.clear()
    this.lastGong = null
    this.strikes.length = 0
  }
  takeStrike() {
    // WebKit can schedule the first gong at time zero before playback starts.
    if (!this.strikes.length || this.ctx.state !== 'running') return false
    if (this.strikes[0].when > this.ctx.currentTime) return false
    return this.strikes.shift()
  }
  async impact() {
    if (!this.ctx) return
    const [thud, scrape, rattle] = await Promise.all(
      ['set', 'rub', 'latch'].map((key) => this.samples[key]),
    )
    const ctx = this.ctx,
      now = ctx.currentTime
    // A low thump followed by the metal sliding and the fittings settling.
    for (const [sample, delay, rate, volume] of [
      [thud, 0, 0.48, 1],
      [scrape, 0.038, 0.69, 0.54],
      [thud, 0.19, 0.75, 0.82],
      [rattle, 0.35, 0.68, 0.48],
      [thud, 0.54, 0.44, 0.55],
      [rattle, 0.92, 0.77, 0.26],
      [rattle, 1.22, 0.91, 0.18],
    ]) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain()
      source.buffer = sample
      source.playbackRate.value = rate
      gain.gain.value = volume
      source.connect(gain).connect(this.master)
      source.start(now + delay)
    }
    const bass = ctx.createOscillator(),
      gain = ctx.createGain()
    bass.frequency.setValueAtTime(116, now)
    bass.frequency.exponentialRampToValueAtTime(34, now + 0.33)
    gain.gain.setValueAtTime(0.54, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.49)
    bass.connect(gain).connect(this.master)
    bass.start(now)
    bass.stop(now + 0.5)
  }
  event(name, count, strength) {
    if (name === 'complaint') {
      this.play('set', 0.48, 0.62)
      this.play('passenger' + count, 1.22)
    }
    if (name === 'launch') {
      this.play('set', 0.96, 0.79)
      this.play('latch', 0.64, 0.61)
    }
    if (name === 'crash' || name === 'landing') this.impact()
    if (name === 'gong') this.ring(count, strength)
    if (name === 'set' || name === 'pickup' || name === 'forced') this.play('set', 0.78)
    if (name === 'forced' || name === 'lineStop') {
      this.play('latch', 0.83, 0.51)
      this.play('rub', 0.55, 0.72, false, 0.55)
    }
    if (name === 'latch') this.play('latch', 0.24, 0.84 + 0.28 * Math.random())
  }
  update(run, paused, waiting = false, practice = false) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.enabled && !paused ? 0.86 : 0, t, 0.022)
    const v = waiting || practice || run.crash ? 0 : Math.abs(run.speed) / 9.5
    // The two trucks reach the same rail joint a few metres apart.
    const joint = Math.floor(run.s / 9.14) * 2 + (run.s % 9.14 > 3.8 ? 1 : 0)
    if (this.joint !== null && joint !== this.joint && v > 0.07 && !paused) {
      this.play('set', 0.085 * Math.min(1, v), 0.78 + Math.random() * 0.09)
    }
    this.joint = joint
    const set = (name, value, rate) => {
      const loop = this.loops[name]
      if (!loop) return
      loop.gain.gain.setTargetAtTime(practice ? 0 : value, t, 0.08)
      loop.source.playbackRate.setTargetAtTime(rate, t, 0.13)
    }
    const slip = waiting || practice || run.fault ? 0 : Math.min(1, run.equipment.slipPower / 95000)
    set('rope', run.fault ? 0 : 0.125 + (run.dropped ? 0 : 0.056) + 0.16 * slip, 1)
    set('rails', Math.min(0.63, v * 0.53), 0.55 + v * 0.45)
    set(
      'rub',
      slip * 0.36 + Math.min(1, v * 3) * (0.37 * run.track + 0.25 * run.foot + (run.slot ? 0.7 : 0)),
      0.61 + 0.35 * v + 0.35 * slip,
    )
    const onCurve = Math.abs(run.line.at(run.s + 2).a - run.line.at(run.s - 2).a) > 0.025
    if ((run.foot > 0.2 || onCurve) && v > 0.035) {
      if (!this.tone) {
        this.tone = this.ctx.createOscillator()
        this.toneGain = this.ctx.createGain()
        this.toneGain.gain.value = 0
        this.tone.connect(this.toneGain).connect(this.master)
        this.tone.start()
      }
      this.tone.frequency.setTargetAtTime(1660 + 115 * v + Math.sin(run.s * 7) * 14, t, 0.03)
      this.toneGain.gain.setTargetAtTime(
        0.016 * (run.foot + (onCurve ? 0.52 : 0)) * Math.min(1, v * 5),
        t,
        0.08,
      )
    } else this.toneGain?.gain.setTargetAtTime(0, t, 0.04)
  }
}
