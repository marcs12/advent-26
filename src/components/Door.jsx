import { useState } from 'react'
import Star from './Star'
import { DARK_DOORS } from '../config'
import './Door.css'

const SWING_MS = 650
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Door({ n, isToday, isOpened, isUnlocked, onOpen, onLocked }) {
  const [swinging, setSwinging] = useState(false)
  const [wiggling, setWiggling] = useState(false)

  const style = n >= 24 ? 'door--finale' : DARK_DOORS.includes(n) ? 'door--dark' : ''

  function handleClick() {
    if (!isUnlocked) {
      setWiggling(true)
      onLocked(n)
      return
    }
    if (isOpened) {
      onOpen(n, false)
      return
    }
    // First time: swing the door, then show what's inside
    setSwinging(true)
    setTimeout(() => {
      setSwinging(false)
      onOpen(n, true)
    }, reducedMotion() ? 0 : SWING_MS)
  }

  const classes = [
    'door',
    style,
    swinging && 'is-swinging',
    wiggling && 'is-wiggling',
    isToday && !isOpened && 'is-today',
  ]
    .filter(Boolean)
    .join(' ')

  const state = isOpened ? 'opened' : isUnlocked ? 'ready to open' : 'locked'

  return (
    <button
      type="button"
      className={classes}
      aria-label={`Door ${n}, ${state}`}
      onClick={handleClick}
      onAnimationEnd={() => setWiggling(false)}
    >
      {/* What's behind the door */}
      <span className="door__inside">
        <b>{n}</b>
        <Star />
      </span>

      {/* The door itself — gone once opened */}
      {!isOpened && (
        <span className="door__leaf">
          {n}
          {n === 25 && <Star />}
        </span>
      )}
    </button>
  )
}
