import * as THREE from 'three'

/**
 * Glowing line drawings in 3D: every stroke is a thin ribbon that always
 * faces her, with a bright core, a soft neon glow, a slow shimmer, and a
 * "draw-on" reveal (uDraw 0→1) with a bright tip, like light drawing itself.
 *
 *   const art = new LineArt(strokes, { width: 0.01, color: '#ffd9a0' })
 *   strokes = [[Vector3, Vector3, ...], ...]  (in the object's local space)
 *   art.setStrokes(strokes)  // update in place (same point counts) for animation
 */
export class LineArt extends THREE.Mesh {
  constructor(strokes, { width = 0.012, color = '#ffe2c0', glow = 1, minWidth = 0.0065 } = {}) {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uWidth: { value: width },
        uMinW: { value: minWidth }, // never thinner than this (radians), so far lines don't break up
        uColor: { value: new THREE.Color(color) },
        uAlpha: { value: 1 },
        uDraw: { value: 1 },
        uGlow: { value: glow },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aNext; attribute float aSide; attribute float aU;
        uniform float uWidth; uniform float uMinW;
        varying float vSide; varying float vU;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec4 wn = modelMatrix * vec4(aNext, 1.0);
          vec3 dir = wn.xyz - wp.xyz;
          dir = length(dir) < 1e-6 ? vec3(1.0, 0.0, 0.0) : normalize(dir);
          vec3 toCam = normalize(cameraPosition - wp.xyz);
          vec3 n = cross(dir, toCam);
          n = length(n) < 1e-6 ? vec3(0.0, 1.0, 0.0) : normalize(n);
          float scale = length(modelMatrix[0].xyz);
          // never thinner than ~0.37° on screen, so far lines stay solid (no shimmering dashes)
          float w = max(uWidth * scale, uMinW * length(cameraPosition - wp.xyz));
          wp.xyz += n * aSide * w * 0.5;
          vSide = aSide; vU = aU;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAlpha; uniform float uDraw; uniform float uGlow; uniform float uTime;
        varying float vSide; varying float vU;
        void main() {
          if (vU > uDraw) discard;
          float d = abs(vSide);
          float core = smoothstep(0.38, 0.0, d);
          float glow = pow(1.0 - d, 2.2) * 0.55 * uGlow;
          float tip = smoothstep(0.035, 0.0, uDraw - vU) * step(uDraw, 0.999);
          float shimmer = 0.9 + 0.1 * sin(vU * 24.0 - uTime * 1.6);
          float a = ((core + glow) * shimmer + tip * 1.2) * uAlpha;
          vec3 col = mix(uColor, vec3(1.0), core * 0.5 + tip * 0.6);
          gl_FragColor = vec4(col * a, a);
          #include <colorspace_fragment>
        }`,
    })
    super(new THREE.BufferGeometry(), material)
    this.frustumCulled = false
    this.renderOrder = 40
    this._build(strokes)
  }

  _build(strokes) {
    const pos = []
    const next = []
    const side = []
    const u = []
    const index = []
    let total = 0
    const lengths = strokes.map((s) => {
      let L = 0
      for (let i = 1; i < s.length; i++) L += s[i].distanceTo(s[i - 1])
      total += L
      return L
    })
    let acc = 0
    let base = 0
    strokes.forEach((s, si) => {
      let along = 0
      for (let i = 0; i < s.length; i++) {
        if (i > 0) along += s[i].distanceTo(s[i - 1])
        const p = s[i]
        const n = i < s.length - 1 ? s[i + 1] : p.clone().multiplyScalar(2).sub(s[i - 1] ?? p)
        const uu = total > 0 ? (acc + along) / total : 0
        for (const sd of [-1, 1]) {
          pos.push(p.x, p.y, p.z)
          next.push(n.x, n.y, n.z)
          side.push(sd)
          u.push(uu)
        }
        if (i < s.length - 1) {
          const k = base + i * 2
          index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
        }
      }
      acc += lengths[si]
      base += s.length * 2
    })
    const g = this.geometry
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('aNext', new THREE.Float32BufferAttribute(next, 3))
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1))
    g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 1))
    g.setIndex(index)
    this._counts = strokes.map((s) => s.length).join(',')
  }

  /** Update point positions (fast path when the stroke shape counts are unchanged). */
  setStrokes(strokes) {
    if (strokes.map((s) => s.length).join(',') !== this._counts) return this._build(strokes)
    const pos = this.geometry.attributes.position.array
    const next = this.geometry.attributes.aNext.array
    let k = 0
    for (const s of strokes) {
      for (let i = 0; i < s.length; i++) {
        const p = s[i]
        const n = i < s.length - 1 ? s[i + 1] : p.clone().multiplyScalar(2).sub(s[i - 1] ?? p)
        for (let r = 0; r < 2; r++) {
          pos[k * 3] = p.x
          pos[k * 3 + 1] = p.y
          pos[k * 3 + 2] = p.z
          next[k * 3] = n.x
          next[k * 3 + 1] = n.y
          next[k * 3 + 2] = n.z
          k++
        }
      }
    }
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.aNext.needsUpdate = true
  }

  set draw(v) {
    this.material.uniforms.uDraw.value = v
  }
  set alpha(v) {
    this.material.uniforms.uAlpha.value = v
    this.visible = v > 0.001
  }
  tick(dt) {
    this.material.uniforms.uTime.value += dt
  }
}

/* ── Drawing helpers ─────────────────────────────────────────────── */
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)

/** Smooth curve through 2D control points [[x,y],...] → Vector3[] (z = 0). */
export function curve(points, samples = 40, closed = false) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => V(x, y, z)), closed, 'centripetal')
  return c.getPoints(samples)
}

/** Straight polyline. */
export const line = (points) => points.map(([x, y, z = 0]) => V(x, y, z))

/** Circle / ellipse. */
export function ellipse(cx, cy, rx, ry = rx, samples = 32, a0 = 0, a1 = Math.PI * 2) {
  return Array.from({ length: samples + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / samples
    return V(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)
  })
}

/**
 * Wrap a flat drawing (x = metres along, y = height) around her on a
 * cylinder of radius R, centred at `angle` degrees (0 = in front).
 */
export function wrap(strokes, R, angle = 0, yOffset = 0) {
  const a0 = THREE.MathUtils.degToRad(angle)
  const put = (x, y) => {
    const a = a0 + x / R
    return V(Math.sin(a) * R, y + yOffset, -Math.cos(a) * R)
  }
  // long segments are subdivided so they bend round her with the cylinder
  // (a two-point horizon line would otherwise cut straight across, right past her)
  return strokes.map((s) => {
    const out = []
    s.forEach((p, i) => {
      if (i > 0) {
        const q = s[i - 1]
        const steps = Math.floor(Math.abs(p.x - q.x) / 0.5)
        for (let k = 1; k < steps; k++) out.push(put(q.x + ((p.x - q.x) * k) / steps, q.y + ((p.y - q.y) * k) / steps))
      }
      out.push(put(p.x, p.y))
    })
    return out
  })
}
