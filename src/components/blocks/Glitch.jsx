import { useEffect, useRef, useState } from 'react'
import { useDay } from '../../days/DayContext'
import './Glitch.css'

/**
 * Shown for any door without a day file: the calendar "breaks".
 * Looks like a real error on purpose. No hints about Door 25.
 *
 * It gets worse the closer it gets to Dec 24:
 *   early doors (12, 14)  → a flicker
 *   Dec 17 onwards        → full static
 */

const STATIC = ' .:-=+*#%@░▒▓'

const hex = (n) => '0x' + n.toString(16).toUpperCase().padStart(2, '0')

export default function Glitch() {
  const { day } = useDay()
  const level = day >= 17 ? Math.min(1, 0.45 + (day - 17) * 0.08) : 0.2
  const canvasRef = useRef(null)
  const [attempt, setAttempt] = useState(1)

  // ASCII static
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = 0

    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function draw(t) {
      raf = requestAnimationFrame(draw)
      if (t - last < 66) return // ~15fps looks more "broken" than smooth
      last = t
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const cell = 9
      ctx.fillStyle = '#0b0607'
      ctx.fillRect(0, 0, w, h)
      ctx.font = `${cell + 2}px "JetBrains Mono", monospace`
      ctx.textBaseline = 'top'

      // A rolling band of heavier noise, like a bad signal
      const band = ((t / 1400) % 1.4) * h - h * 0.2
      for (let y = 0; y < h; y += cell + 3) {
        const inBand = Math.abs(y - band) < h * 0.12
        const density = (inBand ? 0.85 : 0.35) * level
        const shift = inBand ? (Math.random() - 0.5) * 18 : 0
        for (let x = 0; x < w; x += cell) {
          if (Math.random() > density) continue
          const c = STATIC[(Math.random() * STATIC.length) | 0]
          const a = 0.15 + Math.random() * 0.5
          ctx.fillStyle = Math.random() < 0.06 ? `rgba(255,70,90,${a})` : `rgba(240,225,215,${a})`
          ctx.fillText(c, x + shift, y)
        }
      }
    }

    resize()
    if (reduce) draw(0)
    else raf = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [level])

  // "Retrying…" counter that never succeeds
  useEffect(() => {
    const id = setInterval(() => setAttempt((a) => a + 1), 2600)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="glitch" style={{ '--glitch-level': level }}>
      <h2 className="glitch__title" id="sheet-title" data-text="Signal lost">
        Signal lost
      </h2>

      <div className="glitch__screen">
        <canvas ref={canvasRef} className="glitch__static" aria-hidden="true" />
        <pre className="glitch__log" aria-label={`Door ${day} failed to load`}>
          <span className="glitch__prompt">$</span> open door --day {day}
          {'\n'}
          <span className="glitch__err">ERR</span> door_{day}: connection interrupted
          {'\n'}
          {'  '}code {hex(day)} · relay timed out
          {'\n'}
          {'  '}retrying… attempt {attempt}
          <span className="glitch__cursor">▌</span>
        </pre>
      </div>

      <p className="glitch__foot">advent-26 · build 1.{day}.0</p>
    </div>
  )
}
