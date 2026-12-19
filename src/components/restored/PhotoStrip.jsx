import { useState } from 'react'
import './PhotoStrip.css'

/** A photo-booth strip: the flash goes, and each frame develops one after another. Tap to print it again. */
export default function PhotoStrip({ photos = [], footer }) {
  const [take, setTake] = useState(0)
  return (
    <button className="strip" key={take} onClick={() => setTake((n) => n + 1)} aria-label="Photo strip, tap to print again">
      {photos.map((src, i) => (
        <span key={src} className="strip__frame" style={{ '--i': i }}>
          <img src={src} alt="" draggable="false" />
          <span className="strip__flash" />
        </span>
      ))}
      {footer && <span className="strip__foot">{footer}</span>}
    </button>
  )
}
