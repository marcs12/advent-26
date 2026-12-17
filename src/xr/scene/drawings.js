import * as THREE from 'three'
import { curve, line, ellipse, wrap } from './LineArt'

/**
 * The places, drawn in light. Each drawing is a list of layers:
 *   { strokes, width, delay }   strokes are already in world space
 * Flat drawings (x = metres along, y = height) are wrapped around her on a
 * cylinder of radius R, so near and far layers shift past each other
 * (parallax) when she moves her head.
 */

// Deterministic noise so drawings are the same every time
function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

function ridge({ from, to, base, height, seed, step = 1.2, jag = 0.5, smooth = false }) {
  const r = rng(seed)
  const pts = []
  for (let x = from; x <= to; x += step) {
    const env = Math.sin(((x - from) / (to - from)) * Math.PI) // taller in the middle
    pts.push([x, base + height * (0.35 + 0.65 * env) * (1 - jag + jag * r())])
  }
  return smooth ? curve(pts, pts.length * 4) : line(pts)
}

function pine(x, y, h) {
  const w = h * 0.32
  const pts = [[x, y]]
  const tiers = 4
  for (let i = 0; i < tiers; i++) {
    const t0 = i / tiers
    const t1 = (i + 1) / tiers
    pts.push([x - w * (1 - t0), y + h * t0 + h * 0.08])
    pts.push([x - w * (1 - t1) * 0.4, y + h * t1])
  }
  pts.push([x, y + h])
  for (let i = tiers - 1; i >= 0; i--) {
    const t0 = i / tiers
    const t1 = (i + 1) / tiers
    pts.push([x + w * (1 - t1) * 0.4, y + h * t1])
    pts.push([x + w * (1 - t0), y + h * t0 + h * 0.08])
  }
  pts.push([x, y])
  return [line(pts), line([[x, y], [x, y - h * 0.15]])]
}

function bareTree(x, y, h, seed) {
  const r = rng(seed)
  const out = [line([[x, y], [x + 0.05, y + h * 0.55]])]
  const branch = (bx, by, ang, len, depth) => {
    if (depth === 0) return
    const ex = bx + Math.cos(ang) * len
    const ey = by + Math.sin(ang) * len
    out.push(line([[bx, by], [ex, ey]]))
    branch(ex, ey, ang + 0.45 + r() * 0.2, len * 0.68, depth - 1)
    branch(ex, ey, ang - 0.45 - r() * 0.2, len * 0.68, depth - 1)
  }
  branch(x + 0.05, y + h * 0.55, Math.PI / 2, h * 0.3, 4)
  return out
}

function skyline(from, to, base, seed, maxH = 3.5) {
  const r = rng(seed)
  const pts = [[from, base]]
  let x = from
  while (x < to) {
    const w = 0.4 + r() * 0.9
    const h = 0.6 + r() * maxH * (r() < 0.2 ? 1.4 : 0.8)
    pts.push([x, base + h], [x + w, base + h])
    if (r() < 0.25) pts.push([x + w / 2, base + h], [x + w / 2, base + h + 0.6], [x + w / 2, base + h])
    x += w
    pts.push([x, base + h * (0.2 + r() * 0.3)])
  }
  pts.push([to, base])
  return line(pts)
}

function boat(x, y, s = 1) {
  return [
    line([[x - 0.5 * s, y], [x + 0.5 * s, y], [x + 0.35 * s, y - 0.18 * s], [x - 0.35 * s, y - 0.18 * s], [x - 0.5 * s, y]]),
    line([[x, y], [x, y + 1.1 * s], [x + 0.45 * s, y + 0.1 * s], [x, y + 0.1 * s]]),
  ]
}

function water(R, from, to, y, seed) {
  const r = rng(seed)
  const out = []
  for (let i = 0; i < 14; i++) {
    const x = from + r() * (to - from)
    const w = 0.4 + r() * 1.4
    out.push(line([[x, y - 0.05 - r() * 0.25], [x + w, y - 0.05 - r() * 0.25]]))
  }
  return out
}

const L = (strokes, R, angle, width, delay = 0, y = 0) => ({ strokes: wrap(strokes, R, angle, y), width, delay })

/* ── The Forks, Winnipeg (Valentine's, winter): a footbridge over the river ── */
function forks() {
  const deck = curve([[-6, 0.9], [0, 1.25], [6, 0.9]], 40)
  const pylon = line([[0.4, 0.95], [1.4, 6.8]])
  const cables = []
  for (let i = 0; i < 9; i++) {
    const x = -5.4 + i * 1.35
    cables.push(line([[1.32, 6.4 - i * 0.12], [x, 0.9 + 0.35 * Math.sin(((x + 6) / 12) * Math.PI)]]))
  }
  const river = [curve([[-14, 0.15], [-6, 0.05], [0, 0.12], [8, 0.04], [14, 0.14]], 60), curve([[-14, -0.05], [-4, -0.12], [6, -0.06], [14, -0.1]], 60)]
  return [
    L([...river], 11, 0, 0.05, 0),
    L([deck, pylon, ...cables], 11, 0, 0.045, 0.6),
    L([...bareTree(-9, 0, 4.2, 3), ...bareTree(-7.6, 0, 3.4, 7)], 8, -20, 0.03, 1.4),
    L([...bareTree(7.5, 0, 3.8, 11), ...bareTree(9.2, 0, 4.6, 17)], 8, 20, 0.03, 1.6),
    L([skyline(-14, 14, 0.3, 5, 2.6)], 22, 180, 0.08, 2.2),
  ]
}

/* ── Calgary · Banff · Edmonton: mountains, pines, a still lake ── */
function alberta() {
  const far = ridge({ from: -30, to: 30, base: 0.5, height: 9, seed: 21, step: 1.6, jag: 0.6 })
  const near = ridge({ from: -22, to: 22, base: 0.3, height: 5, seed: 22, step: 1.1, jag: 0.55 })
  const snowcaps = []
  far.forEach((p, i) => {
    if (i > 0 && i < far.length - 1 && p.y > far[i - 1].y && p.y > far[i + 1].y && p.y > 6) {
      snowcaps.push(line([[p.x - 0.7, p.y - 0.9], [p.x - 0.2, p.y - 0.6], [p.x + 0.3, p.y - 0.95], [p.x + 0.7, p.y - 0.8]]))
    }
  })
  const pines = []
  ;[-11, -9.5, -8.2, 8, 9.6, 11.2, 12.4].forEach((x, i) => pines.push(...pine(x, 0, 2.2 + (i % 3) * 0.6)))
  return [
    L([far, ...snowcaps], 20, 0, 0.08, 0),
    L([near], 14, 0, 0.06, 0.8),
    L([line([[-9, 0.12], [9, 0.12]]), ...water(10, -8, 8, 0.12, 4)], 10, 0, 0.035, 1.4),
    L(pines, 9, 0, 0.035, 2),
  ]
}

/* ── Vancouver: North Shore mountains over the water, skyline, boats ── */
function vancouver(kind) {
  const mountains = ridge({ from: -30, to: 30, base: 0.8, height: 5.5, seed: 31, step: 2.4, jag: 0.35, smooth: true })
  const layers = [
    L([mountains], 20, 0, 0.08, 0),
    L([line([[-14, 0.4], [14, 0.4]]), ...water(12, -12, 12, 0.4, 9)], 12, 0, 0.04, 0.8),
    L([skyline(-6, 4, 0.4, 13, 3.2)], 13, -55, 0.05, 1.3),
    L([...boat(-3, 0.45, 1), ...boat(4, 0.4, 0.8)], 9, 0, 0.035, 1.9),
  ]
  if (kind === 'july') {
    // a low summer sun
    layers.push(L([ellipse(0, 2.2, 1.1, 1.1, 48), ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2
      return line([[Math.cos(a) * 1.5, 2.2 + Math.sin(a) * 1.5], [Math.cos(a) * 2.1, 2.2 + Math.sin(a) * 2.1]])
    })], 16, 0, 0.06, 2.4))
  } else {
    // a suspension bridge and a crescent moon
    const span = curve([[-8, 3.2], [-4, 1.2], [0, 0.9], [4, 1.2], [8, 3.2]], 50)
    const hangers = Array.from({ length: 13 }, (_, i) => {
      const x = -6 + i
      const y = 0.9 + 0.035 * x * x
      return line([[x, y], [x, 0.7]])
    })
    layers.push(L([line([[-8, 0], [-8, 3.6]]), line([[8, 0], [8, 3.6]]), span, line([[-10, 0.7], [10, 0.7]]), ...hangers], 14, 60, 0.05, 2.2))
    layers.push(L([ellipse(0, 6.5, 0.8, 0.8, 40, 0.6, 5.6), ellipse(0.35, 6.55, 0.62, 0.62, 40, 0.9, 5.3)], 18, -20, 0.05, 2.6))
  }
  return layers
}

/* ── The wedding / the dance: a gazebo of light around her ── */
export function gazebo(radius = 2.6, posts = 8) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  const strokes = []
  const apex = V(0, 3.4, 0)
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2
    const b = ((i + 1) / posts) * Math.PI * 2
    const p = V(Math.sin(a) * radius, 0, -Math.cos(a) * radius)
    const top = p.clone().setY(2.3)
    strokes.push([p, top])
    // dome rib up to the apex
    strokes.push(new THREE.QuadraticBezierCurve3(top, V(Math.sin(a) * radius * 0.7, 3.25, -Math.cos(a) * radius * 0.7), apex).getPoints(24))
    // scalloped edge between posts
    const q = V(Math.sin(b) * radius, 2.3, -Math.cos(b) * radius)
    const mid = top.clone().lerp(q, 0.5).setY(2.05)
    strokes.push(new THREE.QuadraticBezierCurve3(top, mid, q).getPoints(16))
  }
  strokes.push(new THREE.EllipseCurve(0, 0, radius, radius).getPoints(64).map((p) => V(p.x, 0.02, p.y)))
  return [{ strokes, width: 0.016, delay: 0 }]
}

/* ── Sa Pa · Hà Nội: rice terraces, a peak with a pagoda, drifting clouds ── */
function sapa() {
  const terraces = []
  for (let i = 0; i < 11; i++) {
    const y = 0.25 + i * 0.42
    const w = 13 - i * 0.9
    terraces.push(curve([[-w, y], [-w * 0.5, y + 0.35 + (i % 2) * 0.15], [0, y + 0.1], [w * 0.5, y + 0.4 - (i % 2) * 0.2], [w, y]], 50))
  }
  const peak = ridge({ from: -28, to: 28, base: 1, height: 11, seed: 51, step: 1.8, jag: 0.4 })
  const top = peak.reduce((a, b) => (b.y > a.y ? b : a))
  const pagoda = [
    line([[top.x - 0.5, top.y], [top.x - 0.5, top.y + 0.6], [top.x + 0.5, top.y + 0.6], [top.x + 0.5, top.y]]),
    line([[top.x - 0.85, top.y + 0.55], [top.x, top.y + 1.1], [top.x + 0.85, top.y + 0.55]]),
    line([[top.x, top.y + 1.1], [top.x, top.y + 1.5]]),
  ]
  const clouds = [0, 1, 2].map((i) =>
    curve([[-8 + i * 6, 3 + i], [-6 + i * 6, 3.5 + i], [-4 + i * 6, 3.1 + i], [-2 + i * 6, 3.6 + i], [i * 6, 3.15 + i]], 40),
  )
  return [
    L([peak, ...pagoda], 22, 0, 0.09, 0),
    L(clouds, 15, -10, 0.05, 1),
    L(terraces, 11, 0, 0.04, 0.5),
  ]
}

export const DRAWINGS = {
  forks,
  alberta,
  'vancouver-july': () => vancouver('july'),
  'vancouver-september': () => vancouver('september'),
  gazebo: () => gazebo(),
  sapa,
}
