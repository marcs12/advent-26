import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { input, around } from '../input'
import { clamp01, outBack, outExpo, span } from '../ease'
import { creatureMaterial } from './creature'

/**
 * The teddy bear: a soft glowing bear floating in front of her, a heart
 * glowing on its belly. Touch it → it squishes and a heart pops. Hug it
 * (both hands around it) → it glows bright, its heart beats, hearts burst
 * out. If she doesn't, it waves at her. `voice` (an audio URL) plays the
 * first time she hugs it, with the song dipping under it.
 */
const BEAR_SHAPE = /* glsl */ `
  vec2 squish(vec2 p) { return vec2(p.x / (1.0 - uSquish * 0.12), p.y / (1.0 + uSquish * 0.15)); }
  float shape(vec2 q) {
    vec2 p = squish(q);
    float d = sdCircle(p, vec2(0.0, 0.29), 0.09);
    d = smin(d, sdCircle(p, vec2(-0.075, 0.36), 0.036), 0.012);
    d = smin(d, sdCircle(p, vec2(0.075, 0.36), 0.036), 0.012);
    d = smin(d, sdEllipse(p, vec2(0.0, 0.125), vec2(0.105, 0.112)), 0.03);
    // arms: the right one lifts to wave
    vec2 handR = mix(vec2(0.125, 0.085), vec2(0.16, 0.25 + sin(uTime * 7.0) * 0.015), uWave);
    d = smin(d, sdCapsule(p, vec2(-0.085, 0.17), vec2(-0.125, 0.085), 0.032), 0.02);
    d = smin(d, sdCapsule(p, vec2(0.085, 0.17), handR, 0.032), 0.02);
    d = smin(d, sdEllipse(p, vec2(-0.058, 0.035), vec2(0.048, 0.038)), 0.02);
    d = smin(d, sdEllipse(p, vec2(0.058, 0.035), vec2(0.048, 0.038)), 0.02);
    return d;
  }
  vec4 details(vec2 q, float d) {
    vec2 p = squish(q);
    vec4 o = vec4(0.0);
    float muzzle = 1.0 - smoothstep(0.0, 0.004, sdEllipse(p, vec2(0.0, 0.262), vec2(0.046, 0.034)));
    o = mix(o, vec4(1.0, 0.93, 0.85, 0.35), muzzle);
    float inner = 1.0 - smoothstep(0.0, 0.004, min(sdCircle(p, vec2(-0.075, 0.36), 0.017), sdCircle(p, vec2(0.075, 0.36), 0.017)));
    o = mix(o, vec4(1.0, 0.6, 0.78, 0.6), inner);
    float beat = 1.0 + uHeart * 0.12 * pow(max(0.0, sin(uTime * 7.5)), 8.0);
    float heart = sdHeart(p, vec2(0.0, 0.075), 0.065 * beat);
    float hFill = 1.0 - smoothstep(0.0, 0.004, heart);
    float hGlow = exp(-max(heart, 0.0) * 60.0) * 0.6;
    o = mix(o, vec4(1.0, 0.42, 0.66, 0.85 + 0.15 * uHeart), max(hFill, hGlow * (0.5 + uHeart)));
    vec2 eyeL = (p - vec2(-0.033, 0.302)) / vec2(1.0, max(uBlink, 0.1));
    vec2 eyeR = (p - vec2(0.033, 0.302)) / vec2(1.0, max(uBlink, 0.1));
    float eyes = 1.0 - smoothstep(0.0, 0.003, min(length(eyeL), length(eyeR)) - 0.011);
    float nose = 1.0 - smoothstep(0.0, 0.003, sdEllipse(p, vec2(0.0, 0.273), vec2(0.016, 0.011)));
    float smile = exp(-pow((abs(length(p - vec2(0.0, 0.262)) - 0.016) / 0.0025), 2.0)) * step(p.y, 0.258);
    o = mix(o, vec4(0.07, 0.04, 0.14, 0.95), max(eyes, max(nose, smile * 0.8)));
    float catchlight = 1.0 - smoothstep(0.0, 0.003, min(length(p - vec2(-0.03, 0.306)), length(p - vec2(0.036, 0.306))) - 0.003);
    o = mix(o, vec4(1.0), catchlight * 0.9 * uBlink);
    return o;
  }
`
const HEART_SHAPE = /* glsl */ `float shape(vec2 p) { return sdHeart(p, vec2(0.0, 0.012), 0.06); }`

export default function Bear({ scene, appearAt = 9, voice }) {
  const { clock } = useFilm()
  const group = useRef()
  const body = useMemo(() => {
    const mat = creatureMaterial({
      shape: BEAR_SHAPE,
      size: [0.42, 0.46],
      colorA: '#ffe3c9',
      colorB: '#ffd0e8',
      uniforms: { uSquish: { value: 0 }, uWave: { value: 0 }, uHeart: { value: 0 }, uBlink: { value: 1 } },
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.46).translate(0, 0.23, 0), mat)
    m.position.y = -0.22
    m.renderOrder = 44
    m.frustumCulled = false
    return m
  }, [])
  const pops = useMemo(
    () =>
      Array.from({ length: 10 }, () => {
        const mat = creatureMaterial({ shape: HEART_SHAPE, size: [0.1, 0.1], colorA: '#ff9fc4', colorB: '#ffc6dc' })
        const h = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1).translate(0, 0.05, 0), mat)
        h.renderOrder = 46
        h.userData = { born: -10, dir: new THREE.Vector3() }
        h.visible = false
        return h
      }),
    [],
  )
  const audio = useMemo(() => (voice ? Object.assign(new Audio(voice), { preload: 'auto' }) : null), [voice])
  useEffect(() => () => audio?.pause(), [audio])
  const st = useRef({ squish: 0, squishV: 0, glow: 0, nextPop: 0, popIdx: 0, played: false })
  const home = useMemo(() => around(0, 0.65, 1.2), [])
  const S0 = scene.start + appearAt
  const autoWave = scene.start + scene.length * 0.6

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const time = s.clock.elapsedTime
    const S = st.current
    const U = body.material.uniforms
    // appears with a little pop (overshoot), fades at the end of the scene
    const born = span(t, S0, 1.2)
    const a = outExpo(born) * (1 - span(t, scene.end - 1.4, 1.4))
    U.uAlpha.value = a
    group.current.visible = a > 0.001
    if (!group.current.visible) return
    U.uTime.value += dt

    let touching = 0
    let hug = 0
    for (const h of input.hands) {
      if (!h.active) continue
      if (h.tip.distanceTo(home) < 0.2) touching++
      if (h.palm.distanceTo(home) < 0.32) hug++
    }
    const hugging = hug >= 2
    if (touching && S.squish < 0.2) S.squishV -= 3.5
    S.squishV += (-S.squish * 70 - S.squishV * 7) * dt
    S.squish += S.squishV * dt
    S.glow += ((hugging ? 1 : touching ? 0.5 : 0) - S.glow) * (1 - Math.exp(-dt * (hugging || touching ? 5 : 1.2)))
    U.uSquish.value = S.squish
    U.uHeart.value = S.glow
    U.uGlow.value = 1 + S.glow * 0.6
    U.uBlink.value = (time * 0.27) % 1 > 0.965 ? 0.1 : 1

    if (audio && hugging && !S.played) {
      S.played = true
      clock.duck?.(0.35, audio.duration || 6)
      audio.play().catch(() => {})
    }

    const waving = t > autoWave && S.glow < 0.1 ? Math.min(1, (t - autoWave) * 2) : 0
    U.uWave.value += (waving - U.uWave.value) * (1 - Math.exp(-dt * 4))

    group.current.position.copy(home)
    group.current.position.y += Math.sin(time * 1.2) * 0.012
    group.current.lookAt(input.head)
    group.current.scale.setScalar(outBack(Math.min(1, born)) * (1 + S.glow * 0.05))

    if ((touching || hugging) && t > S.nextPop) {
      const h = pops[S.popIdx++ % pops.length]
      h.userData.born = t
      h.userData.dir.set((Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.3, (Math.random() - 0.5) * 0.2)
      S.nextPop = t + (hugging ? 0.12 : 0.4)
    }
    for (const h of pops) {
      const age = t - h.userData.born
      const ha = age >= 0 && age < 1.6 ? (1 - age / 1.6) * a : 0
      h.material.uniforms.uAlpha.value = ha
      h.visible = ha > 0.001
      if (!h.visible) continue
      h.material.uniforms.uTime.value += dt
      h.position.copy(home).addScaledVector(h.userData.dir, age)
      h.position.y += 0.2
      h.scale.setScalar(outBack(clamp01(age * 4)))
      h.lookAt(input.head)
    }
  })

  return (
    <>
      <group ref={group}>
        <primitive object={body} />
      </group>
      {pops.map((h, i) => (
        <primitive key={i} object={h} />
      ))}
    </>
  )
}
