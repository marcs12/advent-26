import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { input } from '../input'
import { activeGuide } from '../director'
import { RUNTIME, worldAlpha } from '../timeline'
import { clamp01, outBack, span } from '../ease'
import { creatureMaterial } from './creature'

/**
 * A little glowing puppy (soft, translucent, luminous at the edges). It
 * trots ahead to wherever the next memory will appear, so she knows where
 * to look, then sits and waits for her, tail going. If she reaches down to
 * it, it hops and little hearts float up. Original design: round and
 * simple, with a heart tag on its collar.
 */
// The puppy as a soft-glow shape (side view, facing right, metres, feet at y = 0)
const PUPPY_SHAPE = /* glsl */ `
  // body frame: tilts up when sitting, bobs when trotting
  vec2 bodyFrame(vec2 p) { return rot(p - vec2(0.0, uBob - uSit * 0.03), vec2(-0.08, 0.12), -uSit * 0.3); }
  vec2 toWorld(vec2 b) { return rot(b, vec2(-0.08, 0.12), uSit * 0.3) + vec2(0.0, uBob - uSit * 0.03); }
  vec2 headFrame(vec2 b) { return rot(b, vec2(0.12, 0.25), -uTilt); }
  float leg(vec2 p, vec2 hipB, float ang) {
    vec2 hip = toWorld(hipB);
    float len = max(hip.y - 0.012, 0.02);
    vec2 foot = hip + vec2(sin(ang), -cos(ang)) * len;
    foot.y = max(foot.y, 0.016);
    return sdCapsule(p, hip, foot, 0.029);
  }
  float shape(vec2 p) {
    vec2 b = bodyFrame(p);
    vec2 h = headFrame(b);
    float d = sdEllipse(b, vec2(-0.005, 0.165), vec2(0.12, 0.092));
    d = smin(d, sdCircle(h, vec2(0.15, 0.3), 0.102), 0.045);
    d = smin(d, sdEllipse(h, vec2(0.238, 0.27), vec2(0.05, 0.038)), 0.028);
    vec2 earEnd = vec2(0.12, 0.37) + vec2(-0.045 - sin(uEar) * 0.035, -0.11 + cos(uEar) * 0.008);
    d = smin(d, sdCapsule(h, vec2(0.122, 0.37), earEnd, 0.034), 0.012);
    vec2 tailEnd = vec2(-0.122, 0.2) + vec2(-0.05 * cos(uTail) - 0.03 * sin(uTail), 0.085 * cos(uTail * 0.6));
    d = smin(d, sdCapsule(b, vec2(-0.118, 0.2), tailEnd, 0.018), 0.015);
    // front legs walk; back legs walk, or fold into a round haunch when sitting
    d = smin(d, leg(p, vec2(0.075, 0.12), uLegs.x), 0.022);
    d = smin(d, leg(p, vec2(0.045, 0.12), uLegs.y), 0.022);
    float back = min(leg(p, vec2(-0.075, 0.12), uLegs.z), leg(p, vec2(-0.05, 0.12), uLegs.w));
    float haunch = sdEllipse(p, vec2(-0.06, 0.065), vec2(0.075, 0.055));
    d = smin(d, mix(back, haunch, uSit), 0.025);
    return d;
  }
  vec4 details(vec2 p, float d) {
    vec2 h = headFrame(bodyFrame(p));
    vec2 eye = (h - vec2(0.19, 0.318)) / vec2(1.0, max(uBlink, 0.08));
    float eyeD = length(eye) - 0.016;
    float catchlight = 1.0 - smoothstep(0.0, 0.004, length(h - vec2(0.195, 0.325)) - 0.0045);
    float nose = 1.0 - smoothstep(0.0, 0.003, sdEllipse(h, vec2(0.284, 0.283), vec2(0.017, 0.013)));
    float blush = exp(-pow(length(h - vec2(0.205, 0.272)) / 0.022, 2.0)) * 0.5;
    float tag = 1.0 - smoothstep(0.0, 0.004, sdHeart(bodyFrame(p), vec2(0.112, 0.168), 0.034));
    vec4 o = vec4(0.0);
    o = mix(o, vec4(1.0, 0.55, 0.75, 1.0), blush);
    o = mix(o, vec4(1.0, 0.45, 0.7, 0.9), tag);
    o = mix(o, vec4(0.08, 0.05, 0.16, 0.95), nose * 0.9);
    o = mix(o, vec4(0.06, 0.04, 0.14, 0.95), 1.0 - smoothstep(0.0, 0.003, eyeD));
    o = mix(o, vec4(1.0), catchlight * 0.9);
    return o;
  }
`
const HEART_SHAPE = /* glsl */ `float shape(vec2 p) { return sdHeart(p, vec2(0.0, 0.012), 0.07); }`

export default function Puppy() {
  const { clock } = useFilm()
  const group = useRef()
  const body = useMemo(() => {
    const mat = creatureMaterial({
      shape: PUPPY_SHAPE,
      size: [0.66, 0.52],
      colorA: '#bfd9ff',
      colorB: '#ffd6ef',
      uniforms: {
        uLegs: { value: new THREE.Vector4() },
        uTail: { value: 0 },
        uEar: { value: 0 },
        uSit: { value: 1 },
        uTilt: { value: 0 },
        uBob: { value: 0 },
        uBlink: { value: 1 },
      },
    })
    const geo = new THREE.PlaneGeometry(0.66, 0.52).translate(0, 0.26, 0)
    const m = new THREE.Mesh(geo, mat)
    m.renderOrder = 45
    m.frustumCulled = false
    return m
  }, [])
  const hearts = useMemo(
    () =>
      Array.from({ length: 8 }, () => {
        const mat = creatureMaterial({ shape: HEART_SHAPE, size: [0.12, 0.12], colorA: '#ff9fc4', colorB: '#ffc6dc' })
        const h = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12).translate(0, 0.06, 0), mat)
        h.renderOrder = 46
        h.userData = { born: -10, pos: new THREE.Vector3(), drift: Math.random() * 2 - 1 }
        h.visible = false
        return h
      }),
    [],
  )
  const st = useRef({
    pos: new THREE.Vector3(3.2, 0, -5), // comes in from the dark
    vel: new THREE.Vector3(),
    phase: 0,
    run: 0,
    sit: 0,
    facing: 1,
    happy: 0,
    hop: -10,
    nextHeart: 0,
    heartIdx: 0,
  })
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const fwd = useMemo(() => new THREE.Vector3(), [])
  const right = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const time = s.clock.elapsedTime
    const S = st.current
    const appear = span(t, 2.5, 2) * worldAlpha(t) * (1 - span(t, RUNTIME - 6, 4))
    const U = body.material.uniforms
    U.uAlpha.value = appear
    group.current.visible = appear > 0.001
    if (!group.current.visible) return
    U.uTime.value += dt

    // Her horizontal forward and right
    fwd.copy(input.dir).setY(0)
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1)
    fwd.normalize()
    right.set(-fwd.z, 0, fwd.x)

    // Where to be: ahead toward the next memory, or at her side
    const g = activeGuide(t)
    if (g) {
      tmp.copy(g.pos).sub(input.head).setY(0).normalize()
      target.copy(input.head).addScaledVector(tmp, 1.35).setY(0)
    } else {
      target.copy(input.head).addScaledVector(fwd, 1.05).addScaledVector(right, 0.45).setY(0)
    }

    // Trot there with a speed ramp (quick start, slows as it arrives)
    tmp.subVectors(target, S.pos)
    const dist = tmp.length()
    const want = dist > 0.12 ? Math.min(1.7, dist * 2.2) : 0
    tmp.normalize().multiplyScalar(want)
    S.vel.lerp(tmp, 1 - Math.exp(-dt * 4))
    S.pos.addScaledVector(S.vel, dt)
    const speed = S.vel.length()
    S.run += (clamp01(speed / 0.9) - S.run) * (1 - Math.exp(-dt * 6))
    S.sit += ((speed < 0.12 ? 1 : 0) - S.sit) * (1 - Math.exp(-dt * (speed < 0.12 ? 3 : 8)))
    S.phase += speed * dt * 16

    // Which way it faces on screen: the side it's moving toward (or toward her guide/memory)
    const lateral = speed > 0.1 ? S.vel.dot(right) : g ? tmp.copy(g.pos).sub(S.pos).dot(right) : -S.pos.clone().sub(input.head).dot(right)
    if (Math.abs(lateral) > 0.02) S.facing += ((lateral > 0 ? 1 : -1) - S.facing) * (1 - Math.exp(-dt * 10))

    // She reaches down to it → it hops and hearts float up
    const headPos = tmp.copy(S.pos).setY(0.3)
    let near = false
    for (const h of input.hands) if (h.active && h.tip.distanceTo(headPos) < 0.35) near = true
    S.happy += ((near ? 1 : 0) - S.happy) * (1 - Math.exp(-dt * (near ? 6 : 1.5)))
    if (near && t - S.hop > 0.9) S.hop = t
    const hopK = span(t, S.hop, 0.55)
    const hopY = hopK < 1 ? Math.sin(hopK * Math.PI) * 0.12 : 0

    const wagSpeed = 7 + S.happy * 14 + S.sit * 3
    const sw = Math.sin(S.phase) * 0.5 * S.run
    const cw = Math.cos(S.phase) * 0.5 * S.run
    U.uLegs.value.set(sw, -sw, -cw, cw)
    U.uSit.value = S.sit * (1 - (hopK < 1 ? 0.7 : 0))
    U.uTail.value = Math.sin(time * wagSpeed) * (0.5 + S.happy * 0.4)
    U.uEar.value = Math.sin(S.phase * 2) * 0.5 * S.run + hopY * 6 + Math.sin(time * 1.3) * 0.15
    U.uBob.value = Math.abs(Math.sin(S.phase)) * 0.012 * S.run
    U.uTilt.value = Math.sin(time * 0.9) * 0.08 * S.sit + S.happy * 0.15
    // blinks now and then
    const bl = (time * 0.31) % 1
    U.uBlink.value = bl > 0.97 ? 0.1 : 1
    U.uGlow.value = 1 + S.happy * 0.4

    // Stand on the floor, face her (a drawing in space), flip to its direction
    group.current.position.set(S.pos.x, hopY, S.pos.z)
    tmp.set(input.head.x, 0, input.head.z)
    group.current.lookAt(tmp)
    group.current.scale.set(S.facing * 1.4, 1.4, 1.4)

    // Hearts
    if (S.happy > 0.5 && t > S.nextHeart) {
      const h = hearts[S.heartIdx++ % hearts.length]
      h.userData.born = t
      h.userData.pos.copy(S.pos).setY(0.38)
      h.userData.drift = Math.random() * 2 - 1
      S.nextHeart = t + 0.35
    }
    for (const h of hearts) {
      const age = t - h.userData.born
      const ha = age >= 0 && age < 2 ? Math.sin(clamp01(age / 2) * Math.PI) * appear : 0
      h.material.uniforms.uAlpha.value = ha
      h.visible = ha > 0.001
      if (!h.visible) continue
      h.material.uniforms.uTime.value += dt
      h.position.copy(h.userData.pos)
      h.position.y += age * 0.25
      h.position.x += Math.sin(age * 3 + h.userData.drift) * 0.04
      h.scale.setScalar(outBack(clamp01(age * 3)) * 1)
      h.lookAt(input.head)
    }
  })

  return (
    <>
      <group ref={group}>
        <primitive object={body} />
      </group>
      {hearts.map((h, i) => (
        <primitive key={i} object={h} />
      ))}
    </>
  )
}
