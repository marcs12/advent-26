import { SCENES, SONG } from './film'

/** '3:02.6' → 182.6 (numbers pass through) */
export function toSeconds(v) {
  if (typeof v === 'number') return v
  const [m, s] = v.split(':')
  return Number(m) * 60 + Number(s)
}

export const SONG_START = toSeconds(SONG.start)
export const SONG_END = toSeconds(SONG.end)

/** Film time 0 = SONG.start. Each scene runs until the next one starts. */
export const TIMELINE = SCENES.map((scene, index) => {
  const start = toSeconds(scene.from) - SONG_START
  const next = SCENES[index + 1]
  const end = (next ? toSeconds(next.from) : SONG_END) - SONG_START
  return { ...scene, index, start, end, length: end - start }
})

export const RUNTIME = SONG_END - SONG_START

export function sceneAt(t) {
  return TIMELINE.find((s) => t < s.end) ?? TIMELINE.at(-1)
}

/** 0→1 fade in over `fin` seconds, hold, 1→0 fade out over `fout` before `length`. */
export function envelope(lt, length, fin = 2, fout = 2) {
  if (lt < 0 || lt > length) return 0
  const a = Math.min(1, lt / fin)
  const b = Math.min(1, (length - lt) / fout)
  return smooth(Math.min(a, b))
}

export const smooth = (x) => x * x * (3 - 2 * x)
export const clamp01 = (x) => Math.max(0, Math.min(1, x))

export const formatTime = (s) => {
  s = Math.max(0, s)
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

/** 1 = the virtual world is fully there. Falls to 0 during the finale,
 *  revealing her real room (passthrough) on the Quest. */
export function worldAlpha(t) {
  const f = TIMELINE.find((s) => s.type === 'finale')
  if (!f) return 1
  return 1 - smooth(clamp01((t - (f.start + 11)) / 10))
}
