// ─────────────────────────────────────────────
//  Calendar settings — tweak these freely
// ─────────────────────────────────────────────

// Doors unlock by HER local date, not yours.
export const TIMEZONE = 'America/Winnipeg'
export const YEAR = 2026

// Midnight Dec 1 in Winnipeg (CST = UTC-6)
export const START = Date.UTC(2026, 11, 1, 6, 0, 0)

// Your flight lands: 1:00 am Dec 24, Winnipeg time
export const LAND = Date.UTC(2026, 11, 24, 7, 0, 0)

// Order the doors appear in the 5×5 grid (25 sits in the centre).
// For a plain 1–25 layout use: Array.from({ length: 25 }, (_, i) => i + 1)
export const DOOR_ORDER = [
  7, 19, 2, 14, 23,
  11, 4, 21, 9, 16,
  1, 13, 25, 6, 18,
  10, 22, 3, 15, 8,
  20, 12, 24, 5, 17,
]

// Doors that use the black style. 24 & 25 get the "finale" style automatically.
export const DARK_DOORS = [4, 7, 8, 12, 14, 16, 20, 21]

// Add #marc-preview (or ?marc-preview) to the URL to unlock every door.
// Nothing opened in preview mode is saved.
export const PREVIEW_PATTERN = /marc-?preview/i

// Saved in her browser so opened doors stay opened.
// (Same key as the first HTML version, so her progress carries over.)
export const STORAGE_KEY = 'advent-opened-v1'

export const FROM = 'Marc'

// From this door on (up to 24) the calendar "breaks" and shows the glitch screen.
export const BROKEN_FROM = 17

// Door 25 = the VR finale. It ignores the date and only unlocks with the
// secret tap: tap the big title 5 times quickly, any time after LAND.
// The unlock is saved in that browser only, so do it on HER Quest.
export const SECRET_DOOR = 25
export const SECRET_TAPS = 5
export const UNLOCK_KEY = 'advent-unlock-25'
