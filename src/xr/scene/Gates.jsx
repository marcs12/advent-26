import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, worldAlpha } from '../timeline'
import { input, gaze } from '../input'
import { director } from '../director'
import { clamp01, inOutCubic, outExpo, span } from '../ease'
import { LineArt, curve, ellipse } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'

/**
 * Light gates. Before some places change, a little light floats in front of
 * her: "touch here". When she reaches out and touches it, it ripples, and a
 * ribbon of light runs out of her fingertip and draws a shape (a heart, a
 * music note, infinity…). It glows and beats twice, then ignites: a ripple
 * runs across the floor and it bursts into the sparks that carry her to the
 * next place. Looking at it for a while, or running out of time, starts it
 * too — the song never waits.
 */
const V = (x, y) => new THREE.Vector3(x, y, 0)

const SHAPES = {
  heart: {
    cue: 'touch the light to draw a heart',
    strokes: () => [
      Array.from({ length: 90 }, (_, i) => {
        const a = (i / 89) * Math.PI * 2
        const x = 16 * Math.pow(Math.sin(a), 3)
        const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
        return V(x * 0.0085, y * 0.0085 + 0.02)
      }),
    ],
  },
  note: {
    cue: 'touch the light to draw a note',
    strokes: () => [
      ellipse(0, 0, 0.055, 0.038, 40).map((p) => V(p.x * Math.cos(-0.4) - p.y * Math.sin(-0.4) - 0.05, p.x * Math.sin(-0.4) + p.y * Math.cos(-0.4) - 0.09)),
      [V(0.0, -0.08), V(0.0, 0.14)],
      curve([[0.0, 0.14], [0.05, 0.11], [0.085, 0.05], [0.07, -0.01]], 24),
    ],
  },
  infinity: {
    cue: 'touch the light to draw forever',
    strokes: () => [
      Array.from({ length: 110 }, (_, i) => {
        const t = (i / 109) * Math.PI * 2
        const d = 1 + Math.sin(t) * Math.sin(t)
        return V((0.17 * Math.cos(t)) / d, (0.17 * Math.sin(t) * Math.cos(t)) / d)
      }),
    ],
  },
  star: {
    cue: 'touch the light to draw a star',
    strokes: () => [
      Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 10
        const r = i % 2 ? 0.055 : 0.14
        return V(Math.cos(a) * r, Math.sin(a) * r)
      }),
    ],
  },
}

/** Points every ~2 cm along the strokes, in drawing order. */
function checkpoints(strokes, step = 0.02) {
  const out = []
  for (const s of strokes) {
    out.push(s[0].clone())
    let carry = 0
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1]
      const b = s[i]
      const len = a.distanceTo(b)
      let d = step - carry
      while (d <= len) {
        out.push(a.clone().lerp(b, d / len))
        d += step
      }
      carry = len - (d - step)
    }
  }
  return out
}

export default function Gates() {
  return TIMELINE.filter((s) => s.gate).map((s) => <Gate key={s.index} scene={s} />)
}

function Gate({ scene }) {
  const { clock } = useFilm()
  const shape = SHAPES[scene.gate] ?? SHAPES.heart
  const next = TIMELINE[scene.index + 1]
  const cut = next?.start ?? scene.end
  const appearAt = cut - (scene.gateLead ?? 11.5) // the "touch here" light appears…
  const autoAt = cut - 5.4 // …if she hasn't touched it by now, it starts on its own…
  const hardAt = cut - 4.4 // …(a little later if she's looking at it or reaching for it)
  const DRAW = 3.4 // how long the light takes to draw the shape
  const HOLD = 1.1 // the shape glows and beats before it ignites
  const group = useRef()
  const [phase, setPhase] = useState('hidden')

  const strokes = useMemo(() => shape.strokes(), [shape])
  const color = useMemo(() => new THREE.Color(scene.mood?.[2] ?? '#ffd9a0').lerp(new THREE.Color('#ffffff'), 0.4), [scene])
  const traced = useMemo(() => new LineArt(strokes, { width: 0.011, color: '#ffffff', glow: 1.6 }), [strokes])
  const ripple = useMemo(() => new LineArt([Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * Math.PI * 2), Math.sin((i / 48) * Math.PI * 2), 0))], { width: 0.006, color, glow: 1.2 }), [color])
  const cps = useMemo(() => checkpoints(strokes), [strokes])
  const ORBIT = 8
  // the light: core, halo, little sparks circling it; then the pen tip and its halo
  const dotGeo = useMemo(() => glowGeometry(2 + ORBIT + 2), [])
  const dotMat = useMemo(() => glowMaterial('#ffffff', '#' + color.getHexString()), [color])
  const BURST = 240
  const burstGeo = useMemo(() => glowGeometry(BURST), [])
  const burstMat = useMemo(() => glowMaterial('#ffffff', '#' + color.getHexString()), [color])
  const st = useRef({ placed: false, touched: null, looked: 0, done: -1, burst: [], step: 0 })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const world = worldAlpha(t)
    const visible = t > appearAt - 0.1 && t < cut + 2.5
    group.current.visible = visible
    if (!visible) {
      if (t < appearAt - 0.1) {
        Object.assign(S, { placed: false, touched: null, looked: 0, done: -1, step: 0, away: 0, calledAt: 0 })
        S.unguide?.()
        S.unguide = null
        if (phase !== 'hidden') setPhase('hidden')
      }
      return
    }
    const time = s.clock.elapsedTime

    // Appear in front of her, at the height of a hand reaching out, facing her
    const inFront = (out) => {
      const fwd = input.dir.clone().setY(0).normalize()
      out.copy(input.head).addScaledVector(fwd, 0.5)
      out.y = input.head.y - 0.12
      return out
    }
    if (!S.placed) {
      inFront(group.current.position)
      group.current.lookAt(input.head.x, group.current.position.y + 0.05, input.head.z)
      group.current.updateMatrixWorld()
      S.placed = true
      S.away = 0
      S.calledAt = time
      setPhase('waiting')
      const o = cps[0].clone().applyMatrix4(group.current.matrixWorld)
      sfx.chime?.(o)
      sfx.sparkle?.(o, 5)
    }
    const orb = cps[0]
    let orbWorld = orb.clone().applyMatrix4(group.current.matrixWorld)
    if (S.touched == null) {
      // Until she notices it, it doesn't hide: if she's looking elsewhere, it
      // drifts round to wherever she's looking, and it calls softly now and then
      S.away = gaze(orbWorld, 30) < 0.15 ? S.away + dt : 0
      if (S.away > 1.1) {
        const target = inFront(new THREE.Vector3())
        group.current.position.lerp(target, 1 - Math.exp(-dt * 3))
        group.current.lookAt(input.head.x, group.current.position.y + 0.05, input.head.z)
        group.current.updateMatrixWorld()
        orbWorld = orb.clone().applyMatrix4(group.current.matrixWorld)
      }
      if (time - S.calledAt > 2.2) (S.calledAt = time), sfx.ping?.(orbWorld, 4)
      // the fairy lights lead her eyes to it
      if (!S.unguide && t < autoAt) {
        S.guide = { pos: orbWorld.clone(), start: t, end: autoAt }
        director.guides.push(S.guide)
        S.unguide = () => director.guides.splice(director.guides.indexOf(S.guide), 1)
      }
      S.guide?.pos.copy(orbWorld)
    } else if (S.unguide) (S.unguide(), (S.unguide = null))

    // Touch: her fingertip (or hand) reaches the light. Looking at it for a
    // while, or running out of time, starts it too.
    if (S.touched == null && t > appearAt + 0.8) {
      for (const h of input.hands) if (h.active && (h.tip.distanceTo(orbWorld) < 0.14 || h.palm.distanceTo(orbWorld) < 0.12)) S.touched = t
      const looking = gaze(orbWorld, 12) > 0.5
      S.looked = looking ? S.looked + dt : 0
      // reaching for it, or looking right at it: give her a moment longer before it starts on its own
      const reaching = input.hands.some((h) => h.active && h.tip.distanceTo(orbWorld) < 0.35)
      if (S.looked > 3 || t > hardAt || (t > autoAt && !looking && !reaching)) S.touched = t
      if (S.touched != null) {
        sfx.chime?.(orbWorld)
        setPhase('drawing')
      }
    }
    // Drawing: a ribbon of light runs out of the touch and draws the shape
    const since = S.touched == null ? -1 : t - S.touched
    const drawn = since < 0 ? 0 : inOutCubic(clamp01((since - 0.35) / DRAW))
    const step = Math.floor(drawn * 8)
    if (step > S.step) (S.step = step), sfx.ping?.(group.current.position, step)
    // …then it glows and beats twice, and ignites
    if (S.done < 0 && since > 0.35 + DRAW + HOLD) {
      S.done = t
      director.ripples.push(t)
      sfx.chime?.(group.current.position)
      setPhase('done')
      S.burst = Array.from({ length: BURST }, () => {
        const c = cps[(Math.random() * cps.length) | 0].clone().applyMatrix4(group.current.matrixWorld)
        const out = c.clone().sub(group.current.position).normalize()
        return {
          p: c,
          v: out.multiplyScalar(0.6 + Math.random() * 1.2).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 1 + Math.random() * 1.6, (Math.random() - 0.5) * 0.6)),
        }
      })
    }

    const appear = outExpo(span(t, appearAt, 1.4))
    const fade = S.done >= 0 ? 1 - span(t, S.done + 0.35, 0.5) : 1
    const beatPulse = since > 0.35 + DRAW ? Math.pow(Math.max(0, Math.sin(((since - 0.35 - DRAW) / HOLD) * Math.PI * 2)), 2) : 0
    traced.visible = drawn > 0.002
    traced.draw = S.done >= 0 ? 1 : drawn
    traced.material.uniforms.uAlpha.value = world * fade * (S.done >= 0 ? 1 + Math.sin(span(t, S.done, 0.35) * Math.PI) : 1)
    traced.material.uniforms.uGlow.value = S.done >= 0 ? 3 : 1.6 + beatPulse * 1.2
    traced.tick(dt)
    group.current.scale.setScalar(S.done >= 0 ? 1 + span(t, S.done, 0.35) * 0.15 : 1 + beatPulse * 0.06)

    // the ripple when she touches it
    const rk = since < 0 ? 0 : clamp01(since / 1.1)
    ripple.visible = rk > 0 && rk < 1
    ripple.position.copy(orb)
    ripple.scale.setScalar(0.02 + outExpo(rk) * 0.2)
    ripple.alpha = (1 - rk) * world
    ripple.draw = 1
    ripple.tick(dt)

    // the light itself: a soft orb with sparks circling it, waiting…
    const pos = dotGeo.attributes.position.array
    const br = dotGeo.attributes.aBright.array
    const sz = dotGeo.attributes.aSize.array
    const waiting = S.touched == null
    const pop = since < 0 ? 0 : clamp01(since / 0.35)
    const pulse = 0.7 + 0.3 * Math.sin(time * 3.2)
    const orbOn = appear * world * (1 - pop)
    pos.set([orb.x, orb.y, orb.z], 0)
    pos.set([orb.x, orb.y, orb.z], 3)
    br[0] = 2.2 * pulse * orbOn + Math.sin(pop * Math.PI) * 2
    sz[0] = 0.028 * (0.9 + 0.2 * pulse) * (1 + pop)
    br[1] = 0.75 * pulse * orbOn
    sz[1] = 0.17 * (0.8 + 0.4 * pulse)
    for (let k = 0; k < ORBIT; k++) {
      const a = time * 1.6 + (k / ORBIT) * Math.PI * 2
      const r = 0.05 + 0.006 * Math.sin(time * 4 + k) + pop * 0.12
      pos.set([orb.x + Math.cos(a) * r, orb.y + Math.sin(a) * r * 0.85, orb.z + Math.sin(a) * 0.01], (2 + k) * 3)
      br[2 + k] = (waiting ? 0.9 : 1 - pop) * appear * world
      sz[2 + k] = 0.009
    }
    // …and the pen tip that draws the shape
    const n = cps.length
    const at = drawn * (n - 1)
    const i0 = Math.min(n - 1, Math.floor(at))
    const tip = cps[i0].clone().lerp(cps[Math.min(n - 1, i0 + 1)], at - i0)
    const tipOn = since > 0.2 && drawn < 0.999 ? fade * world : 0
    pos.set([tip.x, tip.y, tip.z], (2 + ORBIT) * 3)
    pos.set([tip.x, tip.y, tip.z], (3 + ORBIT) * 3)
    br[2 + ORBIT] = 2.4 * tipOn
    sz[2 + ORBIT] = 0.026
    br[3 + ORBIT] = 0.55 * tipOn
    sz[3 + ORBIT] = 0.08
    dotGeo.attributes.position.needsUpdate = true
    dotGeo.attributes.aBright.needsUpdate = true
    dotGeo.attributes.aSize.needsUpdate = true
    dotMat.uniforms.uScale.value = 1100

    // Burst sparks fly out and up, slowing (ease-out), then fade
    const bp = burstGeo.attributes.position.array
    const bb = burstGeo.attributes.aBright.array
    const bs = burstGeo.attributes.aSize.array
    const age = S.done >= 0 ? t - S.done : -1
    S.burst.forEach((b, i) => {
      if (age < 0.25) {
        bb[i] = 0
        return
      }
      b.v.multiplyScalar(Math.exp(-dt * 1.4))
      b.p.addScaledVector(b.v, dt)
      bp.set([b.p.x, b.p.y, b.p.z], i * 3)
      bb[i] = Math.max(0, 1.2 - (age - 0.25) / 1.8) * world
      bs[i] = 0.03
    })
    if (age < 0.25) S.burst.forEach((_, i) => (bb[i] = 0))
    burstGeo.attributes.position.needsUpdate = true
    burstGeo.attributes.aBright.needsUpdate = true
    burstGeo.attributes.aSize.needsUpdate = true
    burstMat.uniforms.uScale.value = 1100
  })

  return (
    <>
      <group ref={group}>
        <primitive object={traced} />
        <primitive object={ripple} />
        <points geometry={dotGeo} material={dotMat} frustumCulled={false} renderOrder={62} />
        {phase === 'waiting' && (
          <AnimatedText font="italic" size={0.026} color="#fff1e0" position={[cps[0].x, cps[0].y + 0.09, 0]} start={appearAt + 1} end={() => (st.current.touched ?? Infinity) + 0.6} inDur={1.4} outDur={0.6} spread={0.5} float={0.004}>
            touch here
          </AnimatedText>
        )}
      </group>
      <points geometry={burstGeo} material={burstMat} frustumCulled={false} renderOrder={63} />
    </>
  )
}
