import { useRef } from 'react'
import './LivePhotos.css'

/** A camera roll: photos, and Live Photos that move while you hold them. */
export default function LivePhotos({ items = [] }) {
  return (
    <div className="roll">
      {items.map((it) => (it.video ? <Live key={it.video} {...it} /> : <img key={it.src} className="roll__tile" src={it.src} alt="" loading="lazy" draggable="false" />))}
    </div>
  )
}

function Live({ video, poster }) {
  const ref = useRef(null)
  const play = () => {
    const v = ref.current
    v.currentTime = 0
    v.play().catch(() => {})
    v.parentElement.classList.add('is-live')
  }
  const stop = () => {
    ref.current.pause()
    ref.current.parentElement.classList.remove('is-live')
  }
  return (
    <span className="roll__tile roll__live" onPointerDown={play} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}>
      <video ref={ref} src={video} poster={poster} muted playsInline loop preload="metadata" />
      <span className="roll__badge">◎ LIVE</span>
    </span>
  )
}
