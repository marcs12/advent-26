import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, worldAlpha } from '../timeline'
import { input } from '../input'
import { director } from '../director'
import { clamp01, outExpo, span } from '../ease'
import { LineArt, curve, ellipse } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'

/**
 * Light gates. A few seconds before some places change, a faint shape
 * appears in front of her (a heart, a music note, infinity…). She traces it
 * with her fingertip: every point she touches lights up and a glowing line
 * follows her. When it's traced, it ignites, a ripple runs across the
 * floor, and it bursts into the sparks that carry her to the next place.
 * If she doesn't finish, it traces itself just in time — the song never waits.
 */
const V = (x, y) => new THREE.Vector3(x, y, 0)

const SHAPES = {
  heart: {
    cue: 'trace the heart',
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
    cue: 'trace the music note',
    strokes: () => [
      ellipse(0, 0, 0.055, 0.038, 40).map((p) => V(p.x * Math.cos(-0.4) - p.y * Math.sin(-0.4) - 0.05, p.x * Math.sin(-0.4) + p.y * Math.cos(-0.4) - 0.09)),
      [V(0.0, -0.08), V(0.0, 0.14)],
      curve([[0.0, 0.14], [0.05, 0.11], [0.085, 0.05], [0.07, -0.01]], 24),
    ],
  },
  infinity: {
    cue: 'trace forever',
    strokes: () => [
      Array.from({ length: 110 }, (_, i) => {
        const t = (i / 109) * Math.PI * 2
        const d = 1 + Math.sin(t) * Math.sin(t)
        return V((0.17 * Math.cos(t)) / d, (0.17 * Math.sin(t) * Math.cos(t)) / d)
      }),
    ],
  },
  star: {
    cue: 'trace the star',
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
  const appearAt = cut - 7
  const autoAt = cut - 2.1
  const group = useRef()
  const [phase, setPhase] = useState('hidden')

  const strokes = useMemo(() => shape.strokes(), [shape])
  const color = useMemo(() => new THREE.Color(scene.mood?.[2] ?? '#ffd9a0').lerp(new THREE.Color('#ffffff'), 0.4), [scene])
  const guide = useMemo(() => new LineArt(strokes, { width: 0.006, color, glow: 0.6 }), [strokes, color])
  const traced = useMemo(() => new LineArt(strokes, { width: 0.011, color: '#ffffff', glow: 1.6 }), [strokes])
  const cps = useMemo(() => checkpoints(strokes), [strokes])
  const dotGeo = useMemo(() => {
    const g = glowGeometry(cps.length)
    cps.forEach((p, i) => g.attributes.position.array.set([p.x, p.y, p.z], i * 3))
    return g
  }, [cps])
  const dotMat = useMemo(() => glowMaterial('#ffffff', '#' + color.getHexString()), [color])
  const BURST = 240
  const burstGeo = useMemo(() => glowGeometry(BURST), [])
  const burstMat = useMemo(() => glowMaterial('#ffffff', '#' + color.getHexString()), [color])
  const st = useRef({ placed: false, lit: new Uint8Array(cps.length), litCount: 0, shownCount: -1, done: -1, auto: -1, burst: [] })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const world = worldAlpha(t)
    const visible = t > appearAt - 0.1 && t < cut + 2.5
    group.current.visible = visible
    if (!visible) {
      if (t < appearAt - 0.1) {
        S.placed = false
        S.done = -1
        S.auto = -1
        S.lit.fill(0)
        S.litCount = 0
        S.shownCount = -1
        S.step = 0
        if (phase !== 'hidden') setPhase('hidden')
      }
      return
    }

    // Appear in front of her, a little below eye level, facing her
    if (!S.placed) {
      const fwd = input.dir.clone().setY(0).normalize()
      group.current.position.copy(input.head).addScaledVector(fwd, 0.6)
      group.current.position.y = input.head.y - 0.2
      group.current.lookAt(input.head.x, group.current.position.y + 0.05, input.head.z)
      group.current.updateMatrixWorld()
      S.placed = true
      setPhase('tracing')
    }

    // Tracing: her fingertip lights the points it touches
    if (S.done < 0) {
      const local = new THREE.Vector3()
      for (const h of input.hands) {
        if (!h.active) continue
        local.copy(h.tip)
        group.current.worldToLocal(local)
        if (Math.abs(local.z) > 0.14) continue // forgiving: depth is hard to judge in a headset
        local.z = 0
        cps.forEach((c, i) => {
          if (!S.lit[i] && c.distanceTo(local) < 0.042) {
            S.lit[i] = 1
            S.litCount++
          }
        })
      }
      if (S.litCount / cps.length > 0.85) S.done = t
      // not finished in time: it traces itself
      if (S.done < 0 && t > autoAt) {
        if (S.auto < 0) S.auto = t
        const k = clamp01((t - S.auto) / 1.0)
        const upto = Math.floor(k * cps.length)
        for (let i = 0; i < upto; i++) if (!S.lit[i]) (S.lit[i] = 1), S.litCount++
        if (k >= 1) S.done = t
      }
      // a rising note for every eighth of the shape she traces
      const step = Math.floor((S.litCount / cps.length) * 8)
      if (step > (S.step ?? 0)) {
        S.step = step
        sfx.ping?.(group.current.position, step)
      }
      if (S.done >= 0) {
        director.ripples.push(t)
        sfx.chime?.(group.current.position)
        setPhase('done')
        // the burst: every traced point becomes a spark
        S.burst = Array.from({ length: BURST }, () => {
          const c = cps[(Math.random() * cps.length) | 0].clone().applyMatrix4(group.current.matrixWorld)
          const out = c.clone().sub(group.current.position).normalize()
          return {
            p: c,
            v: out.multiplyScalar(0.6 + Math.random() * 1.2).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 1 + Math.random() * 1.6, (Math.random() - 0.5) * 0.6)),
          }
        })
      }
    }

    // Draw
    const appear = outExpo(span(t, appearAt, 1.2))
    const fade = S.done >= 0 ? 1 - span(t, S.done + 0.35, 0.5) : 1
    guide.alpha = appear * 0.35 * fade * world
    guide.draw = span(t, appearAt, 1.4)
    traced.material.uniforms.uAlpha.value = world * fade * (S.done >= 0 ? 1 + Math.sin(span(t, S.done, 0.35) * Math.PI) : 1)
    // the glowing line follows exactly the parts she's traced
    if (S.litCount !== S.shownCount) {
      S.shownCount = S.litCount
      const runs = []
      let run = null
      for (let i = 0; i < cps.length; i++) {
        const joined = run && S.lit[i] && cps[i].distanceTo(cps[i - 1]) < 0.035
        if (S.lit[i] && joined) run.push(cps[i])
        else if (S.lit[i]) runs.push((run = [cps[i]]))
        else run = null
      }
      const strokesLit = runs.filter((r) => r.length > 1)
      traced.visible = strokesLit.length > 0
      if (strokesLit.length) traced.setStrokes(strokesLit)
    }
    traced.draw = 1
    traced.material.uniforms.uGlow.value = S.done >= 0 ? 3 : 1.6
    guide.tick(dt)
    traced.tick(dt)
    group.current.scale.setScalar(S.done >= 0 ? 1 + span(t, S.done, 0.35) * 0.15 : 1)

    const br = dotGeo.attributes.aBright.array
    const sz = dotGeo.attributes.aSize.array
    for (let i = 0; i < cps.length; i++) {
      br[i] = (S.lit[i] ? 1.2 : 0.35 * appear * (0.6 + 0.4 * Math.sin(s.clock.elapsedTime * 3 + i * 0.5))) * fade * world
      sz[i] = S.lit[i] ? 0.014 : 0.008
    }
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
    burstGeo.attributes.position.needsUpdate = true
    burstGeo.attributes.aBright.needsUpdate = true
    burstGeo.attributes.aSize.needsUpdate = true
    burstMat.uniforms.uScale.value = 1100
  })

  return (
    <>
      <group ref={group}>
        <primitive object={guide} />
        <primitive object={traced} />
        <points geometry={dotGeo} material={dotMat} frustumCulled={false} renderOrder={62} />
        {phase === 'tracing' && (
          <AnimatedText font="italic" size={0.03} color="#fff1e0" position={[0, -0.175, 0]} start={appearAt + 0.8} end={cut - 0.6} inDur={1.4} spread={0.5} float={0.004}>
            {shape.cue}
          </AnimatedText>
        )}
      </group>
      <points geometry={burstGeo} material={burstMat} frustumCulled={false} renderOrder={63} />
    </>
  )
}
