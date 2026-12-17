import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE } from '../timeline'
import { director, addGuide } from '../director'
import { input, around } from '../input'
import { inOutCubic, clamp01 } from '../ease'
import { glowGeometry, glowMaterial } from './glow'

/**
 * How one place becomes the next. The old drawing un-draws itself and its
 * light streams off the lines as hundreds of sparks. They swirl around her
 * on long curves (slow start, fast middle, soft landing) and land exactly
 * where the next place's lines then draw themselves on. Out of the opening,
 * the stars themselves come down and become the Forks.
 */
const N = 700
const LEAD = 1.45 // seconds before the change that the light starts to leave

function samplePoints(arts, n) {
  const all = []
  for (const art of arts ?? []) {
    const p = art.geometry.attributes.position?.array
    if (!p) continue
    for (let i = 0; i < p.length; i += 6) all.push(new THREE.Vector3(p[i], p[i + 1], p[i + 2]).applyMatrix4(art.matrixWorld))
  }
  if (!all.length) return null
  return Array.from({ length: n }, () => all[(Math.random() * all.length) | 0].clone())
}

function starPoints(n) {
  return Array.from({ length: n }, () => around(Math.random() * 360 - 180, 12 + Math.random() * 10, 4 + Math.random() * 12))
}

export default function Flow() {
  const { clock } = useFilm()
  const geo = useMemo(() => glowGeometry(N), [])
  const mat = useMemo(() => glowMaterial('#ffffff', '#ffffff'), [])
  const cuts = useMemo(() => TIMELINE.filter((s) => s.cut), [])
  const state = useMemo(() => ({ active: null, from: [], to: [], ctrl: [], delay: [], dur: [] }), [])

  // The puppy and the guiding lights head to where the new place appears
  useEffect(() => {
    const offs = cuts.map((s) => addGuide(around(0, 3, 1.3), s.start - 0.6, s.start + 1.6))
    return () => offs.forEach((f) => f())
  }, [cuts])

  const colA = useMemo(() => new THREE.Color(), [])
  const colB = useMemo(() => new THREE.Color(), [])

  function prepare(scene) {
    const prev = TIMELINE[scene.index - 1]
    const from = samplePoints(director.drawings[prev?.index], N) ?? starPoints(N)
    const to = samplePoints(director.drawings[scene.index], N) ?? starPoints(N)
    const head = input.head.clone()
    state.from = from
    state.to = to
    state.ctrl = from.map((a, i) => {
      // swing around her: rotate the midpoint sideways and lift it
      const mid = a.clone().lerp(to[i], 0.5).sub(head)
      mid.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i % 2 ? 1 : -1) * (0.6 + Math.random() * 0.8))
      mid.setLength(Math.max(1.6, mid.length() * 0.6))
      return mid.add(head).add(new THREE.Vector3(0, 1 + Math.random() * 2.5, 0))
    })
    state.delay = from.map(() => Math.random() * 0.55)
    state.dur = from.map(() => 1.7 + Math.random() * 0.5)
    colA.set(prev?.mood?.[2] ?? '#c8c0ff')
    colB.set(scene.mood?.[2] ?? '#ffffff')
    state.active = scene
  }

  useFrame(() => {
    const t = clock.time()
    const scene = cuts.find((s) => t > s.start - LEAD - 0.2 && t < s.start + 2.4)
    if (!scene) {
      mat.uniforms.uAlpha.value = 0
      state.active = null
      return
    }
    if (state.active !== scene) prepare(scene)
    mat.uniforms.uAlpha.value = 1
    mat.uniforms.uA.value.copy(colA).lerp(colB, clamp01((t - scene.start + LEAD) / (LEAD + 1)))
    mat.uniforms.uB.value.copy(mat.uniforms.uA.value).lerp(new THREE.Color('#ffffff'), 0.5)
    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    const p = new THREE.Vector3()
    for (let i = 0; i < N; i++) {
      const k = clamp01((t - (scene.start - LEAD + state.delay[i])) / state.dur[i])
      const e = inOutCubic(k)
      // quadratic bezier from → ctrl → to
      const a = state.from[i]
      const c = state.ctrl[i]
      const b = state.to[i]
      const u = 1 - e
      p.set(
        u * u * a.x + 2 * u * e * c.x + e * e * b.x,
        u * u * a.y + 2 * u * e * c.y + e * e * b.y,
        u * u * a.z + 2 * u * e * c.z + e * e * b.z,
      )
      pos[i * 3] = p.x
      pos[i * 3 + 1] = p.y
      pos[i * 3 + 2] = p.z
      // brightest in flight, a flash as each lands
      br[i] = k <= 0 ? 0 : k >= 1 ? Math.max(0, 1 - (t - (scene.start - LEAD + state.delay[i] + state.dur[i])) * 2.5) : 0.5 + 0.6 * Math.sin(k * Math.PI)
      sz[i] = 0.045 + 0.045 * Math.sin(k * Math.PI)
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
  })

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={55} />
}
