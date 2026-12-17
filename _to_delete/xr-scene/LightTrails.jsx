import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { input } from '../input'
import { RUNTIME, worldAlpha } from '../timeline'
import { LineArt } from './LineArt'

/**
 * Light painting: while she pinches (and isn't holding something), her
 * fingertip leaves a glowing line in the air. Lines hang there for a few
 * seconds, then drift up and fade. She can write, draw a heart, anything.
 */
const MAX_POINTS = 160
const LIFE = 5

export default function LightTrails() {
  const { clock } = useFilm()
  const pool = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const art = new LineArt([[new THREE.Vector3(), new THREE.Vector3(0, 0.001, 0)]], {
          width: 0.007,
          color: i % 2 ? '#ffb3cf' : '#ffd9a0',
          glow: 1.5,
        })
        art.renderOrder = 60
        art.alpha = 0
        art.userData = { points: [], ended: -1, hand: null }
        return art
      }),
    [],
  )
  const active = useRef([null, null]) // per hand: the trail being drawn
  const next = useRef(0)

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const world = Math.max(0.5, worldAlpha(t)) * (1 - Math.max(0, Math.min(1, (t - (RUNTIME - 3)) / 2)))
    input.hands.forEach((h, hi) => {
      const drawing = h.active && h.pinching && !h.grabbing
      let trail = active.current[hi]
      if (drawing && !trail) {
        trail = pool[next.current++ % pool.length]
        trail.userData.points = []
        trail.userData.ended = -1
        trail.position.set(0, 0, 0)
        active.current[hi] = trail
      }
      if (trail && drawing) {
        const pts = trail.userData.points
        const last = pts[pts.length - 1]
        if (!last || last.distanceTo(h.tip) > 0.006) {
          pts.push(h.tip.clone())
          if (pts.length > MAX_POINTS) pts.shift()
        }
        if (pts.length > 1) trail.setStrokes([pts])
        trail.alpha = world
      }
      if (trail && !drawing) {
        trail.userData.ended = t
        active.current[hi] = null
      }
    })
    for (const art of pool) {
      const e = art.userData.ended
      if (e < 0) {
        if (art.visible) art.tick(dt)
        continue
      }
      const age = t - e
      art.alpha = age < LIFE ? world * (1 - Math.max(0, (age - LIFE * 0.6) / (LIFE * 0.4))) : 0
      art.position.y = Math.max(0, age - LIFE * 0.5) * 0.15 // drifts up as it fades
      art.tick(dt)
    }
  })

  return pool.map((a, i) => <primitive key={i} object={a} />)
}
