// The calendar "broke" (signal lost); now it's coming back, a little more each
// day, until Dec 24 when Marc is actually there. Used by the header and by
// <Recovered> at the top of doors 12, 14 and 17–24.
export const SIGNAL = { 12: 9, 14: 17, 17: 31, 18: 44, 19: 56, 20: 67, 21: 78, 22: 88, 23: 96, 24: 100 }

/** Signal strength (%) on a given calendar day. */
export function signalOn(day) {
  let best = 0
  for (const [d, pct] of Object.entries(SIGNAL)) if (day >= Number(d)) best = pct
  return best
}
