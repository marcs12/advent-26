import { useEffect, useRef, useState } from 'react'
import { useDay } from '../../days/DayContext'
import { signalOn } from '../../lib/signal'
import './Recovered.css'

/**
 * The top of every door that used to show "signal lost". A burst of the same
 * static, then it clears: "transmission recovered", the signal bar filling a
 * little more than yesterday. Tap to skip. Then the door's contents.
 *
 *   <Recovered label="Calgary, April 28">…the door…</Recovered>
 */
const STATIC = ' .:-=+*#%@░▒▓'

export default function Recovered({ label, children }) {
  const { day } = useDay()
  const pct = signalOn(day)
  const [phase, setPhase] = useState('static') // static → clear → done
  const canvasRef = useRef(null)

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const a = setTimeout(() => setPhase('clear'), reduce ? 0 : 1100)
    const b = setTimeout(() => setPhase('done'), reduce ? 0 : 2300)
    return () => (clearTimeout(a), clearTimeout(b))
  }, [])

  // the static, thinning out as the signal locks on
  useEffect(() => {
    if (phase === 'done') return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(devicePixelRatio || 1, 2)
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const t0 = performance.now()
    let raf = 0
    let last = 0
    const draw = (t) => {
      raf = requestAnimationFrame(draw)
      if (t - last < 60) return
      last = t
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const k = Math.min(1, (t - t0) / 2200)
      ctx.fillStyle = '#0b0607'
      ctx.fillRect(0, 0, w, h)
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace'
      ctx.textBaseline = 'top'
      const density = 0.55 * (1 - k) + 0.04
      for (let y = 0; y < h; y += 12) {
        for (let x = 0; x < w; x += 9) {
          if (Math.random() > density) continue
          ctx.fillStyle = `rgba(255, ${180 + Math.random() * 60}, ${190 + Math.random() * 50}, ${0.15 + Math.random() * 0.45})`
          ctx.fillText(STATIC[(Math.random() * STATIC.length) | 0], x, y)
        }
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [phase === 'done'])

  const bars = 10
  const lit = Math.round((pct / 100) * bars)
  return (
    <>
      {phase !== 'done' ? (
        <button className={`recovered is-${phase}`} onClick={() => setPhase('done')} aria-label="Skip">
          <canvas ref={canvasRef} className="recovered__static" />
          <span className="recovered__text">
            {phase === 'static' ? (
              <>
                <b>Reconnecting…</b>
                <small>door {day} · searching for signal</small>
              </>
            ) : (
              <>
                <b>Transmission recovered</b>
                <small>{label}</small>
              </>
            )}
          </span>
        </button>
      ) : null}
      <div className={`recovered__badge ${phase === 'done' ? 'is-in' : ''}`} aria-label={`Signal ${pct} percent`}>
        <span className="recovered__bars" aria-hidden="true">
          {Array.from({ length: bars }, (_, i) => (
            <i key={i} className={i < lit ? 'on' : ''} />
          ))}
        </span>
        <span>{pct >= 100 ? 'Signal restored' : `Signal ${pct}%`}</span>
        {label && <em>{label}</em>}
      </div>
      <div className={`recovered__body ${phase === 'done' ? 'is-in' : ''}`}>{children}</div>
    </>
  )
}
