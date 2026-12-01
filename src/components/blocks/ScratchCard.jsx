import { useEffect, useRef, useState } from 'react'
import { useDay } from '../../days/DayContext'
import './blocks.css'

const BRUSH = 42           // finger width in px
const REVEAL_AT = 0.45     // reveal once 45% is scratched off
const COVER_TEXT = 'Scratch me'

/**
 * Scratch-off card. Whatever you put inside is hidden underneath.
 *
 * <ScratchCard title="Scratch this one">
 *   A voice note from me lands tonight.
 * </ScratchCard>
 */
export default function ScratchCard({ title, hint = 'Scratch it with your finger.', children }) {
  const { day, opened, mark } = useDay()
  const flag = `s${day}`
  const [revealed, setRevealed] = useState(opened.has(flag))
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    if (revealed) return
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const { width, height } = wrap.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1

    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.scale(dpr, dpr)

    // Paint the cover
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, '#c8202c')
    gradient.addColorStop(1, '#7a0a13')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)

    ctx.fillStyle = 'rgba(255,255,255,.18)'
    for (let y = 8; y < height; y += 18) {
      for (let x = ((y / 18) % 2) * 9 + 6; x < width; x += 18) {
        ctx.beginPath()
        ctx.arc(x, y, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    ctx.fillStyle = '#fff'
    ctx.font = '800 24px Fraunces, Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(COVER_TEXT, width / 2, height / 2)

    // Scratching erases the cover
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineWidth = BRUSH
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    let down = false
    let last = null
    let moves = 0

    const point = (e) => {
      const r = canvas.getBoundingClientRect()
      return [e.clientX - r.left, e.clientY - r.top]
    }

    const checkCleared = () => {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let clear = 0
      let total = 0
      for (let i = 3; i < data.length; i += 160) {
        total++
        if (data[i] === 0) clear++
      }
      if (clear / total > REVEAL_AT) {
        canvas.style.opacity = 0
        mark(flag)
        setTimeout(() => setRevealed(true), 550)
      }
    }

    const onDown = (e) => {
      down = true
      try { canvas.setPointerCapture(e.pointerId) } catch { /* ignore */ }
      last = point(e)
      ctx.beginPath()
      ctx.arc(last[0], last[1], BRUSH / 2, 0, Math.PI * 2)
      ctx.fill()
    }

    const onMove = (e) => {
      if (!down) return
      const p = point(e)
      ctx.beginPath()
      ctx.moveTo(last[0], last[1])
      ctx.lineTo(p[0], p[1])
      ctx.stroke()
      last = p
      if (++moves % 12 === 0) checkCleared()
    }

    const onUp = () => {
      if (!down) return
      down = false
      checkCleared()
    }

    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    return () => {
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
    }
  }, [revealed, flag, mark])

  return (
    <>
      <h2 className="sheet__title" id="sheet-title">{title}</h2>
      <div ref={wrapRef} className="scratch">
        <p className="scratch__prize">{children}</p>
        {!revealed && <canvas ref={canvasRef} className="scratch__cover" />}
      </div>
      {hint && !revealed && <p className="block-hint">{hint}</p>}
    </>
  )
}
