import { useRef, useState } from 'react'
import './Throwback.css'

/*
  Swipeable polaroid throwback.

  import p1 from '../assets/media/photo-06.jpg'
  <Throwback
    title="Throwback"
    photos={[{ src: p1, caption: 'That trip', date: 'Oct 2026' }, ...]}
  >
    Optional intro line.
  </Throwback>
*/
export default function Throwback({ title, photos = [], children }) {
  const trackRef = useRef(null)
  const [index, setIndex] = useState(0)

  function handleScroll() {
    const track = trackRef.current
    const i = Math.round(track.scrollLeft / track.clientWidth)
    if (i !== index) setIndex(i)
  }

  function go(i) {
    const track = trackRef.current
    const next = Math.max(0, Math.min(photos.length - 1, i))
    track.children[next]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }

  return (
    <>
      {title && <h2 className="sheet__title" id="sheet-title">{title}</h2>}
      {children && <p>{children}</p>}

      <div
        className="throwback"
        ref={trackRef}
        onScroll={handleScroll}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(index + 1)
          if (e.key === 'ArrowLeft') go(index - 1)
        }}
        tabIndex={0}
        aria-label="Photo throwback, swipe sideways"
      >
        {photos.map((p, i) => (
          <figure key={p.src} className="polaroid" style={{ '--tilt': `${[-2.2, 1.6, -1.2, 2.4, -1.8][i % 5]}deg` }}>
            <img src={p.src} alt={p.caption || `Photo ${i + 1}`} loading={i < 2 ? 'eager' : 'lazy'} draggable="false" />
            {(p.caption || p.date) && (
              <figcaption>
                {p.caption && <span className="polaroid__caption">{p.caption}</span>}
                {p.date && <span className="polaroid__date">{p.date}</span>}
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      <div className="throwback__nav">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous photo">
          ‹
        </button>
        <div className="throwback__dots" aria-hidden="true">
          {photos.map((_, i) => (
            <span key={i} className={i === index ? 'is-active' : ''} />
          ))}
        </div>
        <button type="button" onClick={() => go(index + 1)} disabled={index === photos.length - 1} aria-label="Next photo">
          ›
        </button>
      </div>
    </>
  )
}
