// Speed ramps. Nothing in the film moves at a constant speed:
// things arrive fast and settle slowly, and leave slowly then accelerate away.
export const clamp01 = (x) => Math.max(0, Math.min(1, x))
export const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x))
export const inExpo = (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10))
export const inOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const outCubic = (x) => 1 - Math.pow(1 - x, 3)
export const inCubic = (x) => x * x * x
export const outBack = (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2)
/** progress of a window [start, start+dur] at time t, 0..1 */
export const span = (t, start, dur) => clamp01((t - start) / dur)
