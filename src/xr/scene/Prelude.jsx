import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { prelude, veil, DARK, AUTO_AT } from '../prelude'
import { input } from '../input'
import { clamp01, outExpo, inOutCubic, span } from '../ease'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'

/**
 * The prelude. A dandelion made of light floats in front of her in the dark.
 * Touching it makes a few seeds let go; a swipe of her hand through it sends
 * them all flying the way her hand went. The core bursts, the sparks fly out
 * to become the stars, the dark lifts and the song swells in.
 * (On the Mac: drag the mouse across it, or press Space.)
 */
const SEEDS = 240
const SPARKS = 520
const R = 0.075 // the ball's radius
const ON_TOP = 2000 // drawn over everything (the veil hides the world)

const now = () => prelude.t
const keys = { swipe: false }

export default function Prelude() {
  // Mac preview: Space swipes it too
  useEffect(() => {
    const down = (e) => e.code === 'Space' && (keys.swipe = true)
    addEventListener('keydown', down)
    return () => removeEventListener('keydown', down)
  }, [])

  const veilMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#010006', transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide }),
    [],
  )
  const veilRef = useRef()

  // The seeds: a fibonacci sphere, each with a stalk (filament) to the core
  const seeds = useMemo(
    () =>
      Array.from({ length: SEEDS }, (_, i) => {
        const y = 1 - (i / (SEEDS - 1)) * 2
        const r = Math.sqrt(1 - y * y)
        const a = i * 2.39996
        return {
          dir: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
          jitter: Math.random(),
          free: false,
          p: new THREE.Vector3(),
          v: new THREE.Vector3(),
          age: 0,
        }
      }),
    [],
  )
  const seedGeo = useMemo(() => glowGeometry(SEEDS), [])
  const seedMat = useMemo(() => glowMaterial('#fff4e2', '#ffd0e8'), [])
  const coreGeo = useMemo(() => glowGeometry(3), [])
  const coreMat = useMemo(() => glowMaterial('#ffffff', '#ffd9b8', { soft: true }), [])
  const sparkGeo = useMemo(() => glowGeometry(SPARKS), [])
  const sparkMat = useMemo(() => glowMaterial('#ffffff', '#c9b8ff'), [])
  const sparks = useMemo(
    () =>
      Array.from({ length: SPARKS }, () => {
        // out to the sky, mostly above the horizon, a few low
        const u = Math.random() * Math.PI * 2
        const el = Math.asin(Math.random() * 1.08 - 0.08)
        const dir = new THREE.Vector3(Math.cos(u) * Math.cos(el), Math.sin(el), Math.sin(u) * Math.cos(el))
        return {
          dir,
          near: 0.6 + Math.random() * 1.2,
          to: dir.clone().multiplyScalar(30 + Math.random() * 25),
          bend: new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 4, (Math.random() - 0.5) * 4),
          delay: Math.random() * 0.15,
          dur: 2.6 + Math.random() * 2.2,
        }
      }),
    [],
  )
  const stalkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEEDS * 6), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SEEDS * 6), 3))
    return g
  }, [])
  const stalkMat = useMemo(
    () => new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }),
    [],
  )

  const st = useRef({ ball: new THREE.Vector3(), placed: false, flicker: 0, swipe: new THREE.Vector3() })
  const groupRef = useRef()
  const textRef = useRef()
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const toward = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1) // real time: the dark and the hints keep their pace
    const P = prelude
    const S = st.current
    const v = veil()
    veilRef.current.visible = v > 0.001
    veilRef.current.position.copy(input.head)
    veilMat.opacity = v
    groupRef.current.visible = P.phase !== 'off'
    if (P.phase === 'off') {
      S.placed = false
      if (S.hum) (S.hum = false), sfx.pad.stop(1)
      return
    }
    P.t += dt
    const t = P.t
    const time = state.clock.elapsedTime
    if (P.phase === 'dark' && t > DARK) P.phase = 'ball'
    // an airy hum in the dark, from the moment the light starts to gather
    if (P.phase === 'ball' && !S.hum) (S.hum = true), sfx.pad.start()

    // Where the light floats: a little below her eyes, an arm's length less
    P.ball = S.ball
    if (!S.placed && t > DARK - 0.3) {
      S.swipe.set(0, 0, 0)
      const f = input.dir.clone().setY(0).normalize()
      S.ball.copy(input.head).addScaledVector(f, 0.5)
      S.ball.y = input.head.y - 0.1
      S.placed = true
    }
    // if she turns well away, it drifts back in front of her
    if (S.placed && P.phase === 'ball') {
      tmp.subVectors(S.ball, input.head).setY(0).normalize()
      const f = input.dir.clone().setY(0).normalize()
      if (tmp.dot(f) < 0.35) {
        f.multiplyScalar(0.5).add(input.head)
        f.y = input.head.y - 0.1
        S.ball.lerp(f, 1 - Math.exp(-dt * 0.8))
      }
    }
    const appear = outExpo(span(t, DARK, 3.2))
    const bob = Math.sin(time * 0.9) * 0.008
    const ball = tmp.copy(S.ball)
    ball.y += bob
    toward.subVectors(ball, input.head).normalize() // the way her breath goes

    // Her hand: a touch sheds a few seeds, a swipe through it sends them all
    let breath = 0
    let swiped = keys.swipe
    keys.swipe = false
    for (const h of input.hands) {
      if (!h.active) continue
      const d = h.tip.distanceTo(ball)
      const speed = h.vel.length()
      if (d < R * 3) {
        breath = Math.max(breath, 0.6)
        if (time - (S.tinkle ?? 0) > 0.35) (S.tinkle = time), sfx.sparkle?.(ball, 3)
        if (speed > 0.45) {
          swiped = true
          S.swipe.copy(h.vel).normalize()
        }
      }
    }
    if (P.phase === 'ball' && t > AUTO_AT) breath = Math.max(breath, 0.35 + 0.1 * Math.sin(time * 2)) // a breeze
    if (P.phase !== 'ball' || appear < 0.9) (breath = 0), (swiped = false)
    if (S.swipe.lengthSq() > 0) toward.lerp(S.swipe, 0.75).normalize()

    if (P.phase === 'ball') {
      P.progress = swiped ? 1 : Math.min(1, P.progress + breath * dt * 0.3)
      if (P.progress >= 1) {
        P.phase = 'away'
        P.awayAt = t
        P.onDone?.()
        sfx.pad.stop(3)
        sfx.burst?.(ball)
      }
    }
    S.flicker += (breath - S.flicker) * (1 - Math.exp(-dt * 10))

    // Seeds
    const sp = seedGeo.attributes.position.array
    const sb = seedGeo.attributes.aBright.array
    const ss = seedGeo.attributes.aSize.array
    const lp = stalkGeo.attributes.position.array
    const lc = stalkGeo.attributes.color.array
    const gone = P.phase === 'away'
    seeds.forEach((s, i) => {
      // The side facing her goes first, then the rest
      const facing = -s.dir.dot(toward) * 0.5 + 0.5
      const thr = 0.06 + (1 - facing) * 0.55 + s.jitter * 0.38
      if (!s.free && (P.progress > thr || gone)) {
        s.free = true
        s.age = 0
        s.p.copy(ball).addScaledVector(s.dir, R)
        const push = gone ? 1.1 + Math.random() * 0.9 : 0.45 + breath * 0.7
        s.v.copy(toward).multiplyScalar(push).addScaledVector(s.dir, 0.3).add(new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.08 + Math.random() * 0.12, (Math.random() - 0.5) * 0.2))
      }
      let x, y, z, b, size
      if (!s.free) {
        // forming: spiralling in from the dark
        const k = outExpo(clamp01((t - DARK - s.jitter * 1.2) / 2.6))
        const spin = (1 - k) * 4 + s.jitter
        const r = R * (1 + (1 - k) * 7) * (1 + S.flicker * 0.08 * Math.sin(time * 30 + i))
        const c = Math.cos(spin)
        const sn = Math.sin(spin)
        x = ball.x + (s.dir.x * c - s.dir.z * sn) * r
        y = ball.y + s.dir.y * r
        z = ball.z + (s.dir.x * sn + s.dir.z * c) * r
        b = k * (0.75 + 0.25 * Math.sin(time * 2 + i))
        size = 0.006
      } else {
        // drifting away: slowing, rising, fluttering, fading
        s.age += dt
        s.v.multiplyScalar(Math.exp(-dt * 0.5))
        s.v.y += dt * 0.06
        s.p.addScaledVector(s.v, dt)
        s.p.x += Math.sin(time * 2.3 + i) * 0.03 * dt
        s.p.z += Math.cos(time * 1.9 + i * 1.3) * 0.03 * dt
        ;({ x, y, z } = s.p)
        b = Math.max(0, 1 - s.age / 7) * (0.8 + 0.2 * Math.sin(time * 6 + i))
        size = 0.007
      }
      sp[i * 3] = x
      sp[i * 3 + 1] = y
      sp[i * 3 + 2] = z
      sb[i] = b
      ss[i] = size
      // the stalk from the core to an attached seed
      const a = s.free ? 0 : 0.22 * b
      lp.set([ball.x, ball.y, ball.z, x, y, z], i * 6)
      lc.set([a * 1, a * 0.85, a * 0.75, a * 0.5, a * 0.42, a * 0.4], i * 6)
    })
    seedGeo.attributes.position.needsUpdate = true
    seedGeo.attributes.aBright.needsUpdate = true
    seedGeo.attributes.aSize.needsUpdate = true
    stalkGeo.attributes.position.needsUpdate = true
    stalkGeo.attributes.color.needsUpdate = true

    // The core: breathes softly, flickers when she blows, dims as seeds leave, then pops
    const pop = gone ? span(t, P.awayAt, 0.5) : 0
    const left = 1 - P.progress * 0.55
    const cp = coreGeo.attributes.position.array
    const cb = coreGeo.attributes.aBright.array
    const cs = coreGeo.attributes.aSize.array
    for (let i = 0; i < 3; i++) cp.set([ball.x, ball.y, ball.z], i * 3)
    const pulse = 0.9 + 0.1 * Math.sin(time * 1.8) - S.flicker * 0.25 * (0.5 + 0.5 * Math.sin(time * 37))
    const popGlow = Math.sin(pop * Math.PI) * 1.5
    cb.set([appear * left * pulse * (1 - pop) + popGlow, appear * 0.45 * left * pulse * (1 - pop) + popGlow * 0.6, appear * 0.35 * (1 - pop) + popGlow * 0.3])
    cs.set([0.026 + pop * 0.08, 0.085 + pop * 0.3, 0.26 + pop * 0.6])
    coreGeo.attributes.position.needsUpdate = true
    coreGeo.attributes.aBright.needsUpdate = true
    coreGeo.attributes.aSize.needsUpdate = true

    // The burst: sparks fly out on curves to become the stars
    const kp = sparkGeo.attributes.position.array
    const kb = sparkGeo.attributes.aBright.array
    const ks = sparkGeo.attributes.aSize.array
    sparks.forEach((s, i) => {
      if (!gone) {
        kb[i] = 0
        return
      }
      // first a bloom right around the light, then a long glide out to the sky
      const age = t - P.awayAt - s.delay
      const k1 = outExpo(clamp01(age / 1.1))
      const k2 = inOutCubic(clamp01((age - 0.7) / s.dur))
      const nx = ball.x + s.dir.x * s.near * k1
      const ny = ball.y + s.dir.y * s.near * k1
      const nz = ball.z + s.dir.z * s.near * k1
      const arc = Math.sin(k2 * Math.PI)
      kp[i * 3] = nx + (input.head.x + s.to.x - nx) * k2 + s.bend.x * arc
      kp[i * 3 + 1] = ny + (input.head.y + s.to.y - ny) * k2 + s.bend.y * arc
      kp[i * 3 + 2] = nz + (input.head.z + s.to.z - nz) * k2 + s.bend.z * arc
      kb[i] = (age > 0 ? 1.3 : 0) * (1 - inOutCubic(span(age, 0.7 + s.dur * 0.75, 2.5))) * (0.7 + 0.3 * Math.sin(time * 5 + i))
      ks[i] = 0.014 + k2 * 0.13
    })
    sparkGeo.attributes.position.needsUpdate = true
    sparkGeo.attributes.aBright.needsUpdate = true
    sparkGeo.attributes.aSize.needsUpdate = true

    textRef.current.position.copy(S.ball)
    textRef.current.lookAt(input.head.x, S.ball.y, input.head.z)

    // All done: the prelude steps aside
    if (gone && t > P.awayAt + 8) P.phase = 'off'
  })

  const hintAt = DARK + 4.5
  return (
    <>
      <mesh ref={veilRef} material={veilMat} renderOrder={ON_TOP} frustumCulled={false}>
        <sphereGeometry args={[4, 24, 16]} />
      </mesh>
      <group ref={groupRef}>
        <lineSegments geometry={stalkGeo} material={stalkMat} frustumCulled={false} renderOrder={ON_TOP + 1} />
        <points geometry={coreGeo} material={coreMat} frustumCulled={false} renderOrder={ON_TOP + 2} />
        <points geometry={seedGeo} material={seedMat} frustumCulled={false} renderOrder={ON_TOP + 3} />
        <points geometry={sparkGeo} material={sparkMat} frustumCulled={false} renderOrder={ON_TOP + 3} />
        <group ref={textRef}>
          <Hints hintAt={hintAt} />
        </group>
      </group>
    </>
  )
}

/** "swipe the light away", then (if she hasn't) a gentler second nudge. */
function Hints({ hintAt }) {
  const P = prelude
  const away = () => (P.phase === 'away' ? P.awayAt : Infinity)
  // the hints leave as soon as she's blown it away
  const end1 = () => Math.min(hintAt + 11, away() + 1.2)
  return (
    <>
      <TimedText start={hintAt} end={end1} size={0.024} y={-0.14}>
        swipe the light away
      </TimedText>
      <TimedText start={hintAt + 13} end={() => Math.min(AUTO_AT + 4, away() + 1.2)} size={0.02} y={-0.14}>
        reach out and sweep your hand through it
      </TimedText>
    </>
  )
}

/** AnimatedText on the prelude's clock, drawn above the veil; `end` can move earlier. */
function TimedText({ start, end, size, y, children }) {
  return (
    <AnimatedText font="italic" size={size} color="#fff1e0" position={[0, y, 0]} start={start} end={end} inDur={1.6} outDur={1} spread={0.5} float={0.003} time={now} renderOrder={ON_TOP + 4}>
      {children}
    </AnimatedText>
  )
}
