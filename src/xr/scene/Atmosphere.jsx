import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, sceneAt, worldAlpha } from '../timeline'
import { flowAt } from '../director'
import { input } from '../input'
import { span } from '../ease'
import { LineArt } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import { sfx, updateListener } from '../sfx'

/**
 * The air itself: shooting stars now and then (more as the light carries
 * her between places), and fine dust of light drifting past close to her,
 * softly out of focus, tinted by each place.
 */
export default function Atmosphere() {
  // her ears follow her head, so sounds come from where things happen
  useFrame(updateListener)
  return (
    <>
      <Meteors />
      <Dust />
    </>
  )
}

const METEORS = 4

function Meteors() {
  const { clock } = useFilm()
  const pool = useMemo(
    () =>
      Array.from({ length: METEORS }, () => {
        const art = new LineArt([[new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]], { width: 0.02, color: '#ffffff', glow: 1.6 })
        art.visible = false
        return { art, at: -99, dur: 0.8 }
      }),
    [],
  )
  const st = useMemo(() => ({ next: 6 }), [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const world = worldAlpha(t)
    const scene = sceneAt(t)
    const quiet = !clock.running || scene.type === 'finale' || world < 0.5
    // spawn: every ~5–10 s, much more often as the light flows between places
    st.next -= dt * (1 + flowAt(t, 0.8) * 6)
    if (!quiet && st.next <= 0) {
      st.next = 5 + Math.random() * 5
      const m = pool.find((p) => t - p.at > p.dur + 0.5)
      if (m) {
        // somewhere she's likely to see: within ~70° of where she's looking
        const look = Math.atan2(input.dir.x, -input.dir.z)
        const az = look + (Math.random() - 0.5) * 2.4
        const el = 0.35 + Math.random() * 0.55
        const R = 45
        const from = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(R)
        // falling diagonally across the sky
        const side = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)).multiplyScalar(Math.random() < 0.5 ? 1 : -1)
        const to = from.clone().addScaledVector(side, 9 + Math.random() * 8).add(new THREE.Vector3(0, -5 - Math.random() * 4, 0))
        const pts = Array.from({ length: 12 }, (_, k) => from.clone().lerp(to, k / 11).add(input.head))
        m.art.setStrokes([pts])
        m.at = t
        m.dur = 0.6 + Math.random() * 0.5
        sfx.star?.(pts[11])
      }
    }
    for (const m of pool) {
      const age = t - m.at
      const on = age >= 0 && age < m.dur + 0.6
      m.art.visible = on
      if (!on) continue
      // a bright head races ahead; the tail fades behind it
      m.art.draw = Math.min(1, age / m.dur)
      m.art.alpha = world * (1 - span(age, m.dur * 0.6, 0.6)) * 0.85
      m.art.tick(dt)
    }
  })

  return pool.map((m, i) => <primitive key={i} object={m.art} />)
}

const WHITE = new THREE.Color('#ffffff')
const DUST = 140
const BOX = 3.2 // the motes live in a box this size around her, wrapping as she moves

function Dust() {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const geo = useMemo(() => glowGeometry(DUST), [])
  const mat = useMemo(() => glowMaterial('#ffffff', '#ffe9d0', { soft: true }), [])
  const motes = useMemo(
    () =>
      Array.from({ length: DUST }, () => ({
        p: new THREE.Vector3((Math.random() - 0.5) * BOX, Math.random() * 2.6, (Math.random() - 0.5) * BOX),
        drift: new THREE.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.3) * 0.03, (Math.random() - 0.5) * 0.05),
        phase: Math.random() * 6.28,
        size: 0.006 + Math.random() * 0.012,
      })),
    [],
  )
  const tint = useMemo(() => new THREE.Color(), [])
  const moods = useMemo(() => TIMELINE.map((s) => new THREE.Color(s.mood?.[2] ?? '#ffe9d0')), [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const world = worldAlpha(t)
    mat.uniforms.uAlpha.value = world * (clock.running ? 1 : 0.6)
    mat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    // the dust takes on a little of each place's colour
    tint.lerp(moods[sceneAt(t).index], 1 - Math.exp(-dt * 0.5))
    mat.uniforms.uB.value.copy(tint).lerp(WHITE, 0.4)
    const time = s.clock.elapsedTime
    const flow = flowAt(t, 0.8)
    const level = clock.music.level
    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    const h = input.head
    motes.forEach((m, i) => {
      // slow drift, a gentle swirl, and a rush when the light flows between places
      m.p.x += (m.drift.x + Math.sin(time * 0.3 + m.phase) * 0.02 - m.p.z * flow * 0.4) * dt
      m.p.z += (m.drift.z + Math.cos(time * 0.27 + m.phase) * 0.02 + m.p.x * flow * 0.4) * dt
      m.p.y += (m.drift.y + Math.sin(time * 0.5 + m.phase) * 0.01) * dt
      // wrap around her
      const wrap = (v, c, half) => ((((v - c + half) % (2 * half)) + 2 * half) % (2 * half)) - half + c
      m.p.x = wrap(m.p.x, h.x, BOX / 2)
      m.p.z = wrap(m.p.z, h.z, BOX / 2)
      if (m.p.y < 0.1) m.p.y = 2.6
      if (m.p.y > 2.7) m.p.y = 0.15
      pos.set([m.p.x, m.p.y, m.p.z], i * 3)
      // the closest ones are big and soft (out of focus); none right in her eyes
      const d = m.p.distanceTo(h)
      const near = Math.max(0, 1 - d / 1.6)
      br[i] = Math.min(1, Math.max(0, (d - 0.25) / 0.3)) * (0.18 + 0.12 * Math.sin(time * 1.7 + m.phase) + level * 0.15) * (1 - near * 0.5)
      sz[i] = m.size * (1 + near * 3)
    })
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
  })

  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={45} />
}
