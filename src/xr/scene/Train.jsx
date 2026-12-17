import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, worldAlpha } from '../timeline'
import { addGuide } from '../director'
import { clamp01, outCubic, span } from '../ease'
import { LineArt, curve, ellipse } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import { sfx } from '../sfx'

/**
 * Hà Nội: a train drawn in light rolls past her, its windows glowing warm,
 * its wheels throwing sparks, its headlight sweeping the dark. The rails draw
 * themselves in just before it comes, and un-draw once it's gone.
 * Configure in film.js with `train: { at: 15 }` (seconds into the scene).
 */
const TRACK_Z = -7.5 // how far in front of her it passes
const SPEED = 6.5 // m/s, unhurried
const FROM = -34 // where it appears (left of her)…
const TO = 38 // …and where it's gone (right)
const CAR = 6.6 // a carriage's length
const CARS = 4
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)

/** One side of the train, x = along the track (nose at the front, +x). */
function trainStrokes() {
  const S = []
  const rect = (x0, y0, x1, y1) => [V(x0, y0), V(x1, y0), V(x1, y1), V(x0, y1), V(x0, y0)]
  const wheel = (x, r) => ellipse(x, r, r, r, 22).map((p) => V(p.x, p.y))
  // Locomotive: x from 0 to 7.4, nose sloping forward
  S.push([V(0, 0.5), V(6.6, 0.5), V(7.4, 0.9), V(7.4, 1.7), V(6.6, 2.55), V(0, 2.55), V(0, 0.5)])
  S.push(rect(5.6, 1.75, 6.45, 2.3)) // the cab window
  S.push([V(0.2, 1.25), V(7.2, 1.25)]) // the stripe
  S.push(rect(0.8, 1.6, 2.1, 2.2), rect(2.5, 1.6, 3.8, 2.2))
  for (const x of [1.0, 1.9, 5.0, 5.9]) S.push(wheel(x, 0.34))
  S.push([V(0.3, 2.55), V(0.6, 2.85), V(1.6, 2.85), V(1.9, 2.55)]) // roof unit
  // Carriages trailing behind (−x), with a coupling between each
  for (let c = 0; c < CARS; c++) {
    const x1 = -0.45 - c * (CAR + 0.45)
    const x0 = x1 - CAR
    S.push([V(x1 + 0.45, 0.9), V(x1, 0.9)])
    S.push([...curve([[x0, 2.35], [x0 + 0.3, 2.62], [x1 - 0.3, 2.62], [x1, 2.35]], 18).map((p) => V(p.x, p.y)), V(x1, 0.55), V(x0, 0.55), V(x0, 2.35)])
    for (let w = 0; w < 5; w++) S.push(rect(x0 + 0.55 + w * 1.15, 1.45, x0 + 1.3 + w * 1.15, 2.05))
    S.push([V(x0 + 0.2, 1.2), V(x1 - 0.2, 1.2)])
    for (const x of [x0 + 0.8, x0 + 1.6, x1 - 1.6, x1 - 0.8]) S.push(wheel(x, 0.28))
  }
  return S
}

/** The window lights, headlight and wheel positions (local, like the strokes). */
function trainLights() {
  const windows = []
  windows.push(V(6.05, 2.02), V(1.45, 1.9), V(3.15, 1.9))
  const wheels = [1.0, 1.9, 5.0, 5.9]
  for (let c = 0; c < CARS; c++) {
    const x0 = -0.45 - c * (CAR + 0.45) - CAR
    for (let w = 0; w < 5; w++) windows.push(V(x0 + 0.92 + w * 1.15, 1.75))
    wheels.push(x0 + 0.8, x0 + 1.6, x0 + CAR - 1.6, x0 + CAR - 0.8)
  }
  return { windows, wheels }
}

export default function Trains() {
  return TIMELINE.filter((s) => s.train).map((s) => <Train key={s.index} scene={s} />)
}

function Train({ scene }) {
  const { clock } = useFilm()
  const at = scene.start + (scene.train.at ?? 15)
  const length = 7.4 + CARS * (CAR + 0.45)
  const passFor = (TO - FROM + length) / SPEED
  const goneAt = at + passFor
  const accent = scene.mood?.[2] ?? '#9fffe0'

  const train = useMemo(() => new LineArt(trainStrokes(), { width: 0.022, color: new THREE.Color('#ffd9a8'), glow: 1.3 }), [accent])
  const rails = useMemo(() => {
    const S = [
      [V(FROM - 6, 0.02, TRACK_Z + 0.55), V(TO + 6, 0.02, TRACK_Z + 0.55)],
      [V(FROM - 6, 0.02, TRACK_Z - 0.55), V(TO + 6, 0.02, TRACK_Z - 0.55)],
    ]
    for (let x = FROM - 6; x <= TO + 6; x += 1.2) S.push([V(x, 0.015, TRACK_Z + 0.8), V(x, 0.015, TRACK_Z - 0.8)])
    return new LineArt(S, { width: 0.014, color: accent, glow: 0.8 })
  }, [accent])
  const { windows, wheels } = useMemo(trainLights, [])
  const lightGeo = useMemo(() => glowGeometry(windows.length + 3), [windows])
  const lightMat = useMemo(() => glowMaterial('#fff0c8', '#ffb35c'), [])
  const SPARKS = 160
  const sparkGeo = useMemo(() => glowGeometry(SPARKS), [])
  const sparkMat = useMemo(() => glowMaterial('#ffffff', '#ffd08a'), [])
  const sparks = useMemo(() => Array.from({ length: SPARKS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9 })), [])
  const group = useRef()
  const st = useRef({ next: 0 })
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])

  // The fairy lights point her to where it's coming from
  useMemo(() => addGuide(V(-9, 1.2, TRACK_Z), at - 2.5, at + 2), [at])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const world = worldAlpha(t)
    const on = t > at - 4 && t < goneAt + 4
    group.current.visible = on
    // its sound travels with it (and stops if she skips around in the preview)
    const S = st.current
    const rolling = t > at && t < goneAt && clock.running
    if (rolling && !S.sound && sfx.rumble) S.sound = sfx.rumble()
    if (!rolling && S.sound) (S.sound.stop(), (S.sound = null))
    if (!on) return
    const time = s.clock.elapsedTime
    const px = gl.getDrawingBufferSize(buf).y * 1.1
    lightMat.uniforms.uScale.value = px
    sparkMat.uniforms.uScale.value = px

    // Rails draw in from the left before it comes, and away after it's gone
    rails.alpha = world * (1 - span(t, goneAt + 1, 2.5))
    rails.draw = outCubic(span(t, at - 4, 3.5))
    rails.tick(dt)

    // The train glides at a steady pace (eases in from the dark, out again)
    const x = FROM + (t - at) * SPEED
    train.position.set(x, 0, TRACK_Z + 0.55)
    S.sound?.move({ x: x - length / 2 + 7.4, y: 0.8, z: TRACK_Z })
    const edge = clamp01((x - FROM + 6) / 10) * clamp01((TO + length - x) / 12)
    const vis = world * outCubic(edge) * (t > at ? 1 : 0)
    train.alpha = vis
    train.draw = 1
    train.material.uniforms.uGlow.value = 1.3 + clock.music.beat * 0.4
    train.tick(dt)

    // Windows, headlight, a red light at the back
    const lp = lightGeo.attributes.position.array
    const lb = lightGeo.attributes.aBright.array
    const ls = lightGeo.attributes.aSize.array
    windows.forEach((w, i) => {
      lp.set([x + w.x, w.y, TRACK_Z + 0.55], i * 3)
      lb[i] = vis * (0.75 + 0.25 * Math.sin(time * 3 + i * 1.7))
      ls[i] = 0.5
    })
    const n = windows.length
    lp.set([x + 7.45, 1.15, TRACK_Z + 0.55], n * 3) // headlight
    lb[n] = vis * 2.2
    ls[n] = 0.9
    lp.set([x + 9.5, 1.0, TRACK_Z + 0.55], (n + 1) * 3) // its beam on the air ahead
    lb[n + 1] = vis * 0.5
    ls[n + 1] = 3.2
    lp.set([x - length + 7.4 + 0.05, 1.0, TRACK_Z + 0.55], (n + 2) * 3) // tail light
    lb[n + 2] = vis * (0.8 + 0.2 * Math.sin(time * 5))
    ls[n + 2] = 0.25
    lightGeo.attributes.position.needsUpdate = true
    lightGeo.attributes.aBright.needsUpdate = true
    lightGeo.attributes.aSize.needsUpdate = true
    lightMat.uniforms.uAlpha.value = 1

    // Sparks from the wheels on the rails
    if (vis > 0.2) {
      st.current.next += dt * 70
      while (st.current.next > 1) {
        st.current.next--
        const sp = sparks.find((p) => p.age > 0.8)
        if (!sp) break
        const wx = wheels[(Math.random() * wheels.length) | 0]
        sp.p.set(x + wx, 0.05, TRACK_Z + 0.55 + (Math.random() - 0.5) * 0.1)
        sp.v.set(-SPEED * 0.15 - Math.random() * 1.2, 0.6 + Math.random() * 1.4, (Math.random() - 0.3) * 0.8)
        sp.age = 0
      }
    }
    const kp = sparkGeo.attributes.position.array
    const kb = sparkGeo.attributes.aBright.array
    const ks = sparkGeo.attributes.aSize.array
    sparks.forEach((p, i) => {
      p.age += dt
      p.v.y -= 4 * dt
      p.p.addScaledVector(p.v, dt)
      if (p.p.y < 0.02) (p.p.y = 0.02), (p.v.y *= -0.3)
      kp.set([p.p.x, p.p.y, p.p.z], i * 3)
      kb[i] = Math.max(0, 1 - p.age / 0.8) * world
      ks[i] = 0.05
    })
    sparkGeo.attributes.position.needsUpdate = true
    sparkGeo.attributes.aBright.needsUpdate = true
    sparkGeo.attributes.aSize.needsUpdate = true
  })

  return (
    <group ref={group}>
      <primitive object={rails} />
      <primitive object={train} />
      <points geometry={lightGeo} material={lightMat} frustumCulled={false} renderOrder={41} />
      <points geometry={sparkGeo} material={sparkMat} frustumCulled={false} renderOrder={42} />
    </group>
  )
}

