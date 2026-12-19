import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, worldAlpha } from '../timeline'
import { input } from '../input'
import { clamp01, inCubic, outBack, outCubic, outExpo, span } from '../ease'
import { LineArt, ellipse } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { sfx } from '../sfx'
import { director } from '../director'
import { ClipSurface } from './Clip'
import { envelope } from '../timeline'

/**
 * Le Petit Chef, for the night you saw it in Winnipeg. A glowing plate
 * appears just in front of her; a tiny chef drawn in light pops up on it,
 * waves, cooks (the pan sizzles, the food flips), serves her a glowing
 * heart, bows, and dives back into the plate. Bon appétit.
 * Configure in film.js with `chef: { at: 5.5 }` (seconds into the scene).
 */
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
const H = 0.12 // the chef's height (12 cm, little)

// Keyframes, in seconds from the start of the show
const K = {
  plate: 0, // the plate draws itself
  pop: 1.3, // the chef pops up
  walk: 2.3,
  wave: 3.3,
  pan: 4.3, // out comes the pan, the fire lights
  flip1: 5.2,
  flip2: 6.6,
  serve: 8.0, // the food slides onto the plate and becomes a heart
  tada: 9.0,
  bow: 9.3,
  dive: 10.6, // back into the plate
  gone: 11.2,
  burst: 13.8, // the heart bursts into sparkles
  end: 15.2,
}

/** The chef's pose at a moment of the show: joints in plate space (metres). */
function pose(s, time) {
  const walking = s > K.walk && s < K.wave + 0.2
  const x0 = walking ? -0.07 + outCubic(span(s, K.walk, 1.2)) * 0.05 : s < K.walk ? -0.07 : s > K.serve - 0.4 ? -0.02 + outCubic(span(s, K.serve - 0.4, 0.6)) * 0.02 : -0.02
  const step = walking || (s > K.serve - 0.4 && s < K.serve + 0.3) ? Math.sin(time * 14) : 0
  const bow = s > K.bow ? Math.sin(Math.PI * clamp01((s - K.bow) / 1.1)) * 0.75 : 0
  // a little bounce when idle, a hop when popping up
  const hop = s < K.pop + 0.5 ? Math.sin(Math.PI * clamp01((s - K.pop) / 0.5)) * 0.03 : Math.abs(Math.sin(time * 3)) * 0.002
  const hip = V(x0, 0.05 + hop)
  const rot = (v, a) => V(v.x * Math.cos(a) + v.y * Math.sin(a), -v.x * Math.sin(a) + v.y * Math.cos(a))
  const neck = hip.clone().add(rot(V(0, 0.038), bow))
  const head = neck.clone().add(rot(V(0, 0.014), bow))
  // arms: angles from straight down (radians, positive = up and outward)
  let aL = 0.35
  let aR = 0.35
  let eR = 0.4
  if (s > K.wave && s < K.pan) {
    aR = 2.6
    eR = 0.6 + Math.sin(time * 12) * 0.5 // waving
  }
  if (s > K.pan && s < K.serve + 0.6) {
    aR = 1.3
    eR = 0.2
    // a flick of the wrist on each flip
    for (const f of [K.flip1, K.flip2]) aR += Math.sin(Math.PI * clamp01((s - f) / 0.25)) * 0.5
    if (s > K.serve - 0.2) aR = 1.3 + outCubic(span(s, K.serve - 0.2, 0.5)) * 0.3
  }
  if (s > K.bow) aL = aR = 0.25
  if (s > K.tada - 0.2 && s < K.bow) (aL = 2.3), (aR = 2.3) // voilà!
  const shoulderL = neck.clone().add(rot(V(-0.009, -0.004), bow))
  const shoulderR = neck.clone().add(rot(V(0.009, -0.004), bow))
  const limb = (from, a, bend, side, len = 0.021) => {
    const e = from.clone().add(rot(V(Math.sin(a) * len * side, -Math.cos(a) * len), bow))
    const h = e.clone().add(rot(V(Math.sin(a + bend) * len * side, -Math.cos(a + bend) * len), bow))
    return [from, e, h]
  }
  const armL = limb(shoulderL, aL, 0.3, -1)
  const armR = limb(shoulderR, aR, eR, 1)
  const leg = (side, ph) => {
    const foot = V(x0 + side * 0.008 + ph * 0.012, 0.001 + Math.max(0, ph) * 0.006)
    const knee = hip.clone().lerp(foot, 0.5).add(V(0.004, 0))
    return [hip.clone().add(V(side * 0.004, 0)), knee, foot]
  }
  return { hip, neck, head, bow, armL, armR, legL: leg(-1, step), legR: leg(1, -step) }
}

/** The chef as strokes (same point counts every frame, so it animates cheaply). */
function chefStrokes(p) {
  const { head, neck, hip, bow } = p
  const S = []
  const tilt = (v) => V(v.x * Math.cos(bow) + v.y * Math.sin(bow), -v.x * Math.sin(bow) + v.y * Math.cos(bow))
  // head
  S.push(Array.from({ length: 15 }, (_, i) => head.clone().add(V(Math.cos((i / 14) * Math.PI * 2) * 0.011, Math.sin((i / 14) * Math.PI * 2) * 0.011))))
  // the tall toque: band, then a puffy top
  const band = head.clone().add(tilt(V(0, 0.012)))
  S.push([band.clone().add(tilt(V(-0.009, 0))), band.clone().add(tilt(V(-0.009, 0.01))), band.clone().add(tilt(V(0.009, 0.01))), band.clone().add(tilt(V(0.009, 0))), band.clone().add(tilt(V(-0.009, 0)))])
  S.push(
    Array.from({ length: 16 }, (_, i) => {
      const a = Math.PI * 1.15 - (i / 15) * Math.PI * 1.3
      const r = 0.012 * (1 + 0.18 * Math.sin(i * 1.9))
      return band.clone().add(tilt(V(Math.cos(a) * r, 0.018 + Math.sin(a) * r)))
    }),
  )
  // the big mustache
  S.push(Array.from({ length: 7 }, (_, i) => head.clone().add(tilt(V(-0.009 + (i / 6) * 0.018, -0.004 - Math.sin((i / 6) * Math.PI) * 0.003 + (i === 0 || i === 6 ? 0.002 : 0))))))
  // the chef's coat: a little trapezoid from the shoulders to the hips
  const c = (x, y) => neck.clone().add(tilt(V(x, y)))
  S.push([c(-0.009, -0.003), c(0.009, -0.003), hip.clone().add(tilt(V(0.012, -0.004))), hip.clone().add(tilt(V(-0.012, -0.004))), c(-0.009, -0.003)])
  // buttons
  S.push([c(0, -0.01), c(0, -0.011)], [c(0, -0.02), c(0, -0.021)])
  S.push(p.armL, p.armR, p.legL, p.legR)
  return S
}

function panStrokes(hand, tilt) {
  const d = V(Math.cos(tilt), Math.sin(tilt))
  const n = V(-d.y, d.x)
  const end = hand.clone().addScaledVector(d, 0.022)
  const bowl = Array.from({ length: 9 }, (_, i) => {
    const u = i / 8
    return end.clone().addScaledVector(d, u * 0.045).addScaledVector(n, -Math.sin(u * Math.PI) * 0.008 + (i === 0 || i === 8 ? 0.004 : 0))
  })
  return { strokes: [[hand.clone(), end.clone()], bowl], center: end.clone().addScaledVector(d, 0.0225) }
}

const heartStrokes = (size) => [
  Array.from({ length: 24 }, (_, i) => {
    const a = (i / 23) * Math.PI * 2
    return V(16 * Math.pow(Math.sin(a), 3) * size, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * size)
  }),
]

export default function Chefs() {
  return TIMELINE.filter((s) => s.chef).map((s) => <Chef key={s.index} scene={s} />)
}

function Chef({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const at = scene.start + (scene.chef.at ?? 5.5)
  const group = useRef()
  const [show, setShow] = useState(false)

  const plate = useMemo(() => {
    const rim = ellipse(0, 0, 0.15, 0.15, 48).map((p) => V(p.x, 0, p.y))
    const inner = ellipse(0, 0, 0.115, 0.115, 40).map((p) => V(p.x, 0, p.y))
    return new LineArt([rim, inner], { width: 0.004, color: '#fff4e0', glow: 1.2, minWidth: 0.004 })
  }, [])
  const chef = useMemo(() => new LineArt(chefStrokes(pose(K.pop, 0)), { width: 0.0024, color: '#ffffff', glow: 1.8, minWidth: 0.0034 }), [])
  const pan = useMemo(() => new LineArt(panStrokes(V(0, 0.05), 0).strokes, { width: 0.0024, color: '#ffe0b0', glow: 1.5, minWidth: 0.0034 }), [])
  const food = useMemo(() => new LineArt(heartStrokes(0.0007), { width: 0.0024, color: '#ff9ab4', glow: 1.6, minWidth: 0.003 }), [])
  const glowGeo = useMemo(() => glowGeometry(40), [])
  const glowMat = useMemo(() => glowMaterial('#ffb347', '#ff5f6d'), [])
  const sparks = useMemo(() => Array.from({ length: 34 }, () => ({ p: V(0, 0), v: V(0, 0), age: 9 })), [])
  const st = useRef({ placed: false, cues: {} })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const sec = t - at
    const visible = sec > -0.2 && sec < K.end && worldAlpha(t) > 0
    group.current.visible = visible
    if (visible !== show) setShow(visible)
    if (!visible) {
      if (sec < 0) (S.placed = false), (S.cues = {})
      return
    }
    const time = s.clock.elapsedTime
    // Set the plate just in front of her, a little below her chin
    if (!S.placed) {
      const f = input.dir.clone().setY(0).normalize()
      group.current.position.copy(input.head).addScaledVector(f, 0.46)
      group.current.position.y = input.head.y - 0.33
      group.current.lookAt(input.head.x, group.current.position.y, input.head.z)
      S.placed = true
      // the table (below) sets itself around the plate
      director.chefPlate = { pos: group.current.position.clone(), yaw: Math.atan2(-f.x, -f.z), at }
    }
    // each sound once, as the show reaches it
    const cue = (name, fn) => {
      if (sec >= K[name] && !S.cues[name]) (S.cues[name] = true), fn?.()
    }
    const here = group.current.position
    cue('pop', () => sfx.pop?.(here))
    cue('pan', () => sfx.sizzle?.(here, K.serve - K.pan))
    cue('flip1', () => sfx.pop?.(here))
    cue('flip2', () => sfx.pop?.(here))
    cue('tada', () => sfx.tada?.(here))
    cue('dive', () => sfx.pop?.(here))
    cue('burst', () => sfx.sparkle?.(here, 6))

    // The plate
    plate.draw = outExpo(span(sec, K.plate, 1.2))
    plate.alpha = 1 - span(sec, K.burst + 0.4, 1)
    plate.tick(dt)

    // The chef
    const p = pose(sec, time)
    const diving = span(sec, K.dive, K.gone - K.dive)
    chef.setStrokes(chefStrokes(p))
    chef.scale.setScalar(1 - inCubic(diving) * 0.9)
    chef.position.set(p.hip.x * inCubic(diving) * -0.9, -inCubic(diving) * 0.02, 0.02)
    chef.draw = outCubic(span(sec, K.pop - 0.1, 0.6))
    chef.alpha = sec > K.pop - 0.1 && sec < K.gone ? 1 : 0
    chef.tick(dt)

    // The pan, with the food in it, flipping
    const hand = p.armR[2]
    const holding = sec > K.pan && sec < K.serve + 0.5
    const tilt = 0.15 + (sec > K.serve - 0.2 ? -outCubic(span(sec, K.serve - 0.2, 0.4)) * 0.6 : 0)
    const P = panStrokes(hand, tilt)
    pan.setStrokes(P.strokes)
    pan.position.copy(chef.position)
    pan.alpha = holding ? outCubic(span(sec, K.pan, 0.3)) * (1 - span(sec, K.serve + 0.2, 0.3)) : 0
    pan.tick(dt)

    // The food: flips up out of the pan twice, slides onto the plate, becomes a heart
    let fx = P.center.x
    let fy = P.center.y + 0.006
    let size = 1
    for (const f of [K.flip1, K.flip2]) {
      const k = clamp01((sec - f) / 0.7)
      fy += Math.sin(Math.PI * k) * 0.06
    }
    const spin = [K.flip1, K.flip2].reduce((a, f) => a + clamp01((sec - f) / 0.7) * Math.PI * 2, 0)
    const serve = outCubic(span(sec, K.serve, 0.7))
    fx = THREE.MathUtils.lerp(fx, 0.025, serve)
    fy = THREE.MathUtils.lerp(fy, 0.03, serve)
    size = 1 + outBack(span(sec, K.serve + 0.5, 0.8)) * 1.6
    food.position.set(fx, fy, 0.035)
    food.rotation.set(0, 0, 0)
    food.rotation.x = sec < K.serve ? spin : 0
    food.scale.setScalar(size * (1 + 0.06 * Math.sin(time * 4) * serve))
    food.alpha = (sec > K.pan + 0.3 ? 1 : 0) * (1 - span(sec, K.burst, 0.25))
    food.draw = 1
    food.material.uniforms.uGlow.value = 1.6 + serve * 1.2
    food.tick(dt)

    // Flames under the pan while cooking, then the heart's burst of sparkles
    const gp = glowGeo.attributes.position.array
    const gb = glowGeo.attributes.aBright.array
    const gs = glowGeo.attributes.aSize.array
    const cooking = sec > K.pan + 0.2 && sec < K.serve - 0.1
    for (let i = 0; i < 6; i++) {
      gp.set([P.center.x + chef.position.x + (i - 2.5) * 0.006, P.center.y - 0.012 + Math.abs(Math.sin(time * 17 + i * 2)) * 0.006, 0.02], i * 3)
      gb[i] = cooking ? 0.6 + 0.4 * Math.sin(time * 23 + i) : 0
      gs[i] = 0.007
    }
    if (sec > K.burst && !S.burst) {
      S.burst = true
      sparks.forEach((sp) => {
        sp.p.set(0.025, 0.03, 0.035)
        const a = Math.random() * Math.PI * 2
        sp.v.set(Math.cos(a) * (0.1 + Math.random() * 0.15), 0.15 + Math.random() * 0.3, Math.sin(a) * 0.1)
        sp.age = 0
      })
    }
    if (sec < K.burst) S.burst = false
    sparks.forEach((sp, i) => {
      sp.age += dt
      sp.v.y -= 0.25 * dt
      sp.p.addScaledVector(sp.v, dt)
      gp.set([sp.p.x, sp.p.y, sp.p.z], (6 + i) * 3)
      gb[6 + i] = Math.max(0, 1 - sp.age / 1.2)
      gs[6 + i] = 0.006
    })
    glowGeo.attributes.position.needsUpdate = true
    glowGeo.attributes.aBright.needsUpdate = true
    glowGeo.attributes.aSize.needsUpdate = true
    glowMat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
  })

  return (
    <group ref={group}>
      <primitive object={plate} />
      {/* the little stage: the chef, his pan and the food, a touch bigger than life-size-tiny */}
      <group scale={1.55}>
        <primitive object={chef} />
        <primitive object={pan} />
        <primitive object={food} />
        <points geometry={glowGeo} material={glowMat} frustumCulled={false} renderOrder={64} />
      </group>
      {show && (
        <>
          <AnimatedText font="italic" size={0.016} color="#fff1e0" position={[0, 0.27, 0]} start={at + 0.6} end={at + K.wave + 0.6} inDur={1.2} spread={0.4} float={0.002}>
            Le Petit Chef
          </AnimatedText>
          <AnimatedText font="italic" size={0.018} color="#fff1e0" position={[0, 0.22, 0]} start={at + K.tada + 0.3} end={at + K.burst + 0.6} inDur={1.2} spread={0.4} float={0.002}>
            bon appétit, Jo
          </AnimatedText>
        </>
      )}
    </group>
  )
}


/**
 * Winnipeg's long table: a wedding table appears around her plate (a
 * glowing tablecloth, place settings, little candles). When the chef has
 * gone back into the plate, your Le Petit Chef clip is projected onto the
 * tablecloth, the way the real show was projected onto your table.
 * `moment: [..., 'table']` with `chef` and `memory` in film.js.
 */
export function Table({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const at = scene.start + (scene.chef?.at ?? 5.5)
  const next = TIMELINE[scene.index + 1]
  const group = useRef()
  const W = 3.2
  const D = 0.85
  const cloth = useMemo(() => {
    const r = 0.06
    const pts = []
    const corner = (cx, cz, a0) => {
      for (let i = 0; i <= 6; i++) {
        const a = a0 + (i / 6) * (Math.PI / 2)
        pts.push(V(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r))
      }
    }
    corner(W / 2 - r, D / 2 - r, 0)
    corner(-W / 2 + r, D / 2 - r, Math.PI / 2)
    corner(-W / 2 + r, -D / 2 + r, Math.PI)
    corner(W / 2 - r, -D / 2 + r, Math.PI * 1.5)
    pts.push(pts[0].clone())
    const S = [pts]
    // the cloth's hem falling over the front edge
    for (let x = -W / 2 + 0.1; x < W / 2; x += 0.22) S.push([V(x, 0, D / 2), V(x + 0.03, -0.22, D / 2 + 0.02)])
    S.push(Array.from({ length: 40 }, (_, i) => V(-W / 2 + (i / 39) * W, -0.22 + Math.sin(i * 1.3) * 0.015, D / 2 + 0.02)))
    // the other place settings along the table
    for (const x of [-1.25, -0.62, 0.62, 1.25]) {
      S.push(ellipse(0, 0, 0.13, 0.13, 32).map((p) => V(x + p.x, 0.002, 0.28 + p.y)))
      S.push([V(x - 0.2, 0.002, 0.2), V(x - 0.2, 0.002, 0.38)], [V(x + 0.2, 0.002, 0.2), V(x + 0.2, 0.002, 0.38)])
      S.push([V(x + 0.12, 0.002, 0.08), V(x + 0.12, 0.13, 0.08)], ellipse(0, 0, 0.035, 0.035, 14).map((p) => V(x + 0.12 + p.x, 0.13, 0.08 + p.y)))
    }
    return new LineArt(S, { width: 0.007, color: '#fff0dc', glow: 1.3, minWidth: 0.0042 })
  }, [])
  const fill = useMemo(
    () =>
      new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    [],
  )
  const candles = useMemo(() => [-1.55, -0.95, -0.32, 0.32, 0.95, 1.55].map((x) => V(x, 0.07, -0.15)), [])
  const cGeo = useMemo(() => glowGeometry(candles.length * 2), [candles])
  const cMat = useMemo(() => glowMaterial('#ffb347', '#ffe0a0'), [])
  const memAt = scene.memory ? scene.start + scene.memory.at : Infinity
  const memUntil = scene.memory ? scene.start + scene.memory.until : Infinity

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const lt = t - scene.start
    const a = envelope(lt, scene.length, scene.cut ? 0.9 : 2.5, next?.cut ? 1.3 : 2.5) * worldAlpha(t)
    const plate = director.chefPlate?.at === at ? director.chefPlate : null
    const show = a > 0 && plate && t > at - 0.5
    group.current.visible = !!show
    if (!show) return
    group.current.position.copy(plate.pos)
    group.current.position.y -= 0.004
    group.current.rotation.set(0, plate.yaw, 0)
    const time = s.clock.elapsedTime
    cloth.draw = outCubic(span(t, at - 0.3, 2))
    cloth.alpha = a
    cloth.tick(dt)
    fill.opacity = a * 0.09 * outCubic(span(t, at, 2)) * (1 - 0.6 * span(t, memAt - 0.5, 1))
    cMat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    cMat.uniforms.uAlpha.value = a
    const p = cGeo.attributes.position.array
    const b = cGeo.attributes.aBright.array
    const z = cGeo.attributes.aSize.array
    candles.forEach((c, i) => {
      const on = span(t, at + 0.6 + i * 0.15, 0.4)
      p.set([c.x, c.y, c.z], i * 6)
      p.set([c.x, c.y + 0.01, c.z], i * 6 + 3)
      b[i * 2] = on * (1.1 + 0.15 * Math.sin(time * 13 + i))
      b[i * 2 + 1] = on * 0.35
      z[i * 2] = 0.022
      z[i * 2 + 1] = 0.16
    })
    cGeo.attributes.position.needsUpdate = true
    cGeo.attributes.aBright.needsUpdate = true
    cGeo.attributes.aSize.needsUpdate = true
  })

  // the projection lies on the cloth in front of her plate, just tilted towards her
  const place = (mesh) => {
    const plate = director.chefPlate?.at === at ? director.chefPlate : null
    if (!plate) return (mesh.visible = false)
    const f = V(-Math.sin(plate.yaw), 0, -Math.cos(plate.yaw))
    mesh.position.copy(plate.pos).addScaledVector(f, 0.16)
    mesh.position.y += 0.06
    mesh.rotation.set(-Math.PI / 2 + 0.3, plate.yaw, 0, 'YXZ')
  }

  return (
    <>
      <group ref={group} visible={false}>
        <group position={[0, 0, -0.28]}>
          <primitive object={cloth} />
          <mesh material={fill} rotation={[-Math.PI / 2, 0, 0]} renderOrder={30}>
            <planeGeometry args={[W, D]} />
          </mesh>
          <points geometry={cGeo} material={cMat} frustumCulled={false} renderOrder={35} />
        </group>
      </group>
      {scene.memory && <ClipSurface name={scene.memory.video} start={memAt} end={memUntil} position={[0, -5, 0]} height={0.6} style="table" opacity={0.9} onFrame={place} />}
    </>
  )
}
