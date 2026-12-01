import { useEffect, useRef, useState } from 'react'
import './VideoReel.css'

/*
  "Now showing" reel of short clips. Swipe between them; the visible one plays.

  import clip from '../assets/media/clip-01.mp4'
  import poster from '../assets/media/clip-01-poster.jpg'
  <VideoReel title="Now showing" film="Us (2026)" clips={[{ src: clip, poster, caption: '...' }]} />
*/
export default function VideoReel({ title, film, clips = [], children }) {
  const trackRef = useRef(null)
  const videoRefs = useRef([])
  const [index, setIndex] = useState(0)
  const [sound, setSound] = useState(false)

  // Play the clip in view, pause the rest
  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (!v) return
      if (i === index) {
        v.muted = !sound
        v.play().catch(() => {})
      } else {
        v.pause()
      }
    })
  }, [index, sound])

  // Pause everything when the door closes
  useEffect(() => {
    const videos = videoRefs.current
    return () => videos.forEach((v) => v?.pause())
  }, [])

  function handleScroll() {
    const track = trackRef.current
    const i = Math.round(track.scrollLeft / track.clientWidth)
    if (i !== index) setIndex(i)
  }

  return (
    <>
      {title && <h2 className="sheet__title" id="sheet-title">{title}</h2>}
      {children && <p>{children}</p>}

      <div className="reel">
        <div className="reel__marquee">
          <span>Now showing</span>
          <b>{film}</b>
        </div>

        <div className="reel__track" ref={trackRef} onScroll={handleScroll}>
          {clips.map((c, i) => (
            <figure key={c.src} className="reel__clip">
              <video
                ref={(el) => (videoRefs.current[i] = el)}
                src={c.src}
                poster={c.poster}
                playsInline
                muted
                loop
                preload={i === 0 ? 'auto' : 'metadata'}
                onClick={() => setSound((s) => !s)}
              />
              {c.caption && <figcaption>{c.caption}</figcaption>}
            </figure>
          ))}
        </div>

        <div className="reel__controls">
          <span>
            Scene {index + 1} of {clips.length}
          </span>
          <button type="button" onClick={() => setSound((s) => !s)}>
            {sound ? 'Sound off' : 'Sound on'}
          </button>
        </div>
      </div>
    </>
  )
}
