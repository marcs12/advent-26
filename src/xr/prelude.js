/**
 * Before the song: darkness, then a ball of light in front of her, like a
 * dandelion. She swipes it away with her hand, its seeds scatter, the world
 * opens and the music swells in.
 *
 *   off   no prelude (the film is running, or a preview started mid-film)
 *   dark  the first seconds in the headset
 *   ball  the light is there, waiting for her hand
 *   away  it's blown away; the film has started underneath
 */
export const DARK = 2.5 // seconds of darkness after putting it on
export const AUTO_AT = 40 // if nothing happens, a breeze takes it after this long

export const prelude = { phase: 'off', t: 0, progress: 0, awayAt: 0, onDone: null }
if (typeof window !== 'undefined') window.__prelude = prelude // for checking it in the console

export function beginPrelude(onDone) {
  Object.assign(prelude, { phase: 'dark', t: 0, progress: 0, awayAt: 0, onDone })
}

export function skipPrelude() {
  prelude.phase = 'off'
}

/** How hidden the world is (1 = black). */
export function veil() {
  const P = prelude
  if (P.phase === 'off') return 0
  if (P.phase !== 'away') return 1
  const k = Math.min(1, Math.max(0, (P.t - P.awayAt - 0.5) / 4.5))
  return 1 - k * k * (3 - 2 * k)
}
