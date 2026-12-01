import { useState } from 'react'
import Star from './Star'
import { DARK_DOORS } from '../config'
import './Door.css'

export default function Door({ n, isToday, isOpened, isUnlocked, onOpen, onLocked }) {
  const [swinging, setSwinging] = useState(false)
  const [wiggling, setWiggling] = useState(false)

  const style = n >= 24 ? 'door--finale' : DARK_DOORS.includes(n) ? 'door--dark' : ''

  function handleClick(e) {
    if (!isUnlocked) {
      setWiggling(true)
      onLocked(n)
      return
    }
    // First time: swing the door while the light show plays
    if (!isOpened) setSwinging(true)
    onOpen(n, !isOpened, e.currentTarget)
  }

  const classes = [
    'door',
    style,
    swinging && !isOpened && 'is-swinging',
    wiggling && 'is-wiggling',
    isToday && !isOpened && 'is-today',
    !isUnlocked && 'is-locked',
    isOpened && 'is-opened',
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
      onAnimationEnd={(e) => e.animationName === 'door-wiggle' && setWiggling(false)}
    >
      {/* What's behind the door */}
      <span className="door__inside">
        <b>{n}</b>
        <Star />
      </span>

      {/* The door itself — gone once opened */}
      {!isOpened && (
        <span className="door__leaf">
          <span className="door__num">{n}</span>
          {n === 25 && <Star />}
        </span>
      )}
    </button>
  )
}
