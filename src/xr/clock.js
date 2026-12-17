import { SONG } from './film'
import { RUNTIME, SONG_START } from './timeline'

/**
 * The film's master clock. The song IS the clock: once it's playing,
 * film time is read straight from the audio, so visuals never drift.
 * (Web Audio, because the Quest only allows sound after a tap.)
 */
export function createFilmClock() {
  let ctx = null
  let buffer = null
  let source = null
  let gain = null
  let running = false
  let startedAt = 0 // ctx.currentTime (or performance seconds) at film t = 0
  let pausedAt = 0
  let analyser = null
  let bins = null
  // What the music is doing right now (read by lights, sky, photos)
  const music = { level: 0, energy: 0, beat: 0, slow: 0, _last: 0 }

  const now = () => (ctx ? ctx.currentTime : performance.now() / 1000)

  async function unlockAudio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.6
      analyser.connect(ctx.destination)
      bins = new Uint8Array(analyser.frequencyBinCount)
    }
    if (ctx.state === 'suspended') await ctx.resume()
    if (!buffer && SONG.src) {
      try {
        const data = await fetch(SONG.src).then((r) => r.arrayBuffer())
        buffer = await ctx.decodeAudioData(data)
      } catch (e) {
        console.warn('Song failed to load, playing silently', e)
      }
    }
  }

  function stopSong(fade = 0.4) {
    if (!source) return
    const s = source
    const g = gain
    g.gain.cancelScheduledValues(ctx.currentTime)
    g.gain.setValueAtTime(g.gain.value, ctx.currentTime)
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + fade)
    s.stop(ctx.currentTime + fade + 0.05)
    source = null
  }

  function startSong(t, fadeIn = 1.2) {
    if (!ctx || !buffer) return
    stopSong(0.2)
    source = ctx.createBufferSource()
    source.buffer = buffer
    gain = ctx.createGain()
    // Fade in only when starting from the top (the warm-up is cut)
    gain.gain.setValueAtTime(t < 0.5 ? 0 : 1, ctx.currentTime)
    // a slow swell feels like the music is arriving, not switching on
    gain.gain.setTargetAtTime(1, ctx.currentTime, fadeIn / 3)
    source.connect(gain).connect(analyser)
    source.start(ctx.currentTime, SONG_START + t)
  }

  return {
    unlockAudio,
    get running() {
      return running
    },
    get hasSong() {
      return !!buffer
    },
    get context() {
      return ctx
    },
    start(from = 0, { fadeIn = 1.2 } = {}) {
      pausedAt = from
      startedAt = now() - from
      running = true
      startSong(from, fadeIn)
    },
    seek(t) {
      this.start(Math.max(0, Math.min(RUNTIME, t)))
    },
    pause() {
      pausedAt = running ? this.time() : pausedAt
      if (!running && !source) return
      running = false
      stopSong(0.3)
    },
    resume() {
      this.start(pausedAt)
    },
    stop() {
      running = false
      pausedAt = 0
      stopSong(1.5)
    },
    time() {
      // Holds on the last frame (her real room) once the film ends
      return Math.min(RUNTIME, running ? now() - startedAt : pausedAt)
    },
    music,
    /** Dip the song under something (e.g. his voice), then bring it back. */
    duck(level = 0.35, seconds = 5) {
      if (!ctx || !gain) return
      const g = gain.gain
      const now = ctx.currentTime
      g.cancelScheduledValues(now)
      g.setValueAtTime(g.value, now)
      g.linearRampToValueAtTime(level, now + 0.6)
      g.setValueAtTime(level, now + 0.6 + seconds)
      g.linearRampToValueAtTime(1, now + 1.8 + seconds)
    },
    /** Call every frame: reads the analyser (or fakes a soft pulse without a song). */
    tick(dt = 1 / 72) {
      const t = this.time()
      let level = 0
      let low = 0
      if (analyser && source && running) {
        analyser.getByteFrequencyData(bins)
        for (let i = 1; i < 14; i++) low += bins[i]
        for (let i = 1; i < 160; i++) level += bins[i]
        low /= 13 * 255
        level /= 159 * 255
      } else if (running) {
        // No song file: breathe at the song's tempo (89 BPM)
        const ph = (t * 89.1) / 60
        low = 0.35 + 0.35 * Math.pow(Math.max(0, Math.cos(ph * Math.PI * 2)), 8)
        level = 0.4
      }
      const k = 1 - Math.exp(-dt * 8)
      music.energy += (low - music.energy) * k
      music.level += (level - music.level) * k
      music.slow += (music.energy - music.slow) * (1 - Math.exp(-dt * 0.8))
      // A beat: low end jumps above its recent average
      if (low > music.slow * 1.22 + 0.04 && t - music._last > 0.32) {
        music.beat = 1
        music._last = t
      }
      music.beat *= Math.exp(-dt * 5)
    },
  }
}
