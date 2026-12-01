import { LAND, START } from '../config'
import { formatCountdown, formatShort } from '../lib/time'
import './Header.css'

export default function Header({ now, today, preview }) {
  const landed = now >= LAND

  let title = 'Until I land in Winnipeg'
  let big = formatCountdown(LAND - now)
  let sub

  if (landed) {
    title = 'I’m here.'
    big = 'Merry Christmas'
    sub = 'Look up from your phone.'
  } else if (today === 0 && !preview) {
    sub = `Door 1 opens in ${formatShort(START - now)}.`
  } else {
    sub = `Door ${Math.min(Math.max(today, 1), 25)} is open. Go on, tap it.`
  }

  return (
    <header className="header">
      <p className="header__eyebrow">For you, from Marc</p>
      <h1 className="header__title">{title}</h1>
      <div className="header__countdown">{big}</div>
      <p className="header__sub">{sub}</p>
    </header>
  )
}
