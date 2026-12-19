import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { worldAlpha } from '../timeline'
import { input } from '../input'
import { clamp01, inCubic, outCubic, outExpo, span } from '../ease'
import { LineArt } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import { sfx } from '../sfx'

/**
 * December, "dance with me": the gazebo's lights lift off and fly up into a
 * chandelier above the two of you, while a concert hall draws itself in light
 * all around: columns rising from the floor, two tiers of balconies, arches,
 * a dome overhead, an inlaid dance floor, all mirrored in the floor. You
 * dance underneath it. Before the rose forms, the hall un-draws and the
 * chandelier's lights float up into the sky.
 * Configure in film.js with `hall: { at: 6.5, until: 20 }` (seconds in).
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const R = 6.5 // the hall's radius
const COLS = 14
export const CH = 3.4 // the chandelier's height
export const WIDE = 1.4 // how wide the chandelier spreads (scales its rings and arms)
export const ring = (r, y, n = 96) => Array.from({ length: n + 1 }, (_, i) => V(Math.sin((i / n) * Math.PI * 2) * r, y, -Math.cos((i / n) * Math.PI * 2) * r))
export const at = (a, r, y) => V(Math.sin(a) * r, y, -Math.cos(a) * r)

function hallStrokes() {
  const S = []
  // the inlaid dance floor
  S.push(ring(2.2, 0.02), ring(2.5, 0.02))
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    S.push([at(a, 2.5, 0.02), at(a + Math.PI / 16, 3.4, 0.02), at(a + Math.PI / 8, 2.5, 0.02)])
  }
  S.push(ring(R - 0.2, 0.02))
  // columns, rising from the floor
  for (let i = 0; i < COLS; i++) {
    const a = (i / COLS) * Math.PI * 2
    const d = 0.18 / R
    S.push([at(a - d, R, 0), at(a - d, R, 7)], [at(a + d, R, 0), at(a + d, R, 7)])
    const w = 0.3 / R
    S.push([at(a - w, R, 0), at(a - w, R, 0.35), at(a + w, R, 0.35), at(a + w, R, 0)])
    S.push([at(a - w, R, 6.75), at(a - w, R, 7), at(a + w, R, 7), at(a + w, R, 6.75)])
  }
  // two tiers of balconies, with their railings
  for (const y of [2.6, 4.6]) {
    const r = R - 0.5
    S.push(ring(r, y), ring(r, y - 0.42))
    const n = Math.round((Math.PI * 2 * r) / 0.55)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      S.push([at(a, r, y - 0.42), at(a, r, y)])
    }
  }
  // arches between the columns
  for (let i = 0; i < COLS; i++) {
    const a = (i / COLS) * Math.PI * 2
    const b = ((i + 1) / COLS) * Math.PI * 2
    S.push(new THREE.QuadraticBezierCurve3(at(a, R, 7), at((a + b) / 2, R, 8.4), at(b, R, 7)).getPoints(20))
  }
  // the dome
  S.push(ring(R, 8.2))
  for (let i = 0; i < COLS; i++) {
    const a = (i / COLS) * Math.PI * 2
    S.push(new THREE.QuadraticBezierCurve3(at(a, R, 8.2), at(a, R * 0.8, 12.2), V(0, 12.6, 0)).getPoints(28))
  }
  S.push(ring(5.0, 10.4), ring(3.0, 11.9, 64))
  // the chain the chandelier hangs from
  S.push([V(0, 12.6, 0), V(0, CH + 0.62, 0)])
  return S
}

export function chandelierStrokes() {
  const S = []
  S.push(ring(0.15, CH + 0.6, 24), ring(0.34, CH + 0.34, 48), ring(0.56, CH + 0.1, 64), ring(0.8, CH - 0.14, 80))
  S.push([V(0, CH + 0.62, 0), V(0, CH - 0.42, 0)])
  // curling arms from the stem out to the rings
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    S.push(new THREE.CubicBezierCurve3(V(0, CH - 0.3, 0), at(a, 0.2, CH - 0.45), at(a, 0.7, CH - 0.32), at(a, 0.8, CH - 0.14)).getPoints(16))
    S.push(new THREE.QuadraticBezierCurve3(V(0, CH + 0.2, 0), at(a, 0.5, CH + 0.28), at(a, 0.56, CH + 0.1)).getPoints(12))
  }
  // swags of crystal strands draped between the arms
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const b = ((i + 1) / 16) * Math.PI * 2
    S.push(new THREE.QuadraticBezierCurve3(at(a, 0.8, CH - 0.14), at((a + b) / 2, 0.86, CH - 0.32), at(b, 0.8, CH - 0.14)).getPoints(10))
  }
  return S
}

/** Where each light of the chandelier sits (relative to its centre line). */
export function chandelierLights() {
  const L = []
  for (let i = 0; i < 16; i++) L.push({ p: at((i / 16) * Math.PI * 2, 0.8, CH - 0.06), kind: 'candle' })
  for (let i = 0; i < 10; i++) L.push({ p: at((i / 10) * Math.PI * 2 + 0.3, 0.56, CH + 0.18), kind: 'candle' })
  for (let i = 0; i < 6; i++) L.push({ p: at((i / 6) * Math.PI * 2, 0.34, CH + 0.4), kind: 'candle' })
  // crystal drops hanging below the rings
  for (let i = 0; i < 32; i++) L.push({ p: at((i / 32) * Math.PI * 2, 0.84, CH - 0.36 - (i % 2) * 0.08), kind: 'crystal' })
  for (let i = 0; i < 16; i++) L.push({ p: at((i / 16) * Math.PI * 2 + 0.2, 0.5, CH - 0.12 - (i % 2) * 0.06), kind: 'crystal' })
  L.push({ p: V(0, CH - 0.5, 0), kind: 'finial' })
  L.push({ p: V(0, CH, 0), kind: 'halo' }) // the soft glow it casts around itself
  return L
}

export default function Hall({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const startAt = scene.start + (scene.hall?.at ?? 6.5)
  const untilAt = scene.start + (scene.hall?.until ?? 20)
  const group = useRef()
  const chand = useRef()

  const hall = useMemo(() => new LineArt(hallStrokes(), { width: 0.022, color: '#ffd9b0', glow: 1.0 }), [])
  const hallRef = useMemo(() => {
    const m = new THREE.Mesh(hall.geometry, hall.material.clone())
    m.scale.y = -1 // its reflection in the mirror floor
    m.frustumCulled = false
    m.renderOrder = 39
    return m
  }, [hall])
  const frame = useMemo(() => new LineArt(chandelierStrokes(), { width: 0.008, color: '#ffe6c0', glow: 1.5, minWidth: 0.004 }), [])
  const lights = useMemo(() => chandelierLights(), [])
  // where each light starts: up in the gazebo's dome, where its lights were
  const from = useMemo(
    () =>
      lights.map((_, i) => {
        const a = Math.random() * Math.PI * 2
        const r = 0.6 + Math.random() * 2
        return at(a, r, 2.3 + (1 - r / 2.6) * 1.1)
      }),
    [lights],
  )
  const geo = useMemo(() => glowGeometry(lights.length), [lights])
  const mat = useMemo(() => glowMaterial('#ffe3a8', '#ffffff'), [])
  const st = useRef({ placed: false, cues: {} })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const world = worldAlpha(t)
    const on = t > startAt - 0.2 && t < untilAt + 4.5
    group.current.visible = on
    if (!on) {
      if (t < startAt) (S.placed = false), (S.cues = {})
      return
    }
    const time = s.clock.elapsedTime
    const beat = clock.music.beat
    // centred on the two of you
    if (!S.placed) {
      group.current.position.set(input.head.x, 0, input.head.z)
      S.placed = true
    }
    const cue = (name, when, fn) => t >= when && !S.cues[name] && ((S.cues[name] = true), fn())
    const centre = V(input.head.x, CH, input.head.z)
    cue('lift', startAt, () => (sfx.whoosh?.(centre), sfx.chime?.(centre)))
    cue('lit', startAt + 4, () => sfx.sparkle?.(centre, 6))
    cue('gone', untilAt, () => sfx.whoosh?.(centre))

    // The hall draws itself (floor first, columns rising, balconies, arches, then the dome)…
    const clear = inCubic(span(t, untilAt, 3))
    hall.draw = outCubic(span(t, startAt + 0.4, 8)) * (1 - clear)
    hall.alpha = world * 0.8 * (1 - span(t, untilAt + 2, 1.5))
    hall.material.uniforms.uGlow.value = 1.0 + beat * 0.35
    hall.tick(dt)
    const ru = hallRef.material.uniforms
    ru.uDraw.value = hall.draw
    ru.uAlpha.value = hall.alpha * 0.28
    ru.uTime.value = hall.material.uniforms.uTime.value
    ru.uGlow.value = 0.8
    hallRef.visible = hall.visible

    // …while the lights fly up and become the chandelier, which then turns slowly
    chand.current.rotation.y += dt * 0.08
    frame.draw = outCubic(span(t, startAt + 3.4, 2.2))
    frame.alpha = world * (1 - span(t, untilAt, 1.5))
    frame.material.uniforms.uGlow.value = 1.5 + beat * 0.5
    frame.tick(dt)

    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    const rot = chand.current.rotation.y
    const c = Math.cos(rot)
    const sn = Math.sin(rot)
    lights.forEach((L, i) => {
      // fly from the gazebo's dome to its place on the chandelier, on a curl
      const k = outExpo(span(t, startAt + (i % 16) * 0.12, 3.6))
      const tgt = V((L.p.x * c + L.p.z * sn) * WIDE, L.p.y, (-L.p.x * sn + L.p.z * c) * WIDE)
      if (L.kind === 'crystal') tgt.y += Math.sin(time * 1.3 + i) * 0.01 // a gentle sway
      const p = from[i].clone().lerp(tgt, k)
      const curl = Math.sin(k * Math.PI) * 0.6
      p.x += Math.cos(i + k * 4) * curl
      p.z += Math.sin(i + k * 4) * curl
      // at the end, they float up into the sky
      const rise = inCubic(span(t, untilAt + (i % 10) * 0.1, 3))
      p.y += rise * 6
      p.x *= 1 + rise * 0.8
      p.z *= 1 + rise * 0.8
      pos.set([p.x, p.y, p.z], i * 3)
      const twinkle = L.kind === 'crystal' ? 0.6 + 0.4 * Math.pow(Math.max(0, Math.sin(time * 2.2 + i * 1.7)), 6) + beat * 0.4 : 0.9 + 0.1 * Math.sin(time * 9 + i)
      br[i] = world * (L.kind === 'finial' ? 1.8 : L.kind === 'halo' ? 0.28 + beat * 0.12 : twinkle * 1.4) * clamp01(k * 3) * (1 - span(t, untilAt + 1.5, 2))
      sz[i] = L.kind === 'candle' ? 0.085 : L.kind === 'finial' ? 0.12 : L.kind === 'halo' ? 2.4 : 0.05
    })
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
    mat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    mat.uniforms.uAlpha.value = 1
    // a little tinkle of crystal now and then while you dance
    if (t > startAt + 4 && t < untilAt && time - (S.tinkle ?? 0) > 4.5) (S.tinkle = time), sfx.sparkle?.(centre, 3)
  })

  return (
    <group ref={group}>
      <primitive object={hall} />
      <primitive object={hallRef} />
      <group ref={chand} scale={[WIDE, 1, WIDE]}>
        <primitive object={frame} />
      </group>
      <points geometry={geo} material={mat} frustumCulled={false} renderOrder={66} />
    </group>
  )
}
