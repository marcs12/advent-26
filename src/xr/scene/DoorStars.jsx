import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, RUNTIME, clamp01, smooth, worldAlpha, sceneAt } from '../timeline'
import { dotTexture } from './dot'
import { useHandTarget } from './useHandTarget'

/**
 * The 25 stars, one for every door.
 *  opening  → they light up one by one
 *  places   → they stay overhead, twinkling
 *  december → they glide into the shape of a rose and connect
 *  finale   → the rose's first star comes down into her hand
 */

const N = 25
const R = 18 // how far away the stars are (metres)
const EYE = new THREE.Vector3(0, 1.4, 0)

// Rose drawn with 25 points: spiral bloom (12), outer petals (6), stem (4), leaf (3)
function rosePoints() {
  const pts = []
  for (let i = 0; i < 12; i++) {
    const a = i * 0.95 + 0.4
    const r = 0.04 + i * 0.026
    pts.push([Math.cos(a) * r, 0.58 + Math.sin(a) * r * 0.85])
  }
  pts.push([-0.44, 0.62], [-0.4, 0.34], [-0.16, 0.14], [0.16, 0.14], [0.4, 0.34], [0.44, 0.62])
  pts.push([0, 0.12], [0.03, -0.2], [-0.02, -0.55], [0, -0.92])
  pts.push([0.3, -0.3], [0.46, -0.26], [0.22, -0.46])
  return pts
}

// Which stars connect, in the order the lines draw themselves
const ROSE_LINES = [
  ...Array.from({ length: 11 }, (_, i) => [i, i + 1]), // spiral
  [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], // petals
  [11, 12], [17, 11], // petals meet the bloom
  [15, 18], [14, 18], // petals to stem
  [18, 19], [19, 20], [20, 21], // stem
  [19, 22], [22, 23], [23, 24], [24, 20], // leaf
]

// Deterministic "random" so the sky looks the same every time
function seeded(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

export default function DoorStars() {
  const { clock } = useFilm()
  const opening = TIMELINE.find((s) => s.type === 'opening')
  const december = TIMELINE.find((s) => s.type === 'december')
  const finale = TIMELINE.find((s) => s.type === 'finale')

  const { scatter, rose } = useMemo(() => {
    const rnd = seeded(2512)
    const scatter = Array.from({ length: N }, () => {
      const az = (rnd() - 0.5) * 2.6 // ±75°
      const el = 0.2 + rnd() * 0.85
      return new THREE.Vector3(
        Math.sin(az) * Math.cos(el) * R,
        EYE.y + Math.sin(el) * R,
        -Math.cos(az) * Math.cos(el) * R,
      )
    })
    // Rose sits on a plane facing her, ~17° up
    const el = 0.3
    const center = new THREE.Vector3(0, EYE.y + Math.sin(el) * R, -Math.cos(el) * R)
    const up = new THREE.Vector3(0, Math.cos(el), Math.sin(el))
    const right = new THREE.Vector3(1, 0, 0)
    const size = 4.6
    const rose = rosePoints().map(([u, v]) =>
      center.clone().addScaledVector(right, u * size).addScaledVector(up, (v - 0.1) * size),
    )
    return { scatter, rose }
  }, [])

  const tex = dotTexture()
  const sprites = useRef([])
  const halo = useRef()
  const lines = useRef()
  const lightPos = useRef(new THREE.Vector3())
  const { target } = useHandTarget(() => lightPos.current)

  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROSE_LINES.length * 6), 3))
    return g
  }, [])

  const pos = useMemo(() => scatter.map((v) => v.clone()), [scatter])

  useFrame((state) => {
    const t = clock.time()
    const world = worldAlpha(t)
    const tw = state.clock.elapsedTime

    for (let i = 0; i < N; i++) {
      // Appear one by one in the opening (with a little flare)
      const appearAt = opening.start + 1.5 + i * 0.42
      const born = clamp01((t - appearAt) / 0.6)
      const flare = born > 0 && born < 1 ? 1 + Math.sin(born * Math.PI) * 1.6 : 1

      // Glide into the rose during December (once the gazebo has cleared)
      const roseAt = december ? december.start + (december.roseAt ?? 1) : 0
      const k = december ? smooth(clamp01((t - roseAt - i * 0.08) / 6)) : 0
      pos[i].lerpVectors(scatter[i], rose[i], k)

      const s = sprites.current[i]
      if (!s) continue
      // Dimmer over the photo skies of the places, bright in the dark parts
      const sc = sceneAt(t)
      // Almost gone over the daylight photo skies; bright again in the night scenes
      const dim = sc.type === 'place' ? 0.5 : 1
      let alpha = born * world * dim * (0.75 + 0.25 * Math.sin(tw * 1.7 + i * 2.1))
      let scale = 0.8 * flare

      // Star 0 becomes the light that comes down to her hand
      if (i === 0 && finale && t > finale.start) {
        const f = smooth(clamp01((t - finale.start - 1) / 9))
        const from = rose[0]
        // Curve down and toward her
        const mid = from.clone().lerp(target.current, 0.5)
        mid.y += 1.5
        const a = from.clone().lerp(mid, f)
        const b = mid.clone().lerp(target.current, f)
        pos[0].copy(a.lerp(b, f))
        lightPos.current.copy(pos[0])
        // Gets smaller as it gets close, so it stays the same apparent size, then a tiny glow
        scale = THREE.MathUtils.lerp(0.9, 0.07, f) * (1 + Math.sin(tw * 3) * 0.06)
        // The light outlives the virtual world: it's still in her hand in her room
        alpha = born * (1 - smooth(clamp01((t - (RUNTIME - 4)) / 3.5)))
        if (f >= 1) pos[0].y += Math.sin(tw * 1.6) * 0.008
      }

      s.position.copy(pos[i])
      s.scale.setScalar(scale)
      s.material.opacity = alpha
    }

    // Halo around the light in her hand
    if (halo.current) {
      halo.current.position.copy(pos[0])
      const inHand = finale ? smooth(clamp01((t - finale.start - 6) / 4)) : 0
      halo.current.scale.setScalar(sprites.current[0]?.scale.x * 3.2 || 0)
      halo.current.material.opacity = inHand * (sprites.current[0]?.material.opacity ?? 0) * 0.5
    }

    // Rose lines draw themselves after the stars arrive
    if (december && lines.current) {
      const arr = lineGeo.attributes.position.array
      // Once the light has left, its lines stay where it was in the rose
      const left = finale && t > finale.start
      const at = (i) => (i === 0 && left ? rose[0] : pos[i])
      ROSE_LINES.forEach(([a, b], j) => {
        const A = at(a)
        const B = at(b)
        arr.set([A.x, A.y, A.z, B.x, B.y, B.z], j * 6)
      })
      lineGeo.attributes.position.needsUpdate = true
      const drawn = clamp01((t - december.start - (december.roseAt ?? 1) - 4) / (december.roseAt ? 7 : 14))
      lineGeo.setDrawRange(0, Math.floor(drawn * ROSE_LINES.length) * 2)
      lines.current.material.opacity = 0.75 * world * (t > december.start ? 1 : 0)
    }
  })

  return (
    <>
      {Array.from({ length: N }, (_, i) => (
        <sprite key={i} ref={(el) => (sprites.current[i] = el)}>
          <spriteMaterial
            map={tex}
            color={i === 0 ? '#ffe2c8' : '#fff4ea'}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            opacity={0}
          />
        </sprite>
      ))}
      <sprite ref={halo}>
        <spriteMaterial map={tex} color="#ff9fb0" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0} />
      </sprite>
      <lineSegments ref={lines} geometry={lineGeo}>
        <lineBasicMaterial color="#ffc4cf" transparent depthWrite={false} opacity={0} />
      </lineSegments>
    </>
  )
}
