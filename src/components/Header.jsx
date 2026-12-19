import { BROKEN_FROM, LAND, START } from '../config'
import { formatShort } from '../lib/time'
import { signalOn } from '../lib/signal'
import './Header.css'

function split(ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    mins: Math.floor((s % 3600) / 60),
    secs: s % 60,
  }
}

const pad = (n) => String(n).padStart(2, '0')

// Swap some letters for block characters so the line looks corrupted;
// fewer as the signal gets stronger
function corruptSome(text, pct) {
  const every = Math.max(4, Math.round(4 + pct / 9))
  return text.replace(/[a-z]/gi, (c, i) => (i % every === 2 ? '▒' : c))
}

export default function Header({ now, today, preview, onSecretTap }) {
  const landed = now >= LAND
  const left = split(LAND - now)

  let sub
  if (landed) sub = 'Look up from your phone.'
  else if (today === 0 && !preview) sub = `Door 1 opens in ${formatShort(START - now)}.`
  // the signal comes back a little more each day (a few letters still corrupted until it's whole)
  else if (today >= BROKEN_FROM && !preview) {
    const pct = signalOn(today)
    const line = `Signal ${pct}% · Door ${today} is open. Go on, tap it.`
    sub = pct >= 100 ? line : corruptSome(line, pct)
  }
  else sub = `Door ${Math.min(Math.max(today, 1), 25)} is open. Go on, tap it.`

  return (
    <header className="header">
      <p className="header__eyebrow">For you, from Marc</p>
      <h1 className="header__title" onClick={onSecretTap}>{landed ? 'I’m here.' : 'Until I land in Winnipeg'}</h1>

      {landed ? (
        <div className="header__landed">Merry Christmas</div>
      ) : (
        <div className="countdown-tiles" role="timer" aria-label={`${left.days} days ${left.hours} hours ${left.mins} minutes`}>
          {[
            [left.days, 'days'],
            [pad(left.hours), 'hours'],
            [pad(left.mins), 'mins'],
            [pad(left.secs), 'secs'],
          ].map(([value, label]) => (
            <div key={label} className="countdown-tiles__tile">
              <b>{value}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}

      <p className="header__sub">{sub}</p>
    </header>
  )
}
