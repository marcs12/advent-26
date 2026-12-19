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

/* ── Valentine's: a heart rising like a moon, hearts drifting, a garland, snow ── */
function heart(cx, cy, size, n = 48) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const x = 16 * Math.pow(Math.sin(a), 3)
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
    pts.push([cx + (x / 17) * size, cy + (y / 17) * size])
  }
  return line(pts)
}
function valentine() {
  const r = rng(214)
  // a garland of little hearts strung across, sagging gently
  const garland = []
  const sag = (x) => 3.4 - 0.9 * Math.cos((x / 7) * Math.PI * 0.5)
  garland.push(curve(Array.from({ length: 15 }, (_, i) => [-7 + i, sag(-7 + i)]), 80))
  for (let x = -6; x <= 6; x += 1.5) garland.push(line([[x, sag(x)], [x, sag(x) - 0.35]]), heart(x, sag(x) - 0.62, 0.26, 24))
  // hearts drifting at different heights all around
  const drifting = []
  for (let i = 0; i < 14; i++) drifting.push(heart(-30 + i * 4.6 + r() * 2, 1.6 + r() * 5.5, 0.3 + r() * 0.55, 32))
  // soft snowbanks
  const snow = [ridge({ from: -14, to: 14, base: 0.05, height: 0.7, seed: 215, step: 1.1, jag: 0.4, smooth: true })]
  return [
    L([heart(0, 6.2, 3.2, 72), heart(0, 6.25, 2.6, 64)], 18, 0, 0.07, 0), // the heart, rising like a moon
    L(garland, 9, 0, 0.03, 0.9),
    L(drifting, 11, 0, 0.035, 1.5),
    L(drifting.map((h) => h), 13, 180, 0.035, 1.9),
    L(snow, 10, 0, 0.04, 0.4),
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


/* ── Garry Point, Richmond (March): the river mouth, ships at anchor, the far mountains ──
 * (the cherry trees themselves grow in Sakura.jsx) */
function freighter(x, y, s = 1) {
  const S = []
  // long low hull, raised bow, the bridge block at the stern, a few cranes
  S.push(line([[x - 3 * s, y + 0.35 * s], [x - 2.7 * s, y], [x + 2.6 * s, y], [x + 3.1 * s, y + 0.5 * s], [x - 3 * s, y + 0.35 * s]]))
  S.push(line([[x - 2.8 * s, y + 0.37 * s], [x - 2.8 * s, y + 1.2 * s], [x - 2.1 * s, y + 1.2 * s], [x - 2.1 * s, y + 0.4 * s]]))
  S.push(line([[x - 2.6 * s, y + 1.2 * s], [x - 2.6 * s, y + 1.55 * s]]))
  for (const cx of [-0.9, 0.4, 1.7]) S.push(line([[x + cx * s, y + 0.42 * s], [x + cx * s, y + 1.1 * s], [x + (cx + 0.6) * s, y + 0.75 * s]]))
  return S
}
function garrypoint() {
  const r = rng(77)
  const island = ridge({ from: -40, to: 40, base: 0.35, height: 3.2, seed: 71, step: 2.6, jag: 0.3, smooth: true })
  const sea = [line([[-22, 0.3], [22, 0.3]])]
  for (let i = 0; i < 18; i++) {
    const x = -20 + r() * 40
    const y = 0.22 - r() * 0.2
    sea.push(line([[x, y], [x + 0.6 + r() * 1.6, y]]))
  }
  // driftwood on the shore, and the path between the trees
  const logs = []
  for (let i = 0; i < 7; i++) {
    const x = -5 + i * 1.6 + r() * 0.6
    logs.push(line([[x, 0.08 + r() * 0.06], [x + 0.9 + r() * 0.8, 0.12 + r() * 0.05]]))
  }
  return [
    L([island], 26, 40, 0.07, 0),
    L(sea, 15, 45, 0.04, 0.5),
    L([...freighter(-3, 0.32, 0.9), ...freighter(6, 0.3, 0.7)], 15, 45, 0.04, 1.1),
    L(logs, 8, 70, 0.035, 1.6),
  ]
}

/* ── Calgary: the skyline with its tower, the Bow, the Rockies far behind ── */
function calgaryTower(x, y) {
  return [
    line([[x - 0.35, y], [x - 0.18, y + 6.6]]),
    line([[x + 0.35, y], [x + 0.18, y + 6.6]]),
    line([[x - 0.18, y + 6.6], [x - 0.7, y + 6.75], [x - 0.75, y + 7.25], [x + 0.75, y + 7.25], [x + 0.7, y + 6.75], [x + 0.18, y + 6.6]]),
    line([[x - 0.55, y + 7.25], [x - 0.4, y + 7.55], [x + 0.4, y + 7.55], [x + 0.55, y + 7.25]]),
    line([[x, y + 7.55], [x, y + 8.3]]),
  ]
}
function bowTower(x, y) {
  // The Bow: a tall crescent
  return [curve([[x - 0.9, y], [x - 1.05, y + 3], [x - 0.6, y + 6.2], [x + 0.2, y + 6.9]], 30), curve([[x + 0.5, y], [x + 0.25, y + 3], [x + 0.35, y + 5.6], [x + 0.2, y + 6.9]], 30)]
}
function calgary() {
  const rockies = ridge({ from: -34, to: 34, base: 0.6, height: 7, seed: 41, step: 1.3, jag: 0.65 })
  return [
    L([skyline(-14, -2.5, 0.2, 43, 4.2), skyline(3.2, 14, 0.2, 44, 4.0)], 19, 0, 0.06, 0),
    L([...calgaryTower(-0.8, 0.2), ...bowTower(2.2, 0.2)], 19, 0, 0.07, 0.3),
    L([curve([[-16, 0.12], [-6, 0.05], [3, 0.14], [16, 0.06]], 50)], 13, 0, 0.04, 0.8),
    L([rockies], 26, 180, 0.08, 1.2),
  ]
}

/* ── Lake Louise: the glacier at the far end, steep slopes on both sides,
 *    pines along the shores, the château behind her ── */
function lakelouise() {
  const r = rng(91)
  // Mount Victoria and its glacier, framed by the valley
  const victoria = ridge({ from: -9, to: 9, base: 1.2, height: 7.5, seed: 92, step: 0.9, jag: 0.35 })
  const glacier = [curve([[-7, 3.2], [-3, 3.9], [0, 3.6], [3, 4.0], [7, 3.3]], 40), curve([[-5, 2.4], [-1, 2.9], [2, 2.6], [5, 2.8]], 30)]
  // the two slopes coming down to the water, steep and jagged
  const slope = (from, to, hi, lo, seed) => {
    const rr = rng(seed)
    const pts = []
    const n = 22
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const x = from + (to - from) * u
      pts.push([x, lo + (hi - lo) * Math.pow(1 - u, 0.8) * (0.8 + rr() * 0.35)])
    }
    return line(pts)
  }
  const left = slope(-21, -3, 10.5, 0.6, 93)
  const right = slope(21, 3, 9, 0.6, 94)
  const pines = []
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1
    const x = side * (3.2 + r() * 7.5)
    pines.push(...pine(x, 0, 1.5 + r() * 1.6))
  }
  const shore = [line([[-12, 0.06], [12, 0.06]])]
  // the château: a long hotel with a grid of windows and a peaked roof
  const chateau = [line([[-6, 0], [-6, 2.6], [-5.2, 3.3], [5.2, 3.3], [6, 2.6], [6, 0]]), line([[-1.2, 3.3], [-0.6, 4.2], [0.6, 4.2], [1.2, 3.3]])]
  for (let fx = -5.4; fx <= 5.2; fx += 0.8) for (let fy = 0.5; fy < 2.4; fy += 0.65) chateau.push(line([[fx, fy], [fx + 0.3, fy], [fx + 0.3, fy + 0.3], [fx, fy + 0.3], [fx, fy]]))
  return [
    L([victoria, ...glacier], 28, 0, 0.09, 0),
    L([left, right], 16, 0, 0.07, 0.5),
    L(shore, 22, 0, 0.04, 0.9),
    L(pines, 10, 0, 0.035, 1.3),
    L(chateau, 15, 180, 0.045, 1.8),
  ]
}

/* ── Winnipeg in August: the wedding's gazebo, and the Nonsuch (the museum's tall ship) ── */
function nonsuch(x, y, s = 1) {
  const S = []
  S.push(curve([[x - 3 * s, y + 1.3 * s], [x - 2.6 * s, y + 0.2 * s], [x, y], [x + 2.4 * s, y + 0.3 * s], [x + 3.2 * s, y + 1.5 * s]], 40))
  S.push(line([[x - 3 * s, y + 1.3 * s], [x - 2.2 * s, y + 1.25 * s], [x + 2.2 * s, y + 1.2 * s], [x + 3.2 * s, y + 1.5 * s]]))
  S.push(line([[x - 3 * s, y + 1.3 * s], [x - 3.1 * s, y + 1.9 * s], [x - 2.3 * s, y + 1.9 * s], [x - 2.2 * s, y + 1.25 * s]])) // the stern castle
  S.push(line([[x + 3.2 * s, y + 1.5 * s], [x + 4.4 * s, y + 2.1 * s]])) // bowsprit
  for (const [mx, h] of [[-0.9, 5.2], [1.3, 4.2]]) {
    S.push(line([[x + mx * s, y + 1.2 * s], [x + mx * s, y + h * s]]))
    S.push(line([[x + (mx - 0.9) * s, y + h * 0.78 * s], [x + (mx + 0.9) * s, y + h * 0.78 * s]])) // yard
    S.push(line([[x + (mx - 0.7) * s, y + h * 0.5 * s], [x + (mx + 0.7) * s, y + h * 0.5 * s]]))
    S.push(line([[x + mx * s, y + h * s], [x - 3 * s, y + 1.35 * s]]), line([[x + mx * s, y + h * s], [x + 4.4 * s, y + 2.1 * s]])) // rigging
  }
  return S
}
function winnipeg() {
  return [...gazebo(), L(nonsuch(0, 0, 0.9), 8.5, -68, 0.03, 1.2), L([skyline(-12, 12, 0.3, 61, 2.4)], 24, 170, 0.07, 1.8)]
}

/* ── Train Street, Hà Nội: a narrow alley packed with tall, thin houses,
 *    balconies, awnings and a tangle of wires overhead, the rails beside her.
 *    3D, in the world's own coordinates: she stands by the left wall, facing
 *    down the alley (-z); the rails run past on her right. ── */
export const ALLEY = { left: -1.7, right: 3.7, near: 14, far: -70, railA: 1.35, railB: 2.35 }
function trainstreet() {
  const r = rng(131)
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  const walls = []
  const details = []
  const wires = []
  for (const side of [-1, 1]) {
    const X = side < 0 ? ALLEY.left : ALLEY.right
    const out = -side // towards the middle of the alley
    let z = ALLEY.near
    while (z > ALLEY.far) {
      const w = 3 + r() * 1.8
      const z1 = z - w
      const floors = 2 + ((r() * 3) | 0)
      const H = floors * 3.1 + 0.6
      // the facade
      walls.push([V(X, 0, z), V(X, H, z), V(X, H, z1), V(X, 0, z1)])
      // a parapet or a little peaked roof
      if (r() < 0.5) walls.push([V(X, H, z), V(X + out * 0.15, H + 0.7, z - w / 2), V(X, H, z1)])
      for (let f = 0; f < floors; f++) {
        const y0 = f * 3.1
        if (f > 0) details.push([V(X, y0, z), V(X, y0, z1)]) // floor line
        // shutters / windows
        const nw = w > 4 ? 2 : 1
        for (let k = 0; k < nw; k++) {
          const zc = z - (w * (k + 1)) / (nw + 1)
          const ww = 0.55
          details.push([V(X, y0 + 1.0, zc + ww), V(X, y0 + 2.4, zc + ww), V(X, y0 + 2.4, zc - ww), V(X, y0 + 1.0, zc - ww), V(X, y0 + 1.0, zc + ww)])
          details.push([V(X, y0 + 1.0, zc), V(X, y0 + 2.4, zc)])
        }
        // a balcony with railings on the upper floors
        if (f > 0 && r() < 0.55) {
          const d = 0.6
          details.push([V(X, y0 + 0.05, z - 0.3), V(X + out * d, y0 + 0.05, z - 0.3), V(X + out * d, y0 + 0.05, z1 + 0.3), V(X, y0 + 0.05, z1 + 0.3)])
          details.push([V(X + out * d, y0 + 1.0, z - 0.3), V(X + out * d, y0 + 1.0, z1 + 0.3)])
          for (let rz = z - 0.3; rz > z1 + 0.3; rz -= 0.35) details.push([V(X + out * d, y0 + 0.05, rz), V(X + out * d, y0 + 1.0, rz)])
        }
        // an air conditioner box hanging on the wall
        if (f > 0 && r() < 0.4) {
          const az = z - 0.4 - r() * (w - 1.2)
          const ay = y0 + 2.5
          details.push([V(X + out * 0.3, ay, az), V(X + out * 0.3, ay + 0.45, az), V(X + out * 0.3, ay + 0.45, az - 0.75), V(X + out * 0.3, ay, az - 0.75), V(X + out * 0.3, ay, az)])
        }
      }
      // the shop front: a doorway and a striped awning
      details.push([V(X, 0, z - 0.5), V(X, 2.3, z - 0.5), V(X, 2.3, z1 + 0.5), V(X, 0, z1 + 0.5)])
      details.push([V(X, 2.7, z - 0.1), V(X + out * 1.0, 2.25, z - 0.1), V(X + out * 1.0, 2.25, z1 + 0.1), V(X, 2.7, z1 + 0.1)])
      z = z1 - 0.05
    }
  }
  // the tangle of wires overhead
  for (let i = 0; i < 46; i++) {
    const z0 = ALLEY.near - r() * (ALLEY.near - ALLEY.far)
    const z1 = z0 + (r() - 0.5) * 6
    const y0 = 5 + r() * 4
    const y1 = 5 + r() * 4
    const sag = 0.4 + r() * 0.8
    const pts = []
    for (let k = 0; k <= 14; k++) {
      const u = k / 14
      pts.push(V(ALLEY.left + (ALLEY.right - ALLEY.left) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * sag, z0 + (z1 - z0) * u))
    }
    wires.push(pts)
  }
  // a few long cables running down the alley
  for (let i = 0; i < 5; i++) {
    const x = ALLEY.left + 0.2 + r() * (ALLEY.right - ALLEY.left - 0.4)
    const y = 6 + r() * 2.5
    const pts = []
    for (let z = ALLEY.near; z >= ALLEY.far; z -= 4) pts.push(V(x, y - Math.sin(((z % 12) / 12) * Math.PI) * 0.5, z))
    wires.push(pts)
  }
  return [
    { strokes: walls, width: 0.03, delay: 0 },
    { strokes: details, width: 0.018, delay: 0.7 },
    { strokes: wires, width: 0.01, delay: 1.4 },
  ]
}

export const DRAWINGS = {
  garrypoint,
  calgary,
  lakelouise,
  winnipeg,
  trainstreet,
  forks,
  valentine,
  alberta,
  'vancouver-july': () => vancouver('july'),
  'vancouver-september': () => vancouver('september'),
  gazebo: () => gazebo(),
  sapa,
}
