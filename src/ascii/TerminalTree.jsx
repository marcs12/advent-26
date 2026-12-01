import { useEffect, useRef, useState } from 'react'
import { createAsciiTree } from './asciiTree'
import './TerminalTree.css'

// The "source code" that types itself out under the tree.
const CODE = `// tree.js — for Jo
const Y0 = 0.14, Y1 = 1.0   // foliage from snow to star
const NEEDLE = 0, ORNAMENT = 1, LIGHT = 2, GARLAND = 3, STAR = 4

function radiusAt(h) {
  const tier = 0.78 + 0.22 * ((h * 6.5) % 1)
  return 0.44 * Math.pow(1 - h, 0.95) * tier
}

// --- needles: 5,200 letters, one note repeated
for (let i = 0; i < 5200; i++) {
  const h = Math.pow(rand(), 0.75)
  const a = rand() * TAU
  const r = radiusAt(h) * Math.pow(rand(), 0.28)
  add({ x: cos(a) * r, y: Y0 + h * (Y1 - Y0), z: sin(a) * r,
        ch: nextLetter(), t0: 1.2 + 4.2 * h })
}

// --- the tinsel garland: a drooping gold spiral
const turns = 3.6
for (let u = 0; u < 1; u += 1 / 700) {
  const a = TAU * turns * u
  add({ x: cos(a) * radiusAt(u), y: Y0 + u * 0.85, type: GARLAND })
}

// --- 170 lights, 46 ornaments, 3 gifts, 1 star
lights.forEach((l) => l.twinkle(Math.sin(t * 3 + l.phase)))
star.shine()

// countdown
const land = new Date('2026-12-24T01:00:00-06:00')
console.log(\`see you in \${daysUntil(land)} days, Jo\`)
`

const pad = (n, w = 2) => String(Math.floor(n)).padStart(w, '0')

/** Day 1 intro: a letter-built tree grows in a terminal while its code types itself. */
export default function TerminalTree({ message = 'JO MERRY CHRISTMAS I LOVE YOU ' }) {
  const canvasRef = useRef(null)
  const codeRef = useRef(null)
  const [stats, setStats] = useState({ t: 0, rotation: 0, lights: 0, letters: 0 })
  const [typed, setTyped] = useState(0)

  useEffect(() => {
    let last = 0
    const tree = createAsciiTree(canvasRef.current, {
      message,
      theme: 'classic',
      grow: true,
      cellSize: 6.5,
      onStats: (s) => {
        // Update the HUD ~8×/s, not every frame
        if (s.t - last > 0.12) {
          last = s.t
          setStats(s)
        }
      },
    })
    return () => tree.dispose()
  }, [message])

  // Type the code at ~55 characters per second
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setTyped(CODE.length)
      return
    }
    const id = setInterval(() => setTyped((n) => (n >= CODE.length ? n : n + 3)), 55)
    return () => clearInterval(id)
  }, [])

  // Keep the cursor line in view
  useEffect(() => {
    const el = codeRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [typed])

  const lines = CODE.slice(0, typed).split('\n')

  return (
    <div className="term">
      <div className="term__bar">
        <span className="term__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>node tree.js</span>
        <span className="term__time">t {pad(stats.t)}.{pad((stats.t % 1) * 100)}s</span>
      </div>

      <div className="term__stage">
        <canvas ref={canvasRef} className="term__canvas" aria-label="A Christmas tree made of letters growing out of the snow" />
        <div className="term__hud" aria-hidden="true">
          <span>@marc → jo · 2026</span>
          <span>
            rotation {String(stats.rotation.toFixed(1)).padStart(5, '0')}°&nbsp;&nbsp;&nbsp;lights {stats.lights}
          </span>
          <span>letters {stats.letters.toLocaleString()}</span>
        </div>
        <div className="term__status" aria-hidden="true">
          <span>js tree.js</span>
          <span>running · 30 fps</span>
        </div>
      </div>

      <pre className="term__code" ref={codeRef} aria-hidden="true">
        {lines.map((line, i) => (
          <div key={i} className={i === lines.length - 1 ? 'is-current' : ''}>
            <span className="term__ln">{i + 1}</span>
            <span dangerouslySetInnerHTML={{ __html: highlight(line) }} />
            {i === lines.length - 1 && <span className="term__cursor" />}
          </div>
        ))}
      </pre>
    </div>
  )
}

// Tiny syntax colouring for the fake editor (input is our own constant, escaped first)
function highlight(line) {
  const esc = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  if (/^\s*\/\//.test(esc)) return `<span class="tk-c">${esc}</span>`
  return esc
    .replace(/\b(const|let|for|function|return|new)\b/g, '<span class="tk-k">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tk-n">$1</span>')
    .replace(/\b(Math|rand|cos|sin|add|radiusAt|nextLetter|console|Date|daysUntil)\b/g, '<span class="tk-f">$1</span>')
}
