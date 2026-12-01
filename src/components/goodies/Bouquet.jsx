import { useState } from 'react'
import './Bouquet.css'

/*
  Digital bouquet: stems grow, flowers bloom, and every tappable flower
  hides a note.

  <Bouquet
    title="Flowers that never wilt"
    notes={['Reason one', 'Reason two', ...]}   // up to 7
    finale="Shown once she finds them all."
  >
    Optional intro line.
  </Bouquet>
*/

// Where each tappable flower sits (SVG is 320 × 420). Base of the stems: 160, 330.
const FLOWERS = [
  { type: 'rose', x: 160, y: 118, delay: 0.2 },
  { type: 'rose', x: 114, y: 150, delay: 0.5 },
  { type: 'rose', x: 206, y: 150, delay: 0.7 },
  { type: 'tulip', x: 128, y: 92, delay: 0.9 },
  { type: 'tulip', x: 194, y: 88, delay: 1.1 },
  { type: 'tulip', x: 160, y: 62, delay: 1.3 },
  { type: 'rose', x: 160, y: 182, delay: 1.5 },
]

const BABYS_BREATH = [
  { x: 92, y: 112, delay: 1.2 },
  { x: 228, y: 114, delay: 1.4 },
  { x: 140, y: 40, delay: 1.6 },
  { x: 186, y: 44, delay: 1.7 },
]

const PETALS = [
  { x: 70, delay: 0, dur: 9 },
  { x: 250, delay: 2.5, dur: 11 },
  { x: 120, delay: 5, dur: 10 },
  { x: 215, delay: 7, dur: 8.5 },
  { x: 40, delay: 9, dur: 12 },
]

const BASE = { x: 160, y: 330 }

function stemPath(x, y) {
  const midX = (x + BASE.x) / 2 + (x - BASE.x) * 0.15
  return `M${BASE.x} ${BASE.y} Q${midX} ${(y + BASE.y) / 2} ${x} ${y + 14}`
}

function Rose() {
  return (
    <>
      <circle r="23" fill="#c4161f" />
      <path d="M-22 2 C-24 -16 -6 -26 8 -22 C20 -18 26 -4 22 8 C14 -6 -6 -10 -22 2Z" fill="#a10f1a" />
      <path d="M-16 10 C-18 -4 -4 -14 8 -12 C18 -10 20 2 16 12 C10 2 -4 0 -16 10Z" fill="#8a0c16" />
      <path
        d="M-2 -4 C-10 -6 -12 4 -4 8 C4 12 12 4 8 -4 C5 -9 -4 -10 -7 -3"
        fill="none"
        stroke="#5c0710"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="-9" cy="-13" rx="7" ry="3" fill="#ff5a64" opacity="0.45" transform="rotate(-20)" />
    </>
  )
}

function Tulip() {
  return (
    <>
      <path d="M-15 -8 C-17 10 -8 21 0 21 C8 21 17 10 15 -8 L8 1 L4 -14 L0 -1 L-4 -14 L-8 1Z" fill="#fff" stroke="#f0cfd3" strokeWidth="1" />
      <path d="M-4 -14 L0 -1 L4 -14 C6 0 4 14 0 21 C-4 14 -6 0 -4 -14Z" fill="#fbeaec" />
    </>
  )
}

function Eucalyptus({ side }) {
  const flip = side === 'left' ? -1 : 1
  const leaves = [0, 1, 2, 3, 4]
  return (
    <g className="bouquet__euca" style={{ '--d': '0.1s' }}>
      <path
        className="bouquet__stem"
        pathLength="1"
        d={`M160 330 Q${160 + flip * 40} 220 ${160 + flip * 110} 150`}
        stroke="#6f8f7c"
      />
      {leaves.map((i) => {
        const t = 0.35 + i * 0.14
        const x = 160 + flip * (40 * 2 * t * (1 - t) + 110 * t * t)
        const y = 330 * (1 - t) * (1 - t) + 220 * 2 * t * (1 - t) + 150 * t * t
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className="bouquet__bloom" style={{ '--d': `${0.4 + i * 0.1}s` }}>
              <circle cx={flip * 9} cy="-4" r="8" fill="#8fae9a" />
              <circle cx={flip * -8} cy="2" r="7" fill="#7c9d89" />
            </g>
          </g>
        )
      })}
    </g>
  )
}

export default function Bouquet({ title, notes = [], finale, children }) {
  const [active, setActive] = useState(null)
  const [found, setFound] = useState(() => new Set())

  function pick(i) {
    if (i >= notes.length) return
    setActive(i)
    setFound((prev) => new Set(prev).add(i))
  }

  const allFound = notes.length > 0 && found.size === notes.length

  return (
    <>
      {title && <h2 className="sheet__title" id="sheet-title">{title}</h2>}
      {children && <p>{children}</p>}

      <div className="bouquet">
        <svg className="bouquet__svg" viewBox="20 20 280 392" role="group" aria-label="A bouquet of roses and tulips">
          <defs>
            <linearGradient id="bq-front" x1="0" x2="1">
              <stop offset="0" stopColor="#c4161f" />
              <stop offset="0.5" stopColor="#b3121f" />
              <stop offset="1" stopColor="#8f0d18" />
            </linearGradient>
          </defs>

          {/* Soft backdrop so the white flowers show up */}
          <circle cx="160" cy="175" r="150" fill="#fff3f3" />

          {/* Back paper */}
          <path d="M58 200 L118 176 L160 192 L202 174 L264 200 L180 404 L140 404Z" fill="#fbe4e7" stroke="#f0cfd3" strokeWidth="1.5" />
          <path d="M118 176 L150 300 M202 174 L170 300" stroke="#f1d9dc" strokeWidth="1.5" />

          {/* Greenery */}
          <Eucalyptus side="left" />
          <Eucalyptus side="right" />

          {/* Baby's breath */}
          {BABYS_BREATH.map((b, i) => (
            <g key={`bb${i}`} style={{ '--d': `${b.delay}s` }}>
              <path className="bouquet__stem bouquet__stem--thin" pathLength="1" d={stemPath(b.x, b.y)} />
              <g transform={`translate(${b.x} ${b.y})`}>
                <g className="bouquet__bloom">
                  {[[0, 0, 4], [-8, 5, 3], [7, 6, 3.2], [-4, -8, 2.8], [6, -6, 2.6], [-11, -3, 2.3], [11, -1, 2.4]].map(([x, y, r], j) => (
                    <circle key={j} cx={x} cy={y} r={r} fill="#fff" stroke="#ecc6cb" strokeWidth="0.8" />
                  ))}
                </g>
              </g>
            </g>
          ))}

          {/* Main flowers */}
          {FLOWERS.map((f, i) => {
            const tappable = i < notes.length
            const isFound = found.has(i)
            return (
              <g
                key={i}
                className={`bouquet__flower ${tappable ? 'is-tappable' : ''} ${active === i ? 'is-active' : ''}`}
                style={{ '--d': `${f.delay}s`, '--sway': `${3.5 + (i % 3)}s` }}
              >
                <path className="bouquet__stem" pathLength="1" d={stemPath(f.x, f.y)} />
                <g
                  className="bouquet__head"
                  transform={`translate(${f.x} ${f.y})`}
                  onClick={() => pick(i)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(i)}
                  role={tappable ? 'button' : undefined}
                  tabIndex={tappable ? 0 : undefined}
                  aria-label={tappable ? `Flower ${i + 1}${isFound ? ', opened' : ''}` : undefined}
                >
                  <g className="bouquet__pop">
                    <g className="bouquet__bloom">
                      {f.type === 'rose' ? <Rose /> : <Tulip />}
                    </g>
                  </g>
                  {tappable && <circle r="28" fill="transparent" />}
                </g>
              </g>
            )
          })}

          {/* Front paper */}
          <path d="M84 240 L236 240 L178 406 L142 406Z" fill="url(#bq-front)" />
          <path d="M84 240 L160 262 L236 240" fill="none" stroke="#7a0a13" strokeWidth="2" />

          {/* Ribbon */}
          <g className="bouquet__ribbon">
            <path d="M160 318 C138 296 116 310 128 326 C136 336 152 328 160 318Z" fill="#17090b" />
            <path d="M160 318 C182 296 204 310 192 326 C184 336 168 328 160 318Z" fill="#17090b" />
            <path d="M156 322 L142 356 L150 352 L162 324Z" fill="#17090b" />
            <path d="M164 322 L178 356 L170 352 L158 324Z" fill="#17090b" />
            <circle cx="160" cy="320" r="7" fill="#2a1013" />
          </g>

          {/* Tag */}
          <line x1="164" y1="322" x2="200" y2="346" stroke="#17090b" strokeWidth="1.2" />
          <g transform="translate(196 340) rotate(14)">
            <rect width="62" height="30" rx="5" fill="#fff" />
            <circle cx="8" cy="15" r="2.5" fill="#f1d9dc" />
            <text x="35" y="20" textAnchor="middle" className="bouquet__tag">For you</text>
          </g>

          {/* Falling petals */}
          {PETALS.map((p, i) => (
            <ellipse
              key={`p${i}`}
              className="bouquet__petal"
              cx={p.x}
              cy="0"
              rx="5"
              ry="3"
              style={{ '--d': `${p.delay}s`, '--dur': `${p.dur}s` }}
            />
          ))}
        </svg>

        <div className="bouquet__note" aria-live="polite">
          {active == null ? (
            <p className="bouquet__hint">Tap a flower. Each one hides a reason.</p>
          ) : (
            <>
              <span className="bouquet__count">
                Reason {active + 1} of {notes.length}
              </span>
              <p className="bouquet__text">{notes[active]}</p>
            </>
          )}
        </div>

        {notes.length > 0 && (
          <div className="bouquet__progress">
            <div className="bouquet__dots" aria-hidden="true">
              {notes.map((_, i) => (
                <span key={i} className={found.has(i) ? 'is-found' : ''} />
              ))}
            </div>
            <p>{allFound && finale ? finale : `${found.size} of ${notes.length} found`}</p>
          </div>
        )}
      </div>
    </>
  )
}
