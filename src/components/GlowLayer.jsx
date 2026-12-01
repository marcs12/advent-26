import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import './GlowLayer.css'

// Keep in sync with GLOW_TIMING in fx/doorGlow.js
const REVEAL_MS = 1050
const END_MS = 1600

/**
 * Full-screen light layer for the door-opening transition.
 * WebGPU radiance cascades when available, a CSS bloom otherwise.
 *
 *   glowRef.current.play(doorButton, () => openSheet())
 */
const GlowLayer = forwardRef(function GlowLayer(_, ref) {
  const canvasRef = useRef(null)
  const glowRef = useRef(null)
  const [phase, setPhase] = useState('idle') // idle | playing | fading
  const [origin, setOrigin] = useState({ x: 0, y: 0 })
  const [mode, setMode] = useState('css')

  // Warm up WebGPU shortly after load so the first tap is instant
  useEffect(() => {
    let cancelled = false
    const id = setTimeout(() => {
      import('../fx/doorGlow')
        .then((m) => m.createDoorGlow(canvasRef.current))
        .then((glow) => {
          if (cancelled) return glow.dispose()
          glowRef.current = glow
          setMode('gpu')
        })
        .catch(() => {
          /* CSS bloom stays */
        })
    }, 700)
    return () => {
      cancelled = true
      clearTimeout(id)
      glowRef.current?.dispose()
    }
  }, [])

  useImperativeHandle(ref, () => ({
    play(selectedEl, onReveal) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (reduce || !selectedEl) {
        onReveal()
        return
      }

      const doorEls = [...document.querySelectorAll('.door')]
      const reveal = () => {
        setPhase('fading')
        onReveal()
      }

      if (glowRef.current) {
        setPhase('playing')
        glowRef.current
          .play(doorEls, selectedEl, reveal)
          .catch(() => reveal())
          .finally(() => setPhase('idle'))
        return
      }

      // CSS fallback: bloom from the door + doors light up in a wave
      const r = selectedEl.getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const diag = Math.hypot(window.innerWidth, window.innerHeight)
      doorEls.forEach((el) => {
        const d = el.getBoundingClientRect()
        const dist = Math.hypot(d.left + d.width / 2 - cx, d.top + d.height / 2 - cy)
        el.style.setProperty('--glow-delay', `${(0.3 + (dist / diag) * 1.1).toFixed(2)}s`)
      })
      document.body.classList.add('is-glowing')
      setOrigin({ x: cx, y: cy })
      setPhase('playing')
      setTimeout(reveal, REVEAL_MS)
      setTimeout(() => {
        setPhase('idle')
        document.body.classList.remove('is-glowing')
      }, END_MS)
    },
  }))

  return (
    <div className={`glow glow--${mode} is-${phase}`} aria-hidden="true">
      <canvas ref={canvasRef} className="glow__canvas" />
      <div className="glow__bloom" style={{ '--x': `${origin.x}px`, '--y': `${origin.y}px` }} />
    </div>
  )
})

export default GlowLayer
