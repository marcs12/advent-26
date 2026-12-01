import Door from './Door'
import { DOOR_ORDER } from '../config'
import './DoorGrid.css'

export default function DoorGrid({ today, opened, isUnlocked, onOpen, onLocked }) {
  return (
    <div className="door-grid" aria-label="Advent calendar doors">
      {DOOR_ORDER.map((n) => (
        <Door
          key={n}
          n={n}
          isToday={n === today}
          isOpened={opened.has(n)}
          isUnlocked={isUnlocked(n)}
          onOpen={onOpen}
          onLocked={onLocked}
        />
      ))}
    </div>
  )
}
