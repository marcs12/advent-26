import { useRef, useState } from 'react'
import './CakeOff.css'

/** "Whose cake was better?" Her button doesn't want to be pressed. */
export default function CakeOff({ photo, caption }) {
  const [dodges, setDodges] = useState(0)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [verdict, setVerdict] = useState(null)
  const area = useRef(null)
  const caught = useRef(false) // was it already worn out when this tap began?
  const DODGES = 3

  function dodge(e) {
    caught.current = dodges >= DODGES
    if (verdict || dodges >= DODGES) return
    e.preventDefault()
    const box = area.current.getBoundingClientRect()
    const nx = (Math.random() - 0.5) * (box.width - 130)
    const ny = (Math.random() - 0.5) * 70
    setPos({ x: nx, y: ny })
    setDodges((n) => n + 1)
  }

  return (
    <div className="cakeoff">
      <figure className="cakeoff__photo">
        <img src={photo} alt="Our Valentine’s cakes" />
        {caption && <figcaption>{caption}</figcaption>}
      </figure>

      <p className="cakeoff__q">Official ruling: whose cake was better?</p>
      <div className="cakeoff__area" ref={area}>
        {verdict ? (
          <p className="cakeoff__verdict">{verdict}</p>
        ) : (
          <>
            <button
              className="cakeoff__btn"
              style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
              onPointerDown={dodge}
              onClick={() => caught.current && setVerdict('Okay okay. It’s a tie. (Mine was better.)')}
            >
              {dodges >= DODGES ? 'Jo’s (fine, you caught it)' : 'Jo’s'}
            </button>
            <button className="cakeoff__btn is-mine" onClick={() => setVerdict('Correct. The judges agree. 🎂')}>
              Marc’s
            </button>
          </>
        )}
      </div>
    </div>
  )
}
