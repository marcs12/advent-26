import { useState } from 'react'
import './Postcards.css'

/** Swipeable postcards; tap one to turn it over and read the back. */
export default function Postcards({ cards = [] }) {
  const [flipped, setFlipped] = useState({})
  return (
    <div className="postcards" aria-label="Postcards, swipe sideways, tap to turn over">
      {cards.map((c, i) => (
        <button
          key={c.src}
          className={`postcard ${flipped[i] ? 'is-flipped' : ''}`}
          style={{ '--tilt': `${[-2, 1.5, -1, 2, -1.5][i % 5]}deg` }}
          onClick={() => setFlipped((f) => ({ ...f, [i]: !f[i] }))}
        >
          <span className="postcard__inner">
            <span className="postcard__front">
              <img src={c.src} alt={c.place} loading={i < 2 ? 'eager' : 'lazy'} draggable="false" />
              <span className="postcard__place">{c.place}</span>
            </span>
            <span className="postcard__back">
              <span className="postcard__stamp">
                <img src={c.src} alt="" />
              </span>
              <span className="postcard__mark">{c.postmark}</span>
              <span className="postcard__text">{c.text}</span>
              <span className="postcard__to">
                To: Jo
                <br />
                Winnipeg, MB
              </span>
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}
