import { useState } from 'react'
import './PressedBook.css'

/** A little book: tap it open, and a photo is pressed inside like a flower. */
export default function PressedBook({ cover, photo, note, date }) {
  const [open, setOpen] = useState(false)
  return (
    <button className={`book ${open ? 'is-open' : ''}`} onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close the book' : 'Open the book'}>
      <span className="book__page">
        <img src={photo} alt="" draggable="false" />
        <span className="book__blossoms" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} style={{ '--i': i }} />
          ))}
        </span>
        {(note || date) && (
          <span className="book__note">
            {note}
            {date && <small>{date}</small>}
          </span>
        )}
      </span>
      <span className="book__cover">
        <span>{cover}</span>
        <small>tap to open</small>
      </span>
    </button>
  )
}
