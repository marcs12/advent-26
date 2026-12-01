// ASCII Christmas tree: thousands of 3D points, each drawn as a letter on a
// character grid. It can grow out of the snow, spin, and morph into a QR code.
// Plain canvas 2D, so it runs on any phone.

const TAU = Math.PI * 2

export const THEMES = {
  classic: {
    label: 'Classic',
    needles: ['#1d6a37', '#2a8645', '#43a157', '#7cc57a'],
    ornaments: ['#e0245e', '#ff5fa2', '#ffd166'],
    lights: ['#fff3c4', '#ffd166', '#ff9ec7'],
    garland: '#e8c25a',
    star: '#ffcf4a',
    trunk: '#7a4a2a',
    ground: '#cfd6e2',
    gifts: ['#d6243a', '#2f6fd6', '#e8c25a'],
    qr: '#43a157',
    qrAccent: '#ff5fa2',
  },
  midnight: {
    label: 'Midnight',
    needles: ['#28479a', '#3a5ec2', '#5578dc', '#8aa6f0'],
    ornaments: ['#ff5fa2', '#ffd166', '#ff8a3d'],
    lights: ['#fff3c4', '#ffd166'],
    garland: '#ffd166',
    star: '#ffb020',
    trunk: '#5a3a2a',
    ground: '#c9d2ea',
    gifts: ['#ff5fa2', '#ffd166', '#8aa6f0'],
    qr: '#5578dc',
    qrAccent: '#ffb020',
  },
  snow: {
    label: 'Snow',
    needles: ['#b9c2cd', '#d3dae3', '#eef2f6', '#ffffff'],
    ornaments: ['#e0243a', '#ff3b4e', '#b3121f'],
    lights: ['#ffffff', '#ffe9e9'],
    garland: '#ff3b4e',
    star: '#fffbe6',
    trunk: '#8a6a5a',
    ground: '#e6ebf1',
    gifts: ['#e0243a', '#ffffff', '#b3121f'],
    qr: '#eef2f6',
    qrAccent: '#ff3b4e',
  },
  advent: {
    label: 'Advent',
    needles: ['#8e0d18', '#b3121f', '#d8343f', '#ff6d7a'],
    ornaments: ['#ffffff', '#ffd166', '#ffc2cc'],
    lights: ['#fff3e0', '#ffd166'],
    garland: '#ffd166',
    star: '#ffd166',
    trunk: '#5a2a2a',
    ground: '#f3d6da',
    gifts: ['#ffffff', '#ffd166', '#ff6d7a'],
    qr: '#d8343f',
    qrAccent: '#ffffff',
  },
}

const TYPE = { NEEDLE: 0, ORNAMENT: 1, LIGHT: 2, GARLAND: 3, STAR: 4, TRUNK: 5, GROUND: 6, GIFT: 7 }

function mulberry32(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const QR_SIZE = 0.86 // QR code width in world units
const QR_CY = 0.56 // QR code centre height
const Y0 = 0.14 // bottom of the foliage
const Y1 = 1.0 // top of the foliage
const radiusAt = (h) => {
  // h: 0 at the bottom of the foliage, 1 at the tip. Scalloped tiers.
  const tier = 0.78 + 0.22 * ((h * 6.5) % 1)
  return 0.44 * Math.pow(1 - h, 0.95) * tier
}

/** Builds the point cloud once. */
function buildTree(message) {
  const rand = mulberry32(20261201)
  const pts = []
  const letters = message.replace(/\s+/g, ' ').split('')
  let li = 0
  const nextLetter = () => {
    const c = letters[li++ % letters.length]
    return c === ' ' ? '·' : c
  }
  const add = (p) => pts.push(p)

  // Snowy ground
  for (let i = 0; i < 900; i++) {
    const r = 0.95 * Math.sqrt(rand())
    const a = rand() * TAU
    add({ x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, nx: 0, ny: 1, nz: 0, type: TYPE.GROUND, ch: '.:-=+'[Math.floor(rand() * 5)], c: 0, t0: r * 0.9, tw: rand() * TAU })
  }

  // Trunk
  for (let i = 0; i < 160; i++) {
    const a = rand() * TAU
    const y = rand() * Y0
    add({ x: Math.cos(a) * 0.06, y, z: Math.sin(a) * 0.06, nx: Math.cos(a), ny: 0, nz: Math.sin(a), type: TYPE.TRUNK, ch: '|', c: 0, t0: 0.9 + y * 2, tw: 0 })
  }

  // Needles, biased toward the outer surface
  for (let i = 0; i < 5200; i++) {
    const s = Math.pow(rand(), 0.75)
    const h = s
    const R = radiusAt(h)
    const a = rand() * TAU
    const r = R * Math.pow(rand(), 0.28)
    const droop = -0.05 * (r / Math.max(R, 0.001))
    const y = Y0 + h * (Y1 - Y0) + droop
    const nx = Math.cos(a)
    const nz = Math.sin(a)
    add({ x: nx * r, y, z: nz * r, nx, ny: 0.55, nz, type: TYPE.NEEDLE, ch: nextLetter(), c: Math.floor(rand() * 4), t0: 1.2 + 4.2 * h + rand() * 0.25, tw: rand() * TAU })
  }

  // Garland: a drooping gold spiral
  const turns = 3.6
  for (let i = 0; i < 700; i++) {
    const u = i / 700
    const h = 0.05 + 0.85 * u
    const a = TAU * turns * u
    const swag = 0.03 * Math.abs(Math.sin(a * 2.5))
    const R = radiusAt(h) + 0.012
    add({ x: Math.cos(a) * R, y: Y0 + h * (Y1 - Y0) - swag, z: Math.sin(a) * R, nx: Math.cos(a), ny: 0.3, nz: Math.sin(a), type: TYPE.GARLAND, ch: '~', c: 0, t0: 5.6 + u * 1.2, tw: rand() * TAU })
  }

  // Ornaments: small balls on the surface
  for (let b = 0; b < 46; b++) {
    const h = 0.04 + 0.86 * rand()
    const a = rand() * TAU
    const R = radiusAt(h) * 0.98
    const cx = Math.cos(a) * R
    const cz = Math.sin(a) * R
    const cy = Y0 + h * (Y1 - Y0) - 0.02
    const color = Math.floor(rand() * 3)
    const size = 0.028 + rand() * 0.014
    for (let k = 0; k < 16; k++) {
      const u = rand() * TAU
      const v = Math.acos(2 * rand() - 1)
      const nx = Math.sin(v) * Math.cos(u)
      const ny = Math.cos(v)
      const nz = Math.sin(v) * Math.sin(u)
      add({ x: cx + nx * size, y: cy + ny * size, z: cz + nz * size, nx, ny, nz, type: TYPE.ORNAMENT, ch: '@', c: color, t0: 5.2 + rand() * 1.2, tw: rand() * TAU })
    }
  }

  // Twinkle lights
  for (let i = 0; i < 170; i++) {
    const h = 0.03 + 0.9 * rand()
    const a = rand() * TAU
    const R = radiusAt(h) + 0.006
    add({ x: Math.cos(a) * R, y: Y0 + h * (Y1 - Y0), z: Math.sin(a) * R, nx: Math.cos(a), ny: 0.4, nz: Math.sin(a), type: TYPE.LIGHT, ch: '*', c: Math.floor(rand() * 3), t0: 6.4 + (i / 170) * 1.6, tw: rand() * TAU })
  }

  // Star on top: a flat five-point star
  for (let i = 0; i < 260; i++) {
    const a = rand() * TAU
    const spike = 0.5 + 0.5 * Math.pow(Math.abs(Math.cos((a * 5) / 2)), 3)
    const r = 0.085 * spike * Math.sqrt(rand())
    add({ x: Math.sin(a) * r, y: Y1 + 0.07 + Math.cos(a) * r, z: (rand() - 0.5) * 0.02, nx: 0, ny: 0, nz: 1, type: TYPE.STAR, ch: '#', c: 0, t0: 8.2 + rand() * 0.3, tw: rand() * TAU })
  }

  // Gifts under the tree
  const gifts = [
    [0.36, 0.22, 0.12, 0],
    [-0.3, 0.3, 0.1, 1],
    [0.08, -0.38, 0.09, 2],
  ]
  for (const [gx, gz, size, color] of gifts) {
    for (let i = 0; i < 180; i++) {
      const face = Math.floor(rand() * 3)
      const u = rand() * 2 - 1
      const v = rand() * 2 - 1
      let x = gx, y = size, z = gz, nx = 0, ny = 1, nz = 0
      if (face === 0) { x += u * size; z += v * size; y = size * 2 } // top
      else if (face === 1) { x += u * size; y = (v + 1) * size; z += size; nz = 1; ny = 0 }
      else { x += size; y = (v + 1) * size; z += u * size; nx = 1; ny = 0 }
      const ribbon = Math.abs(u) < 0.15 || (face === 0 && Math.abs(v) < 0.15)
      add({ x, y, z, nx, ny, nz, type: TYPE.GIFT, ch: ribbon ? '+' : '#', c: ribbon ? -1 : color, t0: 7.2 + rand() * 0.5, tw: 0 })
    }
  }

  return pts
}

/** Positions on a QR code plane for each point. */
function qrTargets(pts, matrix) {
  const n = matrix.length
  const dark = []
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!matrix[r][c]) continue
      const finder =
        (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
      dark.push({ r, c, finder })
    }
  }
  const size = QR_SIZE // world units across
  const cell = size / n
  const rand = mulberry32(7)
  return pts.map((_, i) => {
    const m = dark[i % dark.length]
    const jx = (rand() - 0.5) * cell * 0.85
    const jy = (rand() - 0.5) * cell * 0.85
    return {
      x: -size / 2 + (m.c + 0.5) * cell + jx,
      y: QR_CY + size / 2 - (m.r + 0.5) * cell + jy,
      z: (rand() - 0.5) * cell * (m.finder ? 2.4 : 1.2),
      finder: m.finder,
    }
  })
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

/**
 * @param canvas HTMLCanvasElement
 * @param opts { message, theme, grow, cellSize, onStats(stats), qrMatrix }
 */
export function createAsciiTree(canvas, opts = {}) {
  const ctx = canvas.getContext('2d')
  const pts = buildTree(opts.message ?? 'MERRY CHRISTMAS ')
  let theme = THEMES[opts.theme] ?? THEMES.classic
  let colorCache = new Map()
  const grow = opts.grow ?? false
  const cellSize = opts.cellSize ?? 7
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let targets = opts.qrMatrix ? qrTargets(pts, opts.qrMatrix) : null
  let morph = 0 // 0 = tree, 1 = QR
  let morphFrom = 0
  let morphTo = 0
  let morphStart = 0

  // Background stars + falling snow
  const rand = mulberry32(99)
  const stars = Array.from({ length: 140 }, () => ({ x: rand(), y: rand(), s: rand(), p: rand() * TAU }))
  const snow = Array.from({ length: 70 }, () => ({ x: rand(), y: rand(), v: 0.02 + rand() * 0.04, d: rand() * TAU }))

  let width = 0, height = 0, dpr = 1, cols = 0, rows = 0, cw = 0, chh = 0
  let zbuf, cbuf, chbuf, abuf
  function resize() {
    const r = canvas.getBoundingClientRect()
    dpr = Math.min(3, window.devicePixelRatio || 1)
    width = Math.max(1, r.width)
    height = Math.max(1, r.height)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    cw = cellSize * 0.62
    chh = cellSize
    cols = Math.ceil(width / cw)
    rows = Math.ceil(height / chh)
    zbuf = new Float32Array(cols * rows)
    cbuf = new Array(cols * rows)
    chbuf = new Array(cols * rows)
    abuf = new Float32Array(cols * rows)
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)

  function colorOf(p) {
    switch (p.type) {
      case TYPE.NEEDLE: return theme.needles[p.c % theme.needles.length]
      case TYPE.ORNAMENT: return theme.ornaments[p.c % theme.ornaments.length]
      case TYPE.LIGHT: return theme.lights[p.c % theme.lights.length]
      case TYPE.GARLAND: return theme.garland
      case TYPE.STAR: return theme.star
      case TYPE.TRUNK: return theme.trunk
      case TYPE.GROUND: return theme.ground
      case TYPE.GIFT: return p.c < 0 ? theme.garland : theme.gifts[p.c % theme.gifts.length]
      default: return '#ffffff'
    }
  }

  function shade(hex, k) {
    const key = hex + (Math.round(k * 20))
    let v = colorCache.get(key)
    if (!v) {
      const [r, g, b] = hexToRgb(hex)
      const q = Math.round(k * 20) / 20
      v = `rgb(${Math.min(255, r * q) | 0},${Math.min(255, g * q) | 0},${Math.min(255, b * q) | 0})`
      colorCache.set(key, v)
    }
    return v
  }

  let raf = 0
  let layout = null
  let start = performance.now()
  let lastDraw = 0
  let rotation = 0
  let lastNow = start

  function frame(now) {
    raf = requestAnimationFrame(frame)
    if (now - lastDraw < 30) return // ~30 fps
    lastDraw = now
    const dt = Math.min(0.1, (now - lastNow) / 1000)
    lastNow = now
    const t = reduce ? 99 : (now - start) / 1000

    if (morphTo !== morphFrom) {
      const k = Math.min(1, (now - morphStart) / 1400)
      morph = morphFrom + (morphTo - morphFrom) * ease(k)
      if (k >= 1) morphFrom = morphTo
    }

    if (morphTo === 1) {
      // Turn to face the camera so the QR code reads straight on
      const front = Math.round(rotation / TAU) * TAU
      rotation += (front - rotation) * Math.min(1, dt * 4)
    } else {
      rotation += dt * (reduce ? 0 : 0.42)
    }
    const ca = Math.cos(rotation), sa = Math.sin(rotation)
    const pitch = 0.2 * (1 - morph)
    const cp = Math.cos(pitch), sp = Math.sin(pitch)
    const scale = Math.min(height * 0.78, width * 1.1) // tree fills the frame on any aspect
    const cx = width / 2
    const baseY = height * 0.86

    zbuf.fill(-1e9)
    abuf.fill(0)
    let lightsOn = 0
    let lettersOn = 0

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]
      let appear = 1
      if (grow) {
        appear = Math.min(1, Math.max(0, (t - p.t0) / 0.5))
        if (appear <= 0) continue
      }
      if (p.type === TYPE.LIGHT && appear > 0.5) lightsOn++
      if (appear > 0) lettersOn++

      let x = p.x, y = p.y, z = p.z
      if (targets && morph > 0) {
        const q = targets[i]
        x += (q.x - x) * morph
        y += (q.y - y) * morph
        z += (q.z - z) * morph
      }
      // Spin around Y, then tilt toward the camera (the star always faces us)
      const billboard = p.type === TYPE.STAR && morph < 0.5
      const rx = billboard ? x : x * ca + z * sa
      const rz = billboard ? z : -x * sa + z * ca
      const ry = y * cp - rz * sp
      const rz2 = y * sp + rz * cp
      const persp = 3.2 / (3.2 - rz2)
      const sx = cx + rx * persp * scale * 0.85
      const sy = baseY - ry * persp * scale * 0.85
      const col = (sx / cw) | 0
      const row = (sy / chh) | 0
      if (col < 0 || row < 0 || col >= cols || row >= rows) continue
      const idx = row * cols + col
      if (rz2 <= zbuf[idx]) continue

      // Lighting
      const nrx = p.nx * ca + p.nz * sa
      const nrz = -p.nx * sa + p.nz * ca
      const lambert = Math.max(0, nrx * -0.45 + p.ny * 0.5 + nrz * 0.75)
      let k = 0.6 + 0.7 * lambert
      if (p.type === TYPE.LIGHT) k = 0.7 + 0.8 * (0.5 + 0.5 * Math.sin(t * 3 + p.tw))
      if (p.type === TYPE.STAR) k = 1.25
      if (p.type === TYPE.ORNAMENT) k += 0.25 * Math.pow(lambert, 8)
      if (p.type === TYPE.GROUND) k = 0.35 + 0.25 * Math.sin(p.tw)
      k *= 0.75 + 0.25 * Math.min(1, persp)

      let color = colorOf(p)
      let ch = p.ch
      if (morph > 0.5 && targets) {
        color = targets[i].finder ? theme.qrAccent : theme.qr
        k = 0.8 + 0.3 * lambert
        if (p.type === TYPE.LIGHT || p.type === TYPE.STAR) color = '#ffffff'
      }
      zbuf[idx] = rz2
      cbuf[idx] = shade(color, k)
      chbuf[idx] = ch
      abuf[idx] = appear
    }

    // ── Draw ──
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#05070d'
    ctx.fillRect(0, 0, width, height)

    for (const s of stars) {
      ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.5 + s.p))
      ctx.fillStyle = '#ffffff'
      const r = s.s > 0.92 ? 1.4 : 0.8
      ctx.fillRect(s.x * width, s.y * height * 0.8, r, r)
    }

    // Glow behind the star once it's on
    const starOn = grow ? Math.min(1, Math.max(0, (t - 8.2) / 0.8)) : 1
    if (starOn > 0 && morph < 0.5) {
      const gx = cx
      const gy = baseY - (Y1 + 0.07) * scale * 0.85 * 1.03
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, scale * 0.16)
      g.addColorStop(0, `rgba(255,214,120,${0.35 * starOn * (1 - morph * 2)})`)
      g.addColorStop(1, 'rgba(255,214,120,0)')
      ctx.globalAlpha = 1
      ctx.fillStyle = g
      ctx.fillRect(gx - scale * 0.2, gy - scale * 0.2, scale * 0.4, scale * 0.4)
    }

    ctx.font = `700 ${chh * 1.05}px "JetBrains Mono", ui-monospace, Menlo, monospace`
    ctx.textBaseline = 'top'
    for (let i = 0; i < zbuf.length; i++) {
      if (abuf[i] <= 0) continue
      ctx.globalAlpha = abuf[i]
      ctx.fillStyle = cbuf[i]
      ctx.fillText(chbuf[i], (i % cols) * cw, ((i / cols) | 0) * chh)
    }

    // Falling snow
    ctx.globalAlpha = 0.7
    ctx.fillStyle = '#ffffff'
    ctx.font = `${chh}px ui-monospace, Menlo, monospace`
    for (const f of snow) {
      f.y += f.v * dt
      if (f.y > 1) f.y -= 1
      const x = (f.x + 0.01 * Math.sin(t + f.d)) * width
      ctx.fillText(f.y % 0.2 < 0.1 ? '*' : '.', x, f.y * height)
    }
    ctx.globalAlpha = 1

    layout = { cx, cy: baseY - QR_CY * scale * 0.85, size: QR_SIZE * scale * 0.85 }

    opts.onStats?.({
      t,
      rotation: ((rotation * 180) / Math.PI) % 360,
      lights: lightsOn,
      letters: lettersOn,
      done: !grow || t > 8.8,
    })
  }
  raf = requestAnimationFrame(frame)

  return {
    setTheme(name) {
      theme = THEMES[name] ?? theme
      colorCache = new Map()
    },
    setQr(matrix) {
      targets = qrTargets(pts, matrix)
    },
    /** 'qr' or 'tree' */
    morphTo(shape) {
      const goal = shape === 'qr' ? 1 : 0
      if (!targets && goal === 1) return
      morphFrom = morph
      morphTo = goal
      morphStart = performance.now()
    },
    /** Where the QR code sits on screen (CSS px), for a crisp overlay. */
    qrLayout() {
      return layout
    },
    restart() {
      start = performance.now()
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
    },
  }
}
