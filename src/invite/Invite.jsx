import { useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import { createAsciiTree, THEMES } from '../ascii/asciiTree'
import { TO, FROM, TREE_MESSAGE, HEADLINE, SUBLINE, BUTTON, THEME_ORDER } from './inviteConfig'

// The calendar lives one level up from /invite/
const CALENDAR_URL = new URL(import.meta.env.BASE_URL, window.location.origin).href

function qrMatrix(text) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)))
}

export default function Invite() {
  const canvasRef = useRef(null)
  const treeRef = useRef(null)
  const [theme, setTheme] = useState('classic')
  const [shape, setShape] = useState('tree') // tree | qr
  const [settled, setSettled] = useState(false)
  const [layout, setLayout] = useState(null)
  const [ready, setReady] = useState(false)

  const matrix = useMemo(() => qrMatrix(CALENDAR_URL), [])

  useEffect(() => {
    const tree = createAsciiTree(canvasRef.current, {
      message: TREE_MESSAGE,
      theme: 'classic',
      grow: true,
      cellSize: 7,
      qrMatrix: matrix,
      onStats: (s) => {
        if (s.done) setReady(true)
      },
    })
    treeRef.current = tree
    return () => tree.dispose()
  }, [matrix])

  useEffect(() => {
    treeRef.current?.setTheme(theme)
  }, [theme])

  function toggle() {
    const next = shape === 'tree' ? 'qr' : 'tree'
    setShape(next)
    setSettled(false)
    treeRef.current?.morphTo(next)
    if (next === 'qr') {
      // Once the letters have flown into place, sharpen it into a scannable code
      setTimeout(() => {
        setLayout(treeRef.current?.qrLayout())
        setSettled(true)
      }, 1500)
    }
  }

  const n = matrix.length
  const quiet = 2

  return (
    <div className={`invite ${ready ? 'is-ready' : ''}`}>
      <header className="invite__top">
        <span>
          for {TO} · from {FROM}
        </span>
        <span>{shape === 'tree' ? 'Tap the tree ✦' : 'Tap for the tree'}</span>
      </header>

      <div
        className="invite__stage"
        onClick={toggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggle()}
        aria-label={shape === 'tree' ? 'Christmas tree made of letters. Tap to turn it into a QR code.' : 'QR code to the advent calendar. Tap to turn it back into a tree.'}
      >
        <canvas ref={canvasRef} className="invite__canvas" />

        {shape === 'qr' && layout && (
          <svg
            className={`invite__qr ${settled ? 'is-on' : ''}`}
            viewBox={`${-quiet} ${-quiet} ${n + quiet * 2} ${n + quiet * 2}`}
            style={{
              left: layout.cx - layout.size / 2,
              top: layout.cy - layout.size / 2,
              width: layout.size,
              height: layout.size,
            }}
            aria-hidden="true"
          >
            <rect x={-quiet} y={-quiet} width={n + quiet * 2} height={n + quiet * 2} rx="1.2" fill="#fff" />
            {matrix.flatMap((row, r) =>
              row.map((dark, c) => {
                if (!dark) return null
                return <rect key={`${r}-${c}`} x={c} y={r} width="1.02" height="1.02" fill="#05070d" />
              }),
            )}
          </svg>
        )}
      </div>

      <section className="invite__card">
        <h1>{HEADLINE}</h1>
        <p>{shape === 'qr' ? 'Scan it with your phone, or just tap below.' : SUBLINE}</p>
        <a className="invite__button" href={CALENDAR_URL}>
          {BUTTON}
        </a>

        <div className="invite__themes" role="radiogroup" aria-label="Tree colours">
          {THEME_ORDER.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={theme === name}
              className={theme === name ? 'is-on' : ''}
              onClick={() => setTheme(name)}
            >
              <span className="invite__swatch" style={{ background: THEMES[name].needles[2], boxShadow: `inset -6px 0 0 ${THEMES[name].ornaments[0]}` }} />
              {THEMES[name].label}
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
