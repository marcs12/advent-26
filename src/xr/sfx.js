/**
 * Small sounds, made on the spot with Web Audio (no files to download).
 * Each one comes from where it happens in the world (HRTF panning), and the
 * listener follows her head, so a train passing on her left sounds like it.
 * They sit softly under the song.
 *
 *   sfx.pad.start() / stop()   the airy hum in the dark before the song
 *   sfx.burst(pos)             the dandelion bursting into stars
 *   sfx.sparkle(pos)           a few tiny high notes (seeds, wishes, touches)
 *   sfx.ping(pos, step)        one note of a rising scale (tracing a gate)
 *   sfx.chime(pos)             a soft bell (a gate igniting)
 *   sfx.puff(pos)              a candle blown out
 *   sfx.whoosh(pos)            the lantern lifting away
 *   sfx.star(pos)              a far shooting star
 *   sfx.rumble()               a passing train: { move(pos), stop() }
 *   sfx.sizzle(pos, seconds)   the little chef's pan
 *   sfx.pop(pos)               a tiny pop (the chef appearing / jumping)
 *   sfx.tada(pos)              "voilà"
 */
import { input } from './input'

let ctx = null
let out = null
let noise = null
const VOLUME = 0.7

export const sfx = {
  pad: { start() {}, stop() {} },
}

export function initSfx(context) {
  if (!context || ctx) return
  ctx = context
  out = ctx.createGain()
  out.gain.value = VOLUME
  out.connect(ctx.destination)
  // two seconds of white noise, shared by every noisy sound
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  Object.assign(sfx, SOUNDS)
}

/** Keep the listener on her head, facing where she looks. Call every frame. */
export function updateListener() {
  if (!ctx) return
  const L = ctx.listener
  const { head, dir } = input
  if (L.positionX) {
    const t = ctx.currentTime
    L.positionX.setTargetAtTime(head.x, t, 0.02)
    L.positionY.setTargetAtTime(head.y, t, 0.02)
    L.positionZ.setTargetAtTime(head.z, t, 0.02)
    L.forwardX.setTargetAtTime(dir.x, t, 0.02)
    L.forwardY.setTargetAtTime(dir.y, t, 0.02)
    L.forwardZ.setTargetAtTime(dir.z, t, 0.02)
    L.upX.value = 0
    L.upY.value = 1
    L.upZ.value = 0
  } else {
    L.setPosition(head.x, head.y, head.z)
    L.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0)
  }
}

// ---- building blocks ------------------------------------------------------

function panner(pos) {
  const p = ctx.createPanner()
  p.panningModel = 'HRTF'
  p.distanceModel = 'inverse'
  p.refDistance = 1.5
  p.rolloffFactor = 0.5
  if (pos) place(p, pos)
  p.connect(out)
  return p
}
function place(p, pos) {
  if (p.positionX) {
    p.positionX.value = pos.x
    p.positionY.value = pos.y
    p.positionZ.value = pos.z
  } else p.setPosition(pos.x, pos.y, pos.z)
}
function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
}
function tone(dest, freq, t, { type = 'sine', peak = 0.1, attack = 0.005, decay = 0.6, glide } = {}) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + attack + decay)
  env(g, t, peak, attack, decay)
  o.connect(g).connect(dest)
  o.start(t)
  o.stop(t + attack + decay + 0.05)
}
function hiss(dest, t, { dur = 0.5, type = 'bandpass', freq = 1200, to, q = 1, peak = 0.1, attack = 0.02 } = {}) {
  const s = ctx.createBufferSource()
  s.buffer = noise
  s.loop = true
  const f = ctx.createBiquadFilter()
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(freq, t)
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur)
  const g = ctx.createGain()
  env(g, t, peak, attack, Math.max(0.02, dur - attack))
  s.connect(f).connect(g).connect(dest)
  s.start(t, Math.random() * 1.5)
  s.stop(t + dur + 0.05)
}

// A gentle major-pentatonic scale, high and soft so it sits above the song
const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3, 10 / 3, 4]
const ROOT = 784 // G5

const SOUNDS = {
  pad: (() => {
    let nodes = null
    return {
      start() {
        if (nodes || !ctx) return
        const t = ctx.currentTime
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.05, t + 4)
        g.connect(out)
        const oscs = [110, 164.8, 220.4, 329.6].map((f, i) => {
          const o = ctx.createOscillator()
          o.type = 'sine'
          o.frequency.value = f
          o.detune.value = (i - 1.5) * 4
          const og = ctx.createGain()
          og.gain.value = [0.5, 0.35, 0.25, 0.12][i]
          // a slow breathing swell on each voice
          const lfo = ctx.createOscillator()
          const lg = ctx.createGain()
          lfo.frequency.value = 0.07 + i * 0.03
          lg.gain.value = og.gain.value * 0.5
          lfo.connect(lg).connect(og.gain)
          o.connect(og).connect(g)
          o.start(t)
          lfo.start(t)
          return [o, lfo]
        })
        // air
        const s = ctx.createBufferSource()
        s.buffer = noise
        s.loop = true
        const f = ctx.createBiquadFilter()
        f.type = 'bandpass'
        f.frequency.value = 2400
        f.Q.value = 0.6
        const ng = ctx.createGain()
        ng.gain.value = 0.15
        s.connect(f).connect(ng).connect(g)
        s.start(t)
        nodes = { g, oscs, s }
      },
      stop(fade = 3) {
        if (!nodes) return
        const t = ctx.currentTime
        const { g, oscs, s } = nodes
        g.gain.cancelScheduledValues(t)
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t)
        g.gain.exponentialRampToValueAtTime(0.0001, t + fade)
        oscs.flat().forEach((o) => o.stop(t + fade + 0.1))
        s.stop(t + fade + 0.1)
        nodes = null
      },
    }
  })(),

  burst(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    hiss(p, t, { dur: 1.6, freq: 500, to: 5000, q: 0.7, peak: 0.25, attack: 0.05 })
    ;[0, 2, 4, 5, 7].forEach((k, i) => tone(out, ROOT * SCALE[k] / 2, t + 0.05 + i * 0.07, { peak: 0.05, decay: 2.2 }))
  },

  sparkle(pos, n = 4) {
    const t = ctx.currentTime
    const p = panner(pos)
    for (let i = 0; i < n; i++) tone(p, ROOT * 2 * SCALE[(Math.random() * 7) | 0], t + i * 0.055 + Math.random() * 0.03, { peak: 0.035, decay: 0.35 })
  },

  ping(pos, step = 0) {
    const t = ctx.currentTime
    const p = panner(pos)
    tone(p, ROOT * SCALE[Math.min(step, SCALE.length - 1)], t, { type: 'triangle', peak: 0.05, decay: 0.5 })
  },

  chime(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    // a bell: inharmonic partials that ring and fade
    ;[1, 2.76, 5.4, 8.93].forEach((r, i) => tone(p, (ROOT / 2) * r, t, { peak: [0.12, 0.06, 0.035, 0.02][i], decay: 2.8 - i * 0.5 }))
    hiss(p, t, { dur: 0.9, freq: 3000, to: 8000, q: 0.8, peak: 0.05 })
  },

  puff(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    hiss(p, t, { dur: 0.32, type: 'lowpass', freq: 1400, to: 300, q: 0.5, peak: 0.35, attack: 0.015 })
    tone(p, ROOT * 2, t + 0.25, { peak: 0.02, decay: 0.6 })
  },

  whoosh(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    hiss(p, t, { dur: 1.3, freq: 300, to: 1800, q: 1.2, peak: 0.18, attack: 0.25 })
  },

  star(pos) {
    const t = ctx.currentTime
    // far away but still audible: place it in its direction, a few metres out
    const d = { x: pos.x - input.head.x, y: pos.y - input.head.y, z: pos.z - input.head.z }
    const len = Math.hypot(d.x, d.y, d.z) || 1
    const p = panner({ x: input.head.x + (d.x / len) * 6, y: input.head.y + (d.y / len) * 6, z: input.head.z + (d.z / len) * 6 })
    hiss(p, t, { dur: 0.7, freq: 7000, to: 2500, q: 2, peak: 0.06, attack: 0.08 })
  },

  rumble() {
    const t = ctx.currentTime
    const p = panner()
    p.refDistance = 4
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.5, t + 1.5)
    g.connect(p)
    // the low rumble
    const s = ctx.createBufferSource()
    s.buffer = noise
    s.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 160
    lp.Q.value = 0.8
    const lg = ctx.createGain()
    lg.gain.value = 1.4
    s.connect(lp).connect(lg).connect(g)
    // the clickety-clack of the wheels on the rail joints
    const s2 = ctx.createBufferSource()
    s2.buffer = noise
    s2.loop = true
    const hp = ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.frequency.value = 2200
    hp.Q.value = 1.5
    const clack = ctx.createGain()
    clack.gain.value = 0
    const lfo = ctx.createOscillator()
    lfo.type = 'square'
    lfo.frequency.value = 3.4
    const depth = ctx.createGain()
    depth.gain.value = 0.12
    lfo.connect(depth).connect(clack.gain)
    s2.connect(hp).connect(clack).connect(g)
    s.start(t)
    s2.start(t)
    lfo.start(t)
    return {
      move(pos) {
        place(p, pos)
      },
      stop(fade = 2) {
        const n = ctx.currentTime
        g.gain.cancelScheduledValues(n)
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), n)
        g.gain.exponentialRampToValueAtTime(0.0001, n + fade)
        ;[s, s2, lfo].forEach((x) => x.stop(n + fade + 0.1))
      },
    }
  },

  sizzle(pos, seconds = 2) {
    const t = ctx.currentTime
    const p = panner(pos)
    hiss(p, t, { dur: seconds, type: 'highpass', freq: 3500, q: 0.7, peak: 0.07, attack: 0.1 })
    // crackles
    for (let i = 0; i < seconds * 14; i++) hiss(p, t + Math.random() * seconds, { dur: 0.03, freq: 5000 + Math.random() * 3000, q: 3, peak: 0.08, attack: 0.002 })
  },

  // a Vietnamese train's horn: two reedy notes together, far off and echoing down the alley
  horn(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    p.refDistance = 6
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 1100
    lp.Q.value = 0.7
    lp.connect(p)
    for (const [f, d] of [[233, 0], [277, 0.02], [466, 0.01]]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(f * 0.985, t + d)
      o.frequency.linearRampToValueAtTime(f, t + d + 0.12)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t + d)
      g.gain.exponentialRampToValueAtTime(f > 400 ? 0.025 : 0.06, t + d + 0.08)
      g.gain.setValueAtTime(f > 400 ? 0.025 : 0.06, t + d + 1.1)
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 1.7)
      o.connect(g).connect(lp)
      o.start(t + d)
      o.stop(t + d + 1.8)
    }
  },

  pop(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    tone(p, 900, t, { peak: 0.12, decay: 0.09, glide: 260 })
  },

  tada(pos) {
    const t = ctx.currentTime
    const p = panner(pos)
    ;[0, 2, 4, 7].forEach((k, i) => tone(p, ROOT * SCALE[k], t + i * 0.1, { type: 'triangle', peak: 0.06, decay: i === 3 ? 1.2 : 0.4 }))
  },
}
