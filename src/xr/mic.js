/**
 * The microphone, for one moment: she blows out her birthday candles.
 * Blowing into the headset mic is a loud low rumble (wind on the capsule),
 * so we listen to the low end against the room's own quiet.
 */
let stream = null
let analyser = null
let bins = null
let floor = 0.08
export const mic = { on: false, breath: 0, key: false }

// Mac preview: hold Space to blow
if (typeof window !== 'undefined') {
  addEventListener('keydown', (e) => e.code === 'Space' && (e.preventDefault(), (mic.key = true)))
  addEventListener('keyup', (e) => e.code === 'Space' && (mic.key = false))
}

export async function micPermission() {
  try {
    return (await navigator.permissions.query({ name: 'microphone' })).state
  } catch {
    return 'unknown'
  }
}

export async function openMic(ctx) {
  if (stream) return true
  if (!ctx || !navigator.mediaDevices?.getUserMedia) return false
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // echo cancellation keeps the song (from the headset's speakers) out of it;
      // noise suppression would remove exactly the wind noise we want
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
    })
    const src = ctx.createMediaStreamSource(stream)
    analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    analyser.smoothingTimeConstant = 0.25
    const mute = ctx.createGain()
    mute.gain.value = 0 // keep it processing, never audible (no feedback)
    src.connect(analyser).connect(mute).connect(ctx.destination)
    bins = new Uint8Array(analyser.frequencyBinCount)
    mic.on = true
    return true
  } catch (e) {
    console.warn('No microphone, she can brush it away instead', e)
    return false
  }
}

export function closeMic() {
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  analyser = null
  mic.on = false
  mic.breath = 0
}

/** 0 = quiet, 1 = blowing hard. Call once per frame. */
export function readBreath(dt) {
  if (!analyser) return mic.key ? (mic.breath = 1) : (mic.breath = 0)
  analyser.getByteFrequencyData(bins)
  let low = 0
  let high = 0
  for (let i = 1; i < 6; i++) low += bins[i] // ~90–550 Hz: the wind rumble
  for (let i = 20; i < 90; i++) high += bins[i] // ~2–8 kHz: the hiss
  low /= 5 * 255
  high /= 70 * 255
  const e = low * 0.75 + high * 0.25
  // Follow the room (and any song that leaks in): quickly down, slowly up,
  // so a breath of a second or two stands out above it
  floor += (e - floor) * Math.min(1, dt * (e < floor ? 3 : 0.25))
  const b = mic.key ? 1 : Math.max(0, Math.min(1, (e - floor - 0.08) / 0.28))
  mic.breath += (b - mic.breath) * Math.min(1, dt * 12)
  return mic.breath
}
