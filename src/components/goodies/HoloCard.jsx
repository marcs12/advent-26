import { useEffect, useRef, useState } from 'react'
import './HoloCard.css'

const MAX_TILT_DEG = 14
const clamp = (v, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v))

/**
 * Holographic trading card. Drag it (or tilt the phone) to catch the light.
 * Uses a WebGPU shader via vgpu when the phone supports it, CSS foil otherwise.
 *
 * Pass `photo` (an imported image) to make a photo card.
 *
 * <HoloCard
 *   title="You pulled a legendary."
 *   rarity="Legendary · 1 of 1"
 *   edition="#001"
 *   type="Girlfriend"
 *   name="Player 2"
 *   stats={[['Cuteness', '99'], ['Hug strength', '∞']]}
 *   flavor="Found in Winnipeg. Cannot be traded."
 * >
 *   Optional text under the card.
 * </HoloCard>
 */
export default function HoloCard({ title, rarity, edition, type, name, stats = [], flavor, photo, photoPosition = 'center', children }) {
  const cardRef = useRef(null)
  const canvasRef = useRef(null)
  const input = useRef({ x: 0, y: 0, active: false })
  const gpuState = useRef({ lx: 0, ly: 0, tx: 0, ty: 0, hover: 0.4 })
  const [mode, setMode] = useState('css') // 'css' until WebGPU is ready
  const [gyro, setGyro] = useState('off') // 'off' | 'on' | 'denied'

  // ── Try WebGPU (vgpu loads only if this card is shown) ──
  useEffect(() => {
    let cancelled = false
    let renderer
    import('./holo/renderer')
      .then((m) => m.createFoilRenderer(canvasRef.current, gpuState, { overlay: Boolean(photo) }))
      .then((r) => {
        if (cancelled) return r.dispose()
        renderer = r
        setMode('gpu')
      })
      .catch(() => {
        /* no WebGPU — CSS foil stays on */
      })
    return () => {
      cancelled = true
      renderer?.dispose()
    }
  }, [])

  // ── Smooth motion loop: moves the card and the light ──
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cur = { x: 0, y: 0, hover: 0.4 }
    let raf
    const start = performance.now()

    const step = (now) => {
      const t = (now - start) / 1000
      const i = input.current
      // When nobody's touching it, the light drifts slowly across the card
      const target = i.active
        ? { x: i.x, y: i.y, hover: 1 }
        : reduce
          ? { x: -0.3, y: -0.4, hover: 0.5 }
          : { x: 0.65 * Math.sin(t * 0.55), y: 0.5 * Math.sin(t * 0.37 + 1), hover: 0.55 }

      const k = i.active ? 0.18 : 0.04
      cur.x += (target.x - cur.x) * k
      cur.y += (target.y - cur.y) * k
      cur.hover += (target.hover - cur.hover) * 0.08

      const card = cardRef.current
      if (card) {
        const tilt = i.active ? 1 : 0.35
        card.style.transform = `rotateX(${-cur.y * MAX_TILT_DEG * tilt}deg) rotateY(${cur.x * MAX_TILT_DEG * tilt}deg)`
        card.style.setProperty('--lx', `${50 + cur.x * 50}%`)
        card.style.setProperty('--ly', `${50 + cur.y * 50}%`)
        card.style.setProperty('--hover', cur.hover.toFixed(3))
      }
      gpuState.current = { lx: cur.x, ly: cur.y, tx: cur.x * 0.2, ty: -cur.y * 0.2, hover: cur.hover }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])

  // ── Finger / mouse ──
  function handlePointer(e) {
    const r = cardRef.current.getBoundingClientRect()
    input.current = {
      x: clamp(((e.clientX - r.left) / r.width) * 2 - 1),
      y: clamp(((e.clientY - r.top) / r.height) * 2 - 1),
      active: true,
    }
  }
  function handleDown(e) {
    try { cardRef.current.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    handlePointer(e)
  }
  function handleUp() {
    if (gyro !== 'on') input.current.active = false
  }

  // ── Phone tilt (iOS asks permission on tap) ──
  useEffect(() => {
    if (gyro !== 'on') return
    let base = null
    const onTilt = (e) => {
      if (e.beta == null || e.gamma == null) return
      if (base == null) base = e.beta
      input.current = { x: clamp(e.gamma / 25), y: clamp((e.beta - base) / 25), active: true }
    }
    window.addEventListener('deviceorientation', onTilt)
    return () => {
      window.removeEventListener('deviceorientation', onTilt)
      input.current.active = false
    }
  }, [gyro])

  async function enableGyro() {
    try {
      const D = window.DeviceOrientationEvent
      if (D && typeof D.requestPermission === 'function') {
        const answer = await D.requestPermission()
        setGyro(answer === 'granted' ? 'on' : 'denied')
      } else {
        setGyro('on')
      }
    } catch {
      setGyro('denied')
    }
  }

  const canTilt = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window

  return (
    <>
      {title && <h2 className="sheet__title" id="sheet-title">{title}</h2>}

      <div className="holo">
        <div
          ref={cardRef}
          className={`holo__card holo__card--${mode} ${photo ? 'holo__card--photo' : ''}`}
          onPointerDown={handleDown}
          onPointerMove={(e) => (e.buttons || e.pointerType !== 'mouse' || input.current.active) && handlePointer(e)}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
          onPointerLeave={handleUp}
          role="img"
          aria-label={`Holographic card: ${name}, ${rarity}`}
        >
          {photo && (
            <img className="holo__photo" src={photo} alt="" style={{ objectPosition: photoPosition }} draggable="false" />
          )}

          <canvas ref={canvasRef} className="holo__gpu" />

          {/* Fallback foil for phones without WebGPU */}
          <div className="holo__css" aria-hidden="true">
            <svg className="holo__heart" viewBox="-60 -10 120 110">
              <path d="M0 96 C-30 70 -56 52 -56 26 C-56 8 -42 -4 -28 -4 C-14 -4 -4 6 0 16 C4 6 14 -4 28 -4 C42 -4 56 8 56 26 C56 52 30 70 0 96Z" />
            </svg>
          </div>

          {photo && <div className="holo__shade" aria-hidden="true" />}

          <div className="holo__glare" aria-hidden="true" />

          <div className="holo__content">
            <div className="holo__top">
              <span className="holo__rarity">{rarity}</span>
              {edition && <span className="holo__edition">{edition}</span>}
            </div>

            <div className="holo__middle">
              {type && <span className="holo__type">{type}</span>}
              <b className="holo__name">{name}</b>
            </div>

            <div className="holo__bottom">
              {stats.length > 0 && (
                <dl className="holo__stats">
                  {stats.map(([label, value]) => (
                    <div key={label} className="holo__stat">
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {flavor && <p className="holo__flavor">{flavor}</p>}
            </div>
          </div>
        </div>
      </div>

      <div className="holo__controls">
        <span>Drag the card to catch the light.</span>
        {canTilt && gyro === 'off' && (
          <button type="button" className="holo__tilt" onClick={enableGyro}>
            Use phone tilt
          </button>
        )}
        {gyro === 'on' && <span>Tilt your phone ✨</span>}
      </div>

      {children && <p className="holo__note">{children}</p>}
    </>
  )
}
