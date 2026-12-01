import { TIMEZONE, YEAR } from '../config'

const dateParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})

/**
 * Which December day it is in the calendar's timezone.
 * 0 = before Dec 1, 1–31 = that December day, 99 = after December.
 */
export function calendarDay(date = new Date()) {
  const parts = dateParts.formatToParts(date)
  const get = (type) => Number(parts.find((p) => p.type === type).value)
  const year = get('year')
  const month = get('month')
  const day = get('day')

  if (year < YEAR || (year === YEAR && month < 12)) return 0
  if (year === YEAR && month === 12) return day
  return 99
}

const pad = (n) => String(n).padStart(2, '0')

/** "23d 04h 10m", or "04h 10m 33s" on the last day */
export function formatCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}h ${pad(m)}m ${pad(s % 60)}s`
}

/** "2h 5m" or "5m 12s" */
export function formatShort(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`
}
