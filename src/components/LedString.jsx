import { useEffect, useRef, useState } from 'react'
import { LED_GEOMETRY } from '../fx/ledGeometry'
import './LedString.css'

/** Christmas string lights across the top. WebGPU glow, CSS bulbs as fallback. */
export default function LedString({ paused = false }) {
  const canvasRef = useRef(null)
  const ledsRef = useRef(null)
  const [mode, setMode] = useState('css')
  const [width, setWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 390))

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    let cancelled = false
    import('../fx/ledString')
      .then((m) => m.createLedString(canvasRef.current))
      .then((leds) => {
        if (cancelled) return leds.dispose()
        ledsRef.current = leds
        setMode('gpu')
      })
      .catch(() => {
        /* CSS bulbs stay */
      })
    return () => {
      cancelled = true
      ledsRef.current?.dispose()
    }
  }, [])

  // Save battery while a door is open
  useEffect(() => {
    const leds = ledsRef.current
    if (!leds) return
    if (paused) leds.stop()
    else leds.start()
  }, [paused, mode])

  // Same geometry as the shader, for the CSS fallback
  const { spacing, sag, top, swags } = LED_GEOMETRY
  const count = Math.max(4, Math.round(width / spacing))
  const span = width / swags
  const bulbs = Array.from({ length: count }, (_, i) => {
    const x = ((i + 0.5) / count) * width
    const local = (x % span) / span
    return { x, y: top + sag * 4 * local * (1 - local) + 7, i }
  })

  return (
    <div className={`leds leds--${mode}`} aria-hidden="true">
      <canvas ref={canvasRef} className="leds__canvas" />
      <div className="leds__fallback">
        {bulbs.map((b) => (
          <span
            key={b.i}
            className={`leds__bulb leds__bulb--${b.i % 3}`}
            style={{ left: b.x, top: b.y, animationDelay: `${(-b.i * 0.41).toFixed(2)}s` }}
          />
        ))}
      </div>
    </div>
  )
}
