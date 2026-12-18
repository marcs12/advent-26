import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { worldAlpha } from '../timeline'
import { input } from '../input'
import { clamp01, inOutCubic, span } from '../ease'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'

/**
 * The opening: "look up". A comet crosses the sky slowly, high over her,
 * its tail streaming blue-white into teal and rose. Overhead it splits in
 * two with a soft flash; the smaller piece curves down towards the horizon
 * and disappears behind it in a bloom of light, just before the title.
 * Configure in film.js with `moment: 'comet'` and `comet: { at: 4.5 }`.
 */
const SKY = 70 // how far away it is (m)
const CROSS = 8 // seconds to cross the sky
const SPLIT = 0.55 // where along its path it splits
const TAIL = 140 // points in each tail
const toDir = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))

export default function Comet({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const startAt = scene.start + (scene.comet?.at ?? 4.5)
  const endAt = startAt + CROSS + 2.5
  const cta = useRef()
  const st = useRef({ placed: false, face: 0, cues: {} })

  // two heads (the comet and the piece that breaks off), each with a long tail
  const geo = useMemo(() => glowGeometry(2 * (TAIL + 3) + 2), [])
  const mat = useMemo(() => glowMaterial('#eaf6ff', '#ff9fc8', { soft: true }), [])

  // where the comet is at progress u (0..1) along its path; the piece after the split
  const path = (u, face) => toDir(face - 1.25 + u * 2.4, 0.42 + Math.sin(u * Math.PI) * 0.62).multiplyScalar(SKY)
  const piece = (u, face) => {
    const k = clamp01((u - SPLIT) / (1 - SPLIT))
    const a = face - 1.25 + SPLIT * 2.4 + k * 1.1
    const el = (0.42 + Math.sin(SPLIT * Math.PI) * 0.62) * (1 - k * k) - 0.02 * k
    return toDir(a, el).multiplyScalar(SKY)
  }

  useFrame((s) => {
    const t = clock.time()
    const S = st.current
    const world = worldAlpha(t)
    const time = s.clock.elapsedTime
    mat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    mat.uniforms.uAlpha.value = world
    if (t < scene.start) (S.placed = false), (S.cues = {})
    // it crosses the part of the sky she's facing
    if (!S.placed && t > startAt - 1.6) {
      S.face = Math.atan2(input.dir.x, -input.dir.z)
      cta.current.position.copy(input.head).add(toDir(S.face, 0.05).multiplyScalar(1.6))
      cta.current.rotation.set(0, -S.face, 0)
      S.placed = true
    }
    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    const hue = geo.attributes.aHue.array
    const on = t > startAt && t < endAt
    if (!on) {
      br.fill(0)
      geo.attributes.aBright.needsUpdate = true
      return
    }
    const u = inOutCubic(clamp01((t - startAt) / CROSS)) // eases in and out: slow, then sweeping
    const cue = (n, cond, fn) => cond && !S.cues[n] && ((S.cues[n] = true), fn())
    const head = path(u, S.face).add(input.head)
    cue('start', true, () => sfx.whoosh?.(head))
    cue('split', u > SPLIT, () => (sfx.chime?.(head), sfx.star?.(head)))
    const fade = 1 - span(t, startAt + CROSS - 0.8, 1.6)
    const split = u > SPLIT
    const draw = (j0, headAt, behind, bright, whiteness) => {
      // the head: a bright core and its glowing coma
      const h = headAt(u)
      pos.set([h.x, h.y, h.z], j0 * 3)
      br[j0] = 2.2 * bright
      sz[j0] = 0.9
      hue[j0] = 0
      pos.set([h.x, h.y, h.z], (j0 + 1) * 3)
      br[j0 + 1] = 0.5 * bright
      sz[j0 + 1] = 4.5
      hue[j0 + 1] = 0.2
      pos.set([h.x, h.y, h.z], (j0 + 2) * 3)
      br[j0 + 2] = 0.18 * bright
      sz[j0 + 2] = 11
      hue[j0 + 2] = 0.5
      // the tail: where it has just been, spreading and fading, white → teal → rose
      for (let k = 0; k < TAIL; k++) {
        const back = (k / TAIL) * 0.32
        const uu = Math.max(behind, u - back)
        const p = headAt(uu)
        // the tail fans out a little and shimmers
        const wob = Math.sin(time * 2 + k * 0.35) * k * 0.01
        pos.set([p.x + wob, p.y + k * 0.03, p.z - wob], (j0 + 3 + k) * 3)
        const f = 1 - k / TAIL
        br[j0 + 3 + k] = uu === behind && u - back < behind ? 0 : bright * f * 0.75
        sz[j0 + 3 + k] = 1.2 + (k / TAIL) * 7
        hue[j0 + 3 + k] = Math.min(1, (k / TAIL) * (2.2 - whiteness))
      }
    }
    draw(0, (x) => path(x, S.face).add(input.head), 0, fade, 1)
    if (split) draw(TAIL + 3, (x) => (x < SPLIT ? path(x, S.face) : piece(x, S.face)).add(input.head), SPLIT, fade * (1 - span(u, 0.96, 0.04)), 0.6)
    else for (let j = TAIL + 3; j < 2 * (TAIL + 3); j++) br[j] = 0
    // the flash where it splits, and the bloom where the piece meets the horizon
    const flashAt = (t - startAt) / CROSS
    const fl = 2 * (TAIL + 3)
    const sp = path(SPLIT, S.face).add(input.head)
    pos.set([sp.x, sp.y, sp.z], fl * 3)
    br[fl] = split ? Math.max(0, 1 - (u - SPLIT) * 12) * 2.5 * world : 0
    sz[fl] = 9
    hue[fl] = 0
    const hz = piece(1, S.face).add(input.head)
    hz.y = Math.max(hz.y, 0.5)
    pos.set([hz.x, hz.y, hz.z], (fl + 1) * 3)
    const bloom = span(flashAt, 0.97, 0.06)
    br[fl + 1] = Math.sin(Math.PI * Math.min(1, bloom)) * 1.4 * (t < endAt - 0.5 ? 1 : 0)
    sz[fl + 1] = 26
    hue[fl + 1] = 0.6
    cue('land', bloom > 0.1, () => sfx.burst?.(input.head.clone().add(toDir(S.face + 0.6, 0.05).multiplyScalar(6))))
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
    geo.attributes.aHue.needsUpdate = true
  })

  return (
    <>
      <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-3} />
      <group ref={cta}>
        <AnimatedText font="italic" size={0.06} color="#fff1e0" position={[0, 0, 0]} start={startAt - 1.2} end={startAt + 3.2} inDur={1.4} outDur={1.2} spread={0.5} float={0.006}>
          look up
        </AnimatedText>
      </group>
    </>
  )
}
