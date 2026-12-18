import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { envelope, worldAlpha, TIMELINE } from '../timeline'
import { input, heldOutHand } from '../input'
import { clamp01, outCubic, outExpo, span } from '../ease'
import { LineArt } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'

/**
 * Valentine's at the Forks: the cake you made together.
 * She holds out her hand and a little heart-shaped cake builds itself on her
 * palm out of light: the layers, the frosting dripping down the sides, then
 * sprinkles falling onto it. "remember our cake?" Bring it up for a bite
 * and it bursts into a puff of hearts. (No hand? It appears just in front
 * of her; if she doesn't take a bite, it floats up and bursts on its own.)
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const S_HEART = 0.0029 // heart size (≈ 9 cm across)
const HIGH = 0.036 // the cake's height

function heartXZ(a, s = S_HEART) {
  // tip towards her (+z), lobes away from her
  const x = 16 * Math.pow(Math.sin(a), 3) * s
  const y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s
  return [x, -y - 3 * s]
}

function cakeStrokes() {
  const ring = (y, n = 40, s = S_HEART) => Array.from({ length: n + 1 }, (_, i) => V(...insert(heartXZ((i / n) * Math.PI * 2, s), y)))
  const insert = ([x, z], y) => [x, y, z]
  const S = []
  S.push(ring(0)) // the bottom
  S.push(ring(HIGH)) // the top edge
  // the sides
  for (const a of [0.55, 1.3, 2.1, Math.PI, 4.18, 4.98, 5.73]) {
    const [x, z] = heartXZ(a)
    S.push([V(x, 0, z), V(x, HIGH, z)])
  }
  // frosting dripping down the sides
  S.push(
    Array.from({ length: 81 }, (_, i) => {
      const a = (i / 80) * Math.PI * 2
      const [x, z] = heartXZ(a, S_HEART * 1.02)
      const drip = Math.pow(Math.max(0, Math.sin(a * 9 + 0.6)), 4) * 0.016
      return V(x, HIGH - 0.006 - drip, z)
    }),
  )
  // a little heart piped on top
  S.push(ring(HIGH + 0.002, 24, S_HEART * 0.38).map((p) => p.add(V(0, 0, -0.008))))
  return S
}

export default function Cake({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const at = scene.start + (scene.hintAt ?? 7.6)
  const fallbackAt = at + 3.5
  const floatAt = scene.start + Math.min(16.5, scene.length - 5.6) // floats away before the next place
  const next = TIMELINE[scene.index + 1]
  const group = useRef()

  const cake = useMemo(() => new LineArt(cakeStrokes(), { width: 0.0024, color: '#ffd9e8', glow: 1.5, minWidth: 0.003 }), [])
  const SPRINKLES = 46
  const SWIRL = 90
  const HEARTS = 90
  const glowGeo = useMemo(() => glowGeometry(SPRINKLES + SWIRL + HEARTS + 1), [])
  const glowMat = useMemo(() => glowMaterial('#ff8fbf', '#fff0a8'), [])
  const pts = useMemo(
    () => ({
      sprinkles: Array.from({ length: SPRINKLES }, () => {
        const [x, z] = heartXZ(Math.random() * Math.PI * 2)
        const k = Math.sqrt(Math.random()) * 0.78
        return { rest: V(x * k, HIGH + 0.003, z * k - 0.004 * k), drop: 0.12 + Math.random() * 0.2, delay: Math.random() * 2.4 }
      }),
      swirl: Array.from({ length: SWIRL }, () => ({ a: Math.random() * 6.28, r: 0.15 + Math.random() * 0.3, y: Math.random() * 0.25, delay: Math.random() * 1.2 })),
      hearts: Array.from({ length: HEARTS }, () => ({ p: V(0, 0, 0), v: V(0, 0, 0) })),
    }),
    [],
  )
  const st = useRef({ name: 'waiting', at: 0, hand: null, pos: V(0, 0, 0), burstAt: -1 })
  const readyAt = (d) => (st.current.readyAt ?? Infinity) + d
  const endAt = () => (st.current.goneAt ?? Infinity) + 0.6
  const go = (name, t) => {
    if (name === 'ready') st.current.readyAt = t
    if (name === 'floating' || name === 'eaten') st.current.goneAt = st.current.goneAt ?? t
    if (name === 'waiting') st.current.readyAt = st.current.goneAt = undefined
    st.current.name = name
    st.current.at = t
  }

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const lt = t - scene.start
    const a = envelope(lt, scene.length, 1, next?.cut ? 1.3 : 3) * worldAlpha(t)
    group.current.visible = a > 0
    if (a <= 0) {
      if (lt < 0 && S.name !== 'waiting') go('waiting', 0)
      return
    }
    const time = s.clock.elapsedTime
    glowMat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1

    // ── what's happening ──
    if (S.name === 'waiting' && t >= at) {
      const h = heldOutHand(0.25)
      if (h || t > fallbackAt) {
        S.hand = h
        if (!h) {
          // no hand: it appears just in front of her
          const f = input.dir.clone().setY(0).normalize()
          S.pos.copy(input.head).addScaledVector(f, 0.42)
          S.pos.y = input.head.y - 0.3
        } else S.pos.copy(h.palm).add(V(0, 0.03, 0))
        sfx.sparkle?.(S.pos, 6)
        go('forming', t)
      }
    }
    if (S.name === 'forming' && t - S.at > 3.4) {
      sfx.chime?.(S.pos)
      go('ready', t)
    }
    if (S.name === 'ready' || S.name === 'forming') {
      // it sits on her palm (and follows it), or floats where it is
      const h = S.hand
      if (h?.active) S.pos.lerp(V(h.palm.x, h.palm.y + 0.03, h.palm.z), 1 - Math.exp(-dt * 12))
      // a bite: she brings it up to her mouth
      const mouth = V(input.head.x, input.head.y - 0.09, input.head.z).addScaledVector(input.dir, 0.05)
      if (S.name === 'ready' && S.pos.distanceTo(mouth) < 0.17) {
        burst(t)
        go('eaten', t)
        sfx.pop?.(S.pos)
        sfx.tada?.(S.pos)
      }
      // not eaten in time: it floats up off her hand and bursts by itself
      if (S.name === 'ready' && t > floatAt) go('floating', t)
    }
    if (S.name === 'floating') {
      S.pos.y += dt * 0.2 * outCubic(clamp01((t - S.at) / 0.8))
      if (t - S.at > 1.8) {
        burst(t)
        go('eaten', t)
        sfx.pop?.(S.pos)
        sfx.sparkle?.(S.pos, 6)
      }
    }
    function burst(t0) {
      S.burstAt = t0
      pts.hearts.forEach((p) => {
        p.p.set((Math.random() - 0.5) * 0.08, HIGH * Math.random(), (Math.random() - 0.5) * 0.08)
        const ang = Math.random() * Math.PI * 2
        p.v.set(Math.cos(ang) * (0.15 + Math.random() * 0.35), 0.25 + Math.random() * 0.6, Math.sin(ang) * (0.15 + Math.random() * 0.35))
      })
    }

    group.current.position.copy(S.pos)
    group.current.rotation.set(0, Math.atan2(input.head.x - S.pos.x, input.head.z - S.pos.z), 0)

    // ── the cake drawing itself ──
    const shown = S.name === 'forming' || S.name === 'ready' || S.name === 'floating'
    cake.visible = shown || (S.name === 'eaten' && t - S.at < 0.3)
    cake.draw = S.name === 'forming' ? outCubic(clamp01((t - S.at - 0.6) / 2.6)) : 1
    cake.alpha = a * (S.name === 'eaten' ? 1 - (t - S.at) / 0.3 : 1)
    cake.material.uniforms.uGlow.value = 1.5 + clock.music.beat * 0.4
    cake.tick(dt)

    // ── sparkles: the swirl that builds it, sprinkles falling on it, then hearts ──
    const gp = glowGeo.attributes.position.array
    const gb = glowGeo.attributes.aBright.array
    const gs = glowGeo.attributes.aSize.array
    const gh = glowGeo.attributes.aHue.array
    let j = 0
    const since = t - S.at
    pts.sprinkles.forEach((p) => {
      const k = S.name === 'ready' ? clamp01((since - p.delay) / 0.5) : S.name === 'floating' ? 1 : 0
      const y = p.rest.y + (1 - k * k) * p.drop
      gp.set([p.rest.x, y, p.rest.z], j * 3)
      gb[j] = S.name === 'ready' || S.name === 'floating' ? (since > p.delay ? 0.9 : 0) : 0
      gs[j] = 0.006
      j++
    })
    pts.swirl.forEach((p) => {
      const k = S.name === 'forming' ? clamp01((since - p.delay) / 2.2) : 2
      const e = outExpo(Math.min(1, k))
      const r = p.r * (1 - e)
      const ang = p.a + since * 5
      gp.set([Math.cos(ang) * r, p.y * (1 - e) + HIGH * 0.5 * e, Math.sin(ang) * r], j * 3)
      gb[j] = k <= 1 && k > 0 ? 1 - k * 0.6 : 0
      gs[j] = 0.008
      j++
    })
    const bt = S.burstAt < 0 ? -1 : t - S.burstAt
    pts.hearts.forEach((p, i) => {
      if (bt >= 0 && bt < 2.5) {
        p.v.multiplyScalar(Math.exp(-dt * 1.6))
        p.v.y += dt * 0.05
        p.p.addScaledVector(p.v, dt)
        gp.set([p.p.x, p.p.y, p.p.z], j * 3)
        gb[j] = Math.max(0, 1.3 - bt / 1.8)
        gs[j] = 0.012
        gh[j] = (i % 5) / 8 // mostly pink
      } else gb[j] = 0
      j++
    })
    // the strawberry on top
    gp.set([0, HIGH + 0.012, -0.006], j * 3)
    gb[j] = shown && (S.name !== 'forming' || since > 2) ? 1.6 : 0
    gs[j] = 0.016
    gh[j] = 0
    glowGeo.attributes.position.needsUpdate = true
    glowGeo.attributes.aBright.needsUpdate = true
    glowGeo.attributes.aSize.needsUpdate = true
    glowGeo.attributes.aHue.needsUpdate = true
    glowMat.uniforms.uAlpha.value = a
  })

  return (
    <group ref={group}>
      <primitive object={cake} />
      <points geometry={glowGeo} material={glowMat} frustumCulled={false} renderOrder={64} />
      {/* mounted from the start (so the words are ready), shown once the cake is */}
      <AnimatedText font="italic" size={0.016} color="#fff1e0" position={[0, 0.11, 0]} start={() => readyAt(0.3)} end={() => endAt()} inDur={1.2} outDur={0.6} spread={0.4} float={0.002}>
        remember our cake?
      </AnimatedText>
      <AnimatedText font="italic" size={0.012} color="#ffd9e8" position={[0, 0.088, 0]} start={() => readyAt(2.6)} end={() => endAt()} inDur={1} outDur={0.6} spread={0.4} float={0.002}>
        take a bite
      </AnimatedText>
    </group>
  )
}
