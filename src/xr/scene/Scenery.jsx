import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, envelope, worldAlpha } from '../timeline'
import { dotTexture } from './dot'

/**
 * The atmosphere of each place. Every element fades in with its scene
 * and out as the next one arrives, so places dissolve into each other.
 */
export default function Scenery() {
  return TIMELINE.filter((s) => s.scenery).map((s) => <PlaceScenery key={s.index} scene={s} />)
}

function PlaceScenery({ scene }) {
  const { clock } = useFilm()
  // Dissolve with the flow of light between places; otherwise fade slowly
  const fin = scene.cut ? 1 : 3.5
  const next = TIMELINE[scene.index + 1]
  const fout = next?.cut ? 1.3 : 3
  const alpha = () => envelope(clock.time() - scene.start, scene.length, fin, fout) * worldAlpha(clock.time())
  const sc = scene.scenery
  const horizon = scene.mood?.[1] ?? '#333'
  return (
    <>
      {sc.mountains && <Mountains alpha={alpha} color={horizon} seed={scene.index * 7 + 3} />}
      {sc.snow && <Particles alpha={alpha} kind="snow" />}
      {sc.petals && <Particles alpha={alpha} kind="petals" />}
      {sc.fireflies && <Particles alpha={alpha} kind="fireflies" />}
      {sc.lanterns && <Particles alpha={alpha} kind="lanterns" />}
      {sc.mist && <Particles alpha={alpha} kind="mist" />}
    </>
  )
}

/** Three layered ridges in front of her. Nearer = darker. */
function Mountains({ alpha, color, seed }) {
  const layers = useMemo(() => {
    const base = new THREE.Color(color)
    return [
      { r: 26, h: 7, c: base.clone().multiplyScalar(0.55), s: seed },
      { r: 34, h: 10, c: base.clone().multiplyScalar(0.38), s: seed + 1 },
      { r: 44, h: 14, c: base.clone().multiplyScalar(0.25), s: seed + 2 },
    ].map((l) => ({ ...l, geo: ridge(l.r, l.h, l.s) }))
  }, [color, seed])
  const mats = useRef([])

  useFrame(() => {
    const a = alpha()
    mats.current.forEach((m) => m && (m.opacity = a))
  })

  return layers.map((l, i) => (
    <mesh key={i} geometry={l.geo} renderOrder={-5 + i}>
      <meshBasicMaterial
        ref={(m) => (mats.current[i] = m)}
        color={l.c}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        opacity={0}
      />
    </mesh>
  ))
}

function ridge(radius, height, seed) {
  const seg = 160
  const arc = Math.PI * 1.4 // in front and to the sides
  const pos = []
  const idx = []
  const n = (x) => Math.sin(x * 1.7 + seed) * 0.5 + Math.sin(x * 4.3 + seed * 2.1) * 0.3 + Math.sin(x * 9.1 + seed * 0.7) * 0.2
  for (let i = 0; i <= seg; i++) {
    const a = -arc / 2 + (arc * i) / seg
    const x = Math.sin(a) * radius
    const z = -Math.cos(a) * radius
    const edge = Math.min(1, (arc / 2 - Math.abs(a)) / 0.5) // taper at the sides
    const h = (height * 0.45 + height * 0.55 * (0.5 + n(a * 3))) * edge
    pos.push(x, -40, z, x, h - 1, z)
    if (i < seg) {
      const k = i * 2
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}

const KINDS = {
  snow: { count: 600, color: '#ffffff', size: 0.045, area: [9, 6], speed: [-0.35, 0], sway: 0.15 },
  petals: { count: 160, color: '#ffb6c8', size: 0.06, area: [7, 5], speed: [-0.18, 0], sway: 0.35 },
  fireflies: { count: 120, color: '#ffd27a', size: 0.07, area: [8, 3], speed: [0, 0], sway: 0.25, pulse: true },
  lanterns: { count: 70, color: '#ff9a4a', size: 0.5, area: [30, 18], speed: [0.22, 0], sway: 0.1, far: 8 },
  mist: { count: 40, color: '#dfe8f0', size: 5, area: [26, 2.5], speed: [0, 0.08], sway: 0.0, far: 7, low: true, faint: 0.12 },
}

/** Falling / rising / drifting particles around her. */
function Particles({ alpha, kind }) {
  const k = KINDS[kind]
  const ref = useRef()
  const { geo, seeds } = useMemo(() => {
    const p = new Float32Array(k.count * 3)
    const seeds = new Float32Array(k.count)
    for (let i = 0; i < k.count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = (k.far ?? 0.6) + Math.random() * k.area[0]
      p[i * 3] = Math.sin(a) * r
      p[i * 3 + 1] = k.low ? Math.random() * k.area[1] - 0.5 : Math.random() * k.area[1] * 2 - 1
      p[i * 3 + 2] = -Math.cos(a) * r
      seeds[i] = Math.random() * 100
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return { geo: g, seeds }
  }, [k])

  const mat = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: dotTexture(),
        color: k.color,
        size: k.size,
        transparent: true,
        depthWrite: false,
        opacity: 0,
        blending: kind === 'mist' ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
    [k, kind],
  )

  useFrame((state, dt) => {
    const a = alpha()
    ref.current.visible = a > 0.001
    if (!ref.current.visible) return
    mat.opacity = a * (k.faint ?? 0.9) * (k.pulse ? 0.7 + 0.3 * Math.sin(state.clock.elapsedTime * 2) : 1)
    const arr = geo.attributes.position.array
    const t = state.clock.elapsedTime
    const top = k.area[1] * 2 + (k.low ? 0 : 1)
    for (let i = 0; i < k.count; i++) {
      const j = i * 3
      arr[j] += Math.sin(t * 0.6 + seeds[i]) * k.sway * dt + k.speed[1] * dt
      arr[j + 1] += k.speed[0] * dt
      if (k.pulse) arr[j + 1] += Math.sin(t * 0.8 + seeds[i]) * 0.05 * dt
      // wrap
      if (arr[j + 1] < -1) arr[j + 1] += top
      if (arr[j + 1] > top - 1) arr[j + 1] -= top
    }
    geo.attributes.position.needsUpdate = true
  })

  return <points ref={ref} geometry={geo} material={mat} />
}
