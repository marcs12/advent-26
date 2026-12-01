import { useEffect, useRef, useState } from 'react'
import './Galaxy.css'

/*
  A galaxy of stars that flows together into a heart. The bright core is her star.
  WebGPU (vgpu compute + bloom) when available, a canvas fallback otherwise.

  <Galaxy
    title="A sky full of us"
    starName="Her name here"
    registry={[['Location', 'Halfway between Vancouver and Winnipeg'], ['Visible', 'Every night']]}
  >
    Optional line under the sky.
  </Galaxy>
*/
export default function Galaxy({ title, starName, registry = [], children }) {
  const canvasRef = useRef(null)
  const fallbackRef = useRef(null)
  const [mode, setMode] = useState('loading')

  useEffect(() => {
    let cancelled = false
    let renderer
    if (!('gpu' in navigator)) {
      setMode('fallback')
      return
    }
    import('./galaxy/renderer')
      .then((m) => {
        renderer = m.createRenderer({ canvas: canvasRef.current })
        return renderer.ready
      })
      .then(() => !cancelled && setMode('gpu'))
      .catch(() => !cancelled && setMode('fallback'))
    return () => {
      cancelled = true
      try { renderer?.dispose() } catch { /* ignore */ }
    }
  }, [])

  useEffect(() => {
    if (mode !== 'fallback') return
    return drawFallbackSky(fallbackRef.current)
  }, [mode])

  return (
    <>
      {title && <h2 className="sheet__title" id="sheet-title">{title}</h2>}

      <div className={`galaxy galaxy--${mode}`}>
        <canvas
          ref={canvasRef}
          className="galaxy__gpu"
          aria-label="Thousands of stars flowing together into a heart. Drag to spin it."
        />
        <canvas ref={fallbackRef} className="galaxy__fallback" aria-hidden="true" />
        <span className="galaxy__hint">Drag to spin the sky</span>
      </div>

      {children && <p className="galaxy__note">{children}</p>}

      <div className="star-cert">
        <span className="star-cert__label">Star registry · No. 001</span>
        <b className="star-cert__name">{starName}</b>
        {registry.length > 0 && (
          <dl className="star-cert__rows">
            {registry.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </>
  )
}

/** Canvas 2D version: stars drift in from everywhere and settle into a heart. */
function drawFallbackSky(canvas) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const { width, height } = canvas.getBoundingClientRect()
  canvas.width = width * dpr
  canvas.height = height * dpr
  ctx.scale(dpr, dpr)

  const colors = ['#FF4B5C', '#FF8FA3', '#FFC2A8', '#FFD9B8', '#FFF3F0']
  const heart = (t) => [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]
  const scale = Math.min(width, height) / 40
  const stars = Array.from({ length: 520 }, (_, i) => {
    const ring = [1, 0.75, 0.5, 1.15][i % 4]
    const [hx, hy] = heart(Math.random() * Math.PI * 2)
    const jitter = (Math.random() - 0.5) * 1.6
    return {
      tx: width / 2 + (hx * ring + jitter) * scale,
      ty: height / 2 + (hy * ring + jitter) * scale,
      sx: Math.random() * width,
      sy: Math.random() * height,
      r: Math.random() < 0.08 ? 1.6 + Math.random() * 1.2 : 0.4 + Math.random() * 0.9,
      c: colors[i % colors.length],
      phase: Math.random() * Math.PI * 2,
    }
  })

  let raf
  const start = performance.now()
  const frame = (now) => {
    const t = Math.max(0, (now - start) / 1000)
    const k = 1 - Math.pow(1 - Math.min(1, t / 3.5), 3)
    ctx.fillStyle = '#0d0306'
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'lighter'
    for (const s of stars) {
      const x = s.sx + (s.tx - s.sx) * k
      const y = s.sy + (s.ty - s.sy) * k
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + s.phase)
      ctx.globalAlpha = tw
      ctx.fillStyle = s.c
      ctx.beginPath()
      ctx.arc(x, y, s.r, 0, Math.PI * 2)
      ctx.fill()
      if (s.r > 1.5) {
        ctx.globalAlpha = tw * 0.25
        ctx.beginPath()
        ctx.arc(x, y, s.r * 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // Her star in the middle
    const core = ctx.createRadialGradient(width / 2, height / 2 - scale * 2, 0, width / 2, height / 2 - scale * 2, Math.max(0.01, scale * 6 * k))
    core.addColorStop(0, 'rgba(255,245,240,0.95)')
    core.addColorStop(1, 'rgba(255,120,130,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = core
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}
