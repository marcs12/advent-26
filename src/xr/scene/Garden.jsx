import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { envelope, worldAlpha, TIMELINE } from '../timeline'
import { input } from '../input'
import { clamp01, span } from '../ease'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'

/**
 * Vancouver, July: "look down". When she does, flowers start opening right
 * at her feet and spiral outward along four glowing arms, the spaces between
 * them filling in behind as the spiral sweeps round, until she's standing in
 * a sea of flowers so deep she can't see past it.
 *
 * Close to her: bushes of real 3D flowers (leaves, a stem that grows up, a
 * bud of cupped petals that opens, a glowing centre), swaying and breathing
 * with the song. Further out: thousands of crossed cards of blossoms that get
 * taller towards the horizon, so the garden becomes a wall of flowers.
 * Both are single instanced meshes, so it stays light enough for the Quest.
 * Configure in film.js with `moment: 'garden'` and `gardenAt` (seconds in).
 */
const ARMS = 4
const BUSHES = 420 // bushes of 3D flowers close to her…
const PER_BUSH = 5
const FLOWERS = BUSHES * PER_BUSH
const NEAR = 8 // …out to here (m)
const CARDS = 5500 // then a sea of blossoms out to the horizon
const REACH = 34 // how far the garden spreads (m)
const SPREAD = 11 // seconds for the spiral to reach the horizon
const OPEN = 1.9 // seconds each flower takes to grow and open
const TWIST = 0.5 // how tightly the arms wind (radians per metre)
const PETALS = 5

const PALETTE = ['#ffb3c8', '#ffd6a5', '#e5b8ff', '#fff3e0', '#ffc2e2', '#ffe58f', '#b8d8ff', '#ff9eb5'].map((c) => new THREE.Color(c))

// when the spiral's front reaches radius r (seconds after it starts)
const armTime = (r) => SPREAD * Math.pow(Math.min(r, REACH) / REACH, 0.7)
const armAngle = (r, arm) => (arm / ARMS) * Math.PI * 2 + r * TWIST

/** One flower, in its own frame: petals (kind 0), stem (1), centre (2). */
function flowerGeometry() {
  const pos = []
  const nrm = []
  const az = []
  const kind = []
  const along = []
  const idx = []
  const push = (p, n, a, k, u) => {
    pos.push(...p)
    nrm.push(...n)
    az.push(a)
    kind.push(k)
    along.push(u)
    return pos.length / 3 - 1
  }
  // petals: a cupped, rounded blade along +x from the centre, length 1
  const SU = 2
  const SV = 2
  for (let pIdx = 0; pIdx < PETALS; pIdx++) {
    const a = (pIdx / PETALS) * Math.PI * 2
    const grid = []
    for (let i = 0; i <= SU; i++) {
      const u = i / SU
      const w = Math.sin(Math.PI * Math.pow(u, 0.75)) * 0.42 + 0.04
      const row = []
      for (let j = 0; j <= SV; j++) {
        const v = (j / SV) * 2 - 1
        const y = v * v * 0.14 * w + u * u * 0.08 // cupped across, curling up at the tip
        row.push(push([u, y, v * w], [0, 1, 0], a, 0, u))
      }
      grid.push(row)
    }
    for (let i = 0; i < SU; i++)
      for (let j = 0; j < SV; j++) {
        const A = grid[i][j]
        const B = grid[i + 1][j]
        const C = grid[i + 1][j + 1]
        const D = grid[i][j + 1]
        idx.push(A, B, C, A, C, D)
      }
  }
  // stem: two crossed ribbons from the ground (y = -1) up to the flower (y = 0)
  for (const [dx, dz] of [
    [1, 0],
    [0, 1],
  ]) {
    const rows = []
    for (let i = 0; i <= 2; i++) {
      const y = -1 + i / 2
      rows.push([push([-dx, y, -dz], [dz, 0, dx], 0, 1, i / 2), push([dx, y, dz], [dz, 0, dx], 0, 1, i / 2)])
    }
    for (let i = 0; i < 2; i++) idx.push(rows[i][0], rows[i][1], rows[i + 1][1], rows[i][0], rows[i + 1][1], rows[i + 1][0])
  }
  // leaves: two blades at the foot of the stem, arching outwards (kind 3)
  for (const a of [0.4, 0.4 + Math.PI]) {
    const rows = []
    for (let i = 0; i <= 2; i++) {
      const u = i / 2
      const w = Math.sin(Math.PI * u) * 0.22 + 0.01
      rows.push([push([u, u * 0.55 - u * u * 0.3, -w], [0, 1, 0], a, 3, u), push([u, u * 0.55 - u * u * 0.3, w], [0, 1, 0], a, 3, u)])
    }
    for (let i = 0; i < 2; i++) idx.push(rows[i][0], rows[i][1], rows[i + 1][1], rows[i][0], rows[i + 1][1], rows[i + 1][0])
  }
  // centre: a small octahedron
  const c = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ].map((p) => push(p, p, 0, 2, 0))
  for (const [a, b, d] of [
    [0, 2, 4],
    [4, 2, 1],
    [1, 2, 5],
    [5, 2, 0],
    [4, 3, 0],
    [1, 3, 4],
    [5, 3, 1],
    [0, 3, 5],
  ])
    idx.push(c[a], c[b], c[d])

  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3))
  g.setAttribute('aAz', new THREE.Float32BufferAttribute(az, 1))
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1))
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1))
  g.setIndex(idx)
  return g
}

export default function Garden({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const askAt = scene.start + (scene.gardenAt ?? 11)
  const autoAt = askAt + 5
  const next = TIMELINE[scene.index + 1]
  const cta = useRef()
  const st = useRef({ bloomAt: null, lookFor: 0, center: new THREE.Vector3(), placed: false, chimed: 0 })

  // Every flower: where it grows, how big and tall, its colour, and when it opens
  const { geo, when, offsets, stems } = useMemo(() => {
    const g = flowerGeometry()
    g.instanceCount = FLOWERS
    const offset = new Float32Array(FLOWERS * 3)
    const size = new Float32Array(FLOWERS)
    const stem = new Float32Array(FLOWERS)
    const color = new Float32Array(FLOWERS * 3)
    const phase = new Float32Array(FLOWERS)
    const twist = new Float32Array(FLOWERS)
    const when = new Float32Array(FLOWERS)
    const place = (i, r, a, t) => {
      offset.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3)
      // small and low at her feet, taller and bigger out in the field
      size[i] = (0.05 + Math.random() * 0.04) * (1 + Math.min(r, 8) * 0.16)
      stem[i] = (0.08 + Math.random() * 0.07) * (1 + Math.min(r, 8) * 0.3)
      PALETTE[(Math.random() * PALETTE.length) | 0].toArray(color, i * 3)
      phase[i] = Math.random() * 6.28
      twist[i] = Math.random() * 6.28
      when[i] = t
    }
    // bushes, a quarter of them along the spiral arms, the rest filling in;
    // each bush is a clump of flowers at different heights
    const gap = (Math.PI * 2) / ARMS
    let i = 0
    for (let b = 0; b < BUSHES; b++) {
      let r
      let a
      let t0
      if (b < BUSHES / 4) {
        const arm = b % ARMS
        r = 0.4 + Math.pow((b / ARMS) / (BUSHES / 4 / ARMS), 1.1) * NEAR
        a = armAngle(r, arm) + (Math.random() - 0.5) * 0.25
        t0 = armTime(r)
      } else {
        const n = b - BUSHES / 4
        r = 0.45 + Math.pow((n + 1) / (BUSHES * 0.75), 0.75) * NEAR
        a = n * 2.39996
        const behind = (((a - armAngle(r, 0)) % gap) + gap) % gap
        t0 = armTime(r) + 0.3 + (1 - behind / gap) * 1.2
      }
      const spread = 0.1 + Math.min(r, 6) * 0.04
      for (let f = 0; f < PER_BUSH; f++) {
        const fa = Math.random() * Math.PI * 2
        const fr = Math.sqrt(Math.random()) * spread
        const x = Math.cos(a) * r + Math.cos(fa) * fr
        const z = Math.sin(a) * r + Math.sin(fa) * fr
        place(i++, Math.hypot(x, z), Math.atan2(z, x), t0 + f * 0.08)
        stem[i - 1] *= 0.6 + Math.random() * 0.8
      }
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offset, 3))
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 1))
    g.setAttribute('aStem', new THREE.InstancedBufferAttribute(stem, 1))
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3))
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1))
    g.setAttribute('aTwist', new THREE.InstancedBufferAttribute(twist, 1))
    // when each flower opens is fixed; the GPU works out how open it is every frame
    g.setAttribute('aWhen', new THREE.InstancedBufferAttribute(when, 1))
    return { geo: g, when, offsets: offset, stems: stem }
  }, [])

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        defines: { NEAR_FADE: (NEAR + 1.5).toFixed(1), OPEN_S: OPEN.toFixed(2) },
        uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uBeat: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSince: { value: -1 } },
        vertexShader: /* glsl */ `
          attribute float aAz; attribute float aKind; attribute float aAlong;
          attribute vec3 aOffset; attribute float aSize; attribute float aStem; attribute vec3 aColor;
          attribute float aPhase; attribute float aTwist; attribute float aWhen;
          uniform float uTime; uniform float uBeat; uniform vec3 uCenter; uniform float uSince;
          varying vec3 vColor; varying float vKind; varying float vAlong; varying vec3 vN; varying vec3 vView; varying float vFar; varying float vBloom;
          mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
          void main() {
            // how open it is: grows and opens (with a little overshoot) once the spiral reaches it
            float k = uSince < 0.0 ? 0.0 : clamp((uSince - aWhen) / OPEN_S, 0.0, 1.0);
            float aBloom = k <= 0.0 ? 0.0 : 1.0 - pow(1.0 - k, 3.0) + sin(k * 3.14159) * 0.1;
            float grow = smoothstep(0.0, 0.45, aBloom);   // the stem rises first
            float open = smoothstep(0.3, 1.0, aBloom);    // then the bud opens
            // a breeze bends the stem; the head follows
            vec2 sway = vec2(sin(uTime * 0.9 + aPhase), cos(uTime * 0.7 + aPhase * 1.3)) * 0.035 * aStem * grow;
            vec3 head = vec3(sway.x, aStem * grow, sway.y);
            vec3 p; vec3 n;
            if (aKind < 0.5) {
              // a petal: closed it stands up (a bud); open it spreads into a cup
              float lift = mix(1.4, 0.42, open) - uBeat * 0.05 * open;
              p = position; n = normal;
              p.xy = rot(-lift) * p.xy; n.xy = rot(-lift) * n.xy;
              float az = aAz + aTwist;
              p.xz = rot(az) * p.xz; n.xz = rot(az) * n.xz;
              p = p * aSize * (0.25 + 0.75 * grow) * (1.0 + uBeat * 0.04) + head;
            } else if (aKind < 1.5) {
              // the stem: a thin ribbon from the ground up to the head, curving with the sway
              float h = position.y + 1.0;
              p = vec3(position.x * 0.0045, aStem * grow * h, position.z * 0.0045);
              p.xz += sway * h * h;
              n = normal;
            } else if (aKind < 2.5) {
              p = position * aSize * 0.16 * open + head + vec3(0.0, aSize * 0.05, 0.0);
              n = position;
            } else {
              // a leaf at the foot of the stem, unfurling as it grows
              p = position; n = normal;
              p.xy = rot(-mix(1.2, 0.0, grow)) * p.xy;
              float az = aAz + aTwist * 1.7;
              p.xz = rot(az) * p.xz; n.xz = rot(az) * n.xz;
              p = p * aSize * 1.5 * grow;
              p.xz += sway * 0.2;
            }
            vec3 world = uCenter + aOffset + p;
            vColor = aColor; vKind = aKind; vAlong = aAlong; vBloom = aBloom;
            vN = normalize(n);
            vView = normalize(cameraPosition - world);
            vFar = length(aOffset.xz);
            gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uAlpha; uniform float uBeat;
          varying vec3 vColor; varying float vKind; varying float vAlong; varying vec3 vN; varying vec3 vView; varying float vFar; varying float vBloom;
          void main() {
            if (vBloom < 0.01) discard;
            vec3 n = normalize(vN);
            if (!gl_FrontFacing) n = -n;
            float lit = 0.55 + 0.45 * max(dot(n, normalize(vec3(0.3, 1.0, 0.2))), 0.0);
            float rim = pow(1.0 - abs(dot(n, normalize(vView))), 2.0);
            vec3 col;
            if (vKind < 0.5) {
              // deeper at the base, glowing at the tips, a bright edge of light
              col = mix(vColor * 0.55 + vec3(0.12, 0.02, 0.06), vColor * 1.25, vAlong) * lit + vColor * rim * 0.8;
              col *= 1.0 + uBeat * 0.15;
            } else if (vKind < 1.5) {
              col = vec3(0.2, 0.5, 0.35) * (0.5 + 0.5 * vAlong);
            } else if (vKind < 2.5) {
              col = vec3(1.0, 0.82, 0.45) * 1.6;
            } else {
              col = vec3(0.1, 0.32, 0.22) * lit + vec3(0.2, 0.6, 0.4) * rim * 0.4;
            }
            float fade = 1.0 - smoothstep(NEAR_FADE - 1.5, NEAR_FADE, vFar);
            gl_FragColor = vec4(col, uAlpha * fade);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  // The sea beyond: crossed cards of blossoms, taller towards the horizon
  const { cardGeo } = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry()
    // two quads crossed at right angles, from the ground (y 0) to y 1
    const P = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5]
    const UV = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2))
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7])
    g.instanceCount = CARDS
    const off = new Float32Array(CARDS * 3)
    const size = new Float32Array(CARDS * 2)
    const col = new Float32Array(CARDS * 3)
    const seed = new Float32Array(CARDS)
    const when = new Float32Array(CARDS)
    const gap = (Math.PI * 2) / ARMS
    for (let i = 0; i < CARDS; i++) {
      const r = NEAR - 1 + Math.pow(Math.random(), 0.9) * (REACH - NEAR + 1)
      const a = Math.random() * Math.PI * 2
      off.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3)
      // taller and wider the further out, so the horizon disappears behind them
      const h = 0.35 + Math.pow((r - NEAR + 1) / (REACH - NEAR + 1), 1.3) * 1.9 + Math.random() * 0.25
      size.set([h * (1.1 + Math.random() * 0.5), h], i * 2)
      PALETTE[(Math.random() * PALETTE.length) | 0].toArray(col, i * 3)
      seed[i] = Math.random() * 100
      const behind = (((a - armAngle(r, 0)) % gap) + gap) % gap
      when[i] = armTime(r) + 0.2 + (1 - behind / gap) * 1.2
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3))
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2))
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3))
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1))
    g.setAttribute('aWhen', new THREE.InstancedBufferAttribute(when, 1))
    return { cardGeo: g }
  }, [])
  const cardMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: mat.uniforms, // same time, beat, fade, centre and bloom clock as the near flowers
        defines: { OPEN_S: OPEN.toFixed(2) },
        vertexShader: /* glsl */ `
          attribute vec3 aOffset; attribute vec2 aSize; attribute vec3 aColor; attribute float aSeed; attribute float aWhen;
          uniform float uTime; uniform vec3 uCenter; uniform float uSince;
          varying vec2 vUv; varying vec3 vColor; varying float vSeed; varying float vBloom; varying float vFar;
          void main() {
            float k = uSince < 0.0 ? 0.0 : clamp((uSince - aWhen) / OPEN_S, 0.0, 1.0);
            float aBloom = 1.0 - pow(1.0 - k, 3.0);
            vUv = uv; vColor = aColor; vSeed = aSeed; vBloom = k <= 0.0 ? 0.0 : aBloom;
            float grow = smoothstep(0.0, 0.6, aBloom);
            if (k <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // not yet: skip it entirely
            vec3 p = position;
            p.xz *= aSize.x; p.y *= aSize.y * (0.15 + 0.85 * grow);
            // the tops sway in the breeze
            p.x += sin(uTime * 0.8 + aSeed) * 0.06 * p.y;
            p.z += cos(uTime * 0.6 + aSeed * 1.3) * 0.06 * p.y;
            vec3 world = uCenter + aOffset + p;
            vFar = length(aOffset.xz);
            gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uAlpha; uniform float uBeat; uniform float uTime;
          varying vec2 vUv; varying vec3 vColor; varying float vSeed; varying float vBloom; varying float vFar;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            if (vBloom < 0.01 || uAlpha < 0.02) discard;
            float open = smoothstep(0.25, 1.0, vBloom);
            // a clump of blossoms: a few rows of jittered flowers, the top rows fullest
            vec2 g = vUv * vec2(4.0, 3.0);
            vec2 cell = floor(g);
            vec2 f = fract(g) - 0.5;
            float h = hash(cell + vSeed);
            vec2 c = f - (vec2(hash(cell + vSeed + 1.7), hash(cell + vSeed + 3.1)) - 0.5) * 0.5;
            float r = length(c) * 2.0;
            float a = atan(c.y, c.x) + h * 6.28;
            float k = 5.0 + floor(h * 3.0);
            float petal = (0.45 + 0.55 * pow(abs(cos(a * k * 0.5)), 0.7)) * (0.55 + 0.45 * h) * open;
            float flower = step(r, petal) * step(0.25, h + vUv.y * 0.6);
            // stems and leaves fill in underneath, so it reads as a thick bush
            float leaf = step(abs(f.x + sin(f.y * 6.0 + vSeed) * 0.08), 0.06 + 0.12 * (1.0 - vUv.y)) * step(vUv.y, 0.85);
            if (flower < 0.5 && leaf < 0.5) discard;
            vec3 col;
            if (flower > 0.5) {
              vec3 tint = mix(vColor, vec3(1.0, 0.85, 0.95), h * 0.35);
              col = tint * (0.75 + 0.5 * (1.0 - r / max(petal, 0.01))) + vec3(1.0, 0.85, 0.45) * step(r, 0.12 * open) * 0.9;
              col *= 1.0 + uBeat * 0.12;
            } else {
              col = vec3(0.08, 0.28, 0.2) * (0.5 + vUv.y);
            }
            // a touch of haze far away, but never see-through
            col = mix(col, col * 0.6 + vec3(0.25, 0.12, 0.2), smoothstep(14.0, 34.0, vFar) * 0.6);
            gl_FragColor = vec4(col * uAlpha, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [mat],
  )

  // The ground itself: a carpet of tiny blossoms and leaves under the bushes,
  // blooming with the same spiral, so not a patch of floor shows through
  const carpetMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: mat.uniforms,
        defines: { ARMS_F: ARMS.toFixed(1), SPREAD_F: SPREAD.toFixed(2), REACH_F: REACH.toFixed(1), TWIST_F: TWIST.toFixed(3), RADIUS: (NEAR + 2).toFixed(1), OPEN_S: OPEN.toFixed(2) },
        vertexShader: /* glsl */ `
          uniform vec3 uCenter;
          varying vec2 vXZ;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vXZ = w.xz - uCenter.xz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uAlpha; uniform float uSince; uniform float uBeat;
          varying vec2 vXZ;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          vec3 palette(float h) {
            if (h < 0.17) return vec3(1.0, 0.70, 0.78);
            if (h < 0.34) return vec3(1.0, 0.84, 0.65);
            if (h < 0.5) return vec3(0.9, 0.72, 1.0);
            if (h < 0.67) return vec3(1.0, 0.95, 0.88);
            if (h < 0.84) return vec3(1.0, 0.9, 0.56);
            return vec3(0.72, 0.85, 1.0);
          }
          void main() {
            float r = length(vXZ);
            if (uSince < 0.0 || r > RADIUS) discard;
            // when the spiral reaches this spot
            float gap = 6.28318 / ARMS_F;
            float a = atan(vXZ.y, vXZ.x);
            float behind = mod(a - r * TWIST_F, gap);
            float when = SPREAD_F * pow(min(r, REACH_F) / REACH_F, 0.7) + 0.2 + (1.0 - behind / gap) * 1.2;
            float k = clamp((uSince - when) / OPEN_S, 0.0, 1.0);
            if (k <= 0.0) discard;
            // tiny blossoms in a jittered grid (turned, so no grid lines show)
            vec3 col = vec3(0.06, 0.2, 0.14) * (0.75 + 0.5 * hash(floor(vXZ * 14.0)));
            vec2 q = mat2(0.77, -0.64, 0.64, 0.77) * vXZ;
            vec2 g = q * 12.0;
            vec2 cell = floor(g);
            float h = hash(cell + 9.1);
            vec2 f = fract(g) - 0.5 - (vec2(hash(cell), hash(cell + 2.3)) - 0.5) * 0.6;
            float pr = length(f) * 2.0;
            float pa = atan(f.y, f.x) + h * 6.28;
            float petal = (0.55 + 0.45 * abs(cos(pa * 2.5))) * (0.65 + 0.35 * h) * k;
            if (pr < petal && h > 0.1) {
              col = palette(h) * (0.5 + 0.35 * (1.0 - pr / petal)) * (1.0 + uBeat * 0.1);
              if (pr < 0.18 * k) col = vec3(1.0, 0.85, 0.45);
            }
            float edge = 1.0 - smoothstep(RADIUS - 2.0, RADIUS, r);
            gl_FragColor = vec4(col, uAlpha * k * edge);
            #include <colorspace_fragment>
          }`,
      }),
    [mat],
  )

  // the four bright sparks leading the spiral arms, and pollen drifting up after
  const LEAD = ARMS * 6
  const POLLEN = 200
  const glowGeo = useMemo(() => glowGeometry(LEAD + POLLEN), [])
  const glowMat = useMemo(() => glowMaterial('#ffffff', '#ffd98a'), [])
  const pollen = useMemo(() => Array.from({ length: POLLEN }, () => ({ i: (Math.random() * FLOWERS) | 0, age: Math.random() * 4, life: 3 + Math.random() * 3 })), [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const lt = t - scene.start
    const a = envelope(lt, scene.length, 1, next?.cut ? 1.3 : 3) * worldAlpha(t)
    const time = s.clock.elapsedTime
    mat.uniforms.uAlpha.value = a
    // once the garden has gone, don't draw it at all (its flowers write depth,
    // and would cut dark holes in things drawn after them in later places)
    mat.visible = cardMat.visible = carpetMat.visible = glowMat.visible = a > 0.001
    mat.uniforms.uTime.value = time
    mat.uniforms.uBeat.value = clock.music.beat
    glowMat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    glowMat.uniforms.uAlpha.value = a
    if (t < scene.start) (S.bloomAt = null), (S.placed = false), (S.chimed = 0)

    // the invitation, just in front of wherever she's looking
    if (!S.placed && t > askAt - 0.5) {
      const f = input.dir.clone().setY(0).normalize()
      cta.current.position.copy(input.head).addScaledVector(f, 1.3)
      cta.current.position.y = input.head.y - 0.12
      cta.current.rotation.set(0, Math.atan2(-f.x, -f.z), 0)
      S.center.set(input.head.x, 0, input.head.z)
      S.placed = true
    }
    // she looks down (or it starts on its own a few seconds later)
    if (S.bloomAt == null && t > askAt) {
      S.lookFor = input.dir.y < -0.45 ? S.lookFor + dt : 0
      if (S.lookFor > 0.25 || t > autoAt) {
        S.bloomAt = t
        S.center.set(input.head.x, 0, input.head.z)
        sfx.chime?.(S.center.clone().setY(0.3))
      }
    }
    mat.uniforms.uCenter.value.copy(S.center)

    const since = S.bloomAt == null ? -1 : t - S.bloomAt
    mat.uniforms.uSince.value = since

    const gp = glowGeo.attributes.position.array
    const gb = glowGeo.attributes.aBright.array
    const gs = glowGeo.attributes.aSize.array
    // the leading sparks, each with a short trail, running out along the arms
    for (let arm = 0; arm < ARMS; arm++)
      for (let k = 0; k < 6; k++) {
        const j = arm * 6 + k
        const tt = since - k * 0.07
        let r = -1
        if (tt > 0 && tt < SPREAD) r = REACH * Math.pow(tt / SPREAD, 1 / 0.7)
        if (r < 0) {
          gb[j] = 0
          continue
        }
        const ang = armAngle(r, arm)
        gp.set([S.center.x + Math.cos(ang) * r, 0.12 + Math.min(r, 8) * 0.04, S.center.z + Math.sin(ang) * r], j * 3)
        gb[j] = (1.6 - k * 0.22) * (1 - span(tt, SPREAD - 1, 1))
        gs[j] = (0.05 - k * 0.006) * (1 + r * 0.15)
      }
    // a soft sparkle sound as the arms sweep out
    if (since > 0 && since < SPREAD && since > S.chimed * 0.8) {
      S.chimed++
      const r = REACH * Math.pow(since / SPREAD, 1 / 0.7) * 0.6
      const ang = armAngle(r, S.chimed % ARMS)
      sfx.sparkle?.({ x: S.center.x + Math.cos(ang) * r, y: 0.2, z: S.center.z + Math.sin(ang) * r }, 3)
    }
    // pollen rising from open flowers
    pollen.forEach((p, k) => {
      const j = LEAD + k
      p.age += dt
      if (p.age > p.life) (p.age = 0), (p.i = (Math.random() * FLOWERS * 0.6) | 0)
      const o = p.i * 3
      gp.set([S.center.x + offsets[o] + Math.sin(p.age * 1.3 + k) * 0.05, stems[p.i] + p.age * 0.12, S.center.z + offsets[o + 2] + Math.cos(p.age + k) * 0.05], j * 3)
      gb[j] = since - when[p.i] > OPEN ? Math.sin((p.age / p.life) * Math.PI) * 0.6 : 0
      gs[j] = 0.012
    })
    glowGeo.attributes.position.needsUpdate = true
    glowGeo.attributes.aBright.needsUpdate = true
    glowGeo.attributes.aSize.needsUpdate = true
  })

  return (
    <>
      <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={-5} />
      <mesh geometry={cardGeo} material={cardMat} frustumCulled={false} renderOrder={-6} />
      <mesh material={carpetMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} renderOrder={-7} frustumCulled={false}>
        <circleGeometry args={[40, 64]} />
      </mesh>
      <points geometry={glowGeo} material={glowMat} frustumCulled={false} renderOrder={34} />
      <group ref={cta}>
        <AnimatedText font="italic" size={0.05} color="#fff1e0" position={[0, 0, 0]} start={askAt} end={() => Math.min((st.current.bloomAt ?? Infinity) + 2.2, scene.start + scene.length)} inDur={1.4} outDur={1.2} spread={0.5} float={0.006}>
          look down
        </AnimatedText>
      </group>
    </>
  )
}
