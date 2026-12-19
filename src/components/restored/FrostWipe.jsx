import { useEffect, useRef, useState } from 'react'
import './FrostWipe.css'

/** A clip behind frosted glass: wipe the frost away with your finger to see it. */
export default function FrostWipe({ src, poster, caption, hint = 'wipe the frost away' }) {
  const canvasRef = useRef(null)
  const videoRef = useRef(null)
  const [clear, setClear] = useState(false)

  useEffect(() => {
    const c = canvasRef.current
    const ctx = c.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = c.clientWidth * dpr
    c.height = c.clientHeight * dpr
    ctx.scale(dpr, dpr)
    const w = c.clientWidth
    const h = c.clientHeight
    // frost: a pale wash with crystals feathering in from the edges
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, Math.max(w, h) * 0.7)
    g.addColorStop(0, 'rgba(222, 238, 250, 0.9)')
    g.addColorStop(1, 'rgba(240, 248, 255, 0.98)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.lineWidth = 0.8
    for (let k = 0; k < 70; k++) {
      let x = Math.random() * w
      let y = Math.random() * h
      let a = Math.random() * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let s = 0; s < 6; s++) {
        a += (Math.random() - 0.5) * 1.2
        x += Math.cos(a) * 9
        y += Math.sin(a) * 9
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'destination-out'
  }, [])

  useEffect(() => {
    const v = videoRef.current
    v.play().catch(() => {})
    return () => v.pause()
  }, [])

  function wipe(e) {
    if (clear) return
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const ctx = c.getContext('2d')
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const brush = ctx.createRadialGradient(x, y, 0, x, y, 34)
    brush.addColorStop(0, 'rgba(0,0,0,1)')
    brush.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = brush
    ctx.beginPath()
    ctx.arc(x, y, 34, 0, Math.PI * 2)
    ctx.fill()
    // mostly clear? then the rest melts away
    if (Math.random() < 0.15) {
      const data = ctx.getImageData(0, 0, c.width, c.height).data
      let left = 0
      for (let i = 3; i < data.length; i += 64) if (data[i] > 60) left++
      if (left / (data.length / 64) < 0.45) setClear(true)
    }
  }

  return (
    <figure className={`frost ${clear ? 'is-clear' : ''}`}>
      <video ref={videoRef} src={src} poster={poster} muted loop playsInline preload="auto" />
      <canvas ref={canvasRef} className="frost__glass" onPointerMove={wipe} onPointerDown={wipe} />
      {!clear && <span className="frost__hint">{hint}</span>}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
