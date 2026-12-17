import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { input } from '../input'
import { activeGuide, flowAt } from '../director'
import { RUNTIME, worldAlpha } from '../timeline'
import { inOutCubic, span } from '../ease'

/**
 * Fairy lights. They orbit her at chest height and breathe with the song
 * (faster and brighter when it swells, a flicker on every beat). When she
 * lifts a hand, the nearby ones spiral around her fingers. When the film
 * wants her to look somewhere, a stream of them flows there. At a
 * transition they rush in close around her.
 */
const N = 90
const GUIDES = 30 // how many of them can form the guiding stream

export default function FairyLights() {
  const { clock } = useFilm()
  const { gl } = useThree()

  const state = useMemo(() => {
    const r = (a, b) => a + Math.random() * (b - a)
    const p = new Float32Array(N * 3)
    const v = new Float32Array(N * 3)
    const home = Array.from({ length: N }, (_, i) => ({
      radius: r(1.3, 2.6),
      height: r(0.9, 2.4),
      theta: r(0, Math.PI * 2),
      speed: r(0.08, 0.22) * (Math.random() < 0.5 ? 1 : -1) * (i < N * 0.7 ? 1 : 1.6),
      bob: r(0, Math.PI * 2),
      twinkle: r(2, 6),
      swirl: r(0.05, 0.16),
      swirlSpeed: r(2.5, 5),
      phase: r(0, 1),
    }))
    home.forEach((h, i) => p.set([Math.cos(h.theta) * h.radius, h.height, Math.sin(h.theta) * h.radius], i * 3))
    const size = new Float32Array(N).map(() => r(0.028, 0.065))
    const hue = new Float32Array(N).map(() => Math.random())
    const bright = new Float32Array(N)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aHue', new THREE.BufferAttribute(hue, 1))
    g.setAttribute('aBright', new THREE.BufferAttribute(bright, 1))
    return { p, v, home, bright, g }
  }, [])

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uScale: { value: 600 }, uAlpha: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aSize; attribute float aHue; attribute float aBright;
          uniform float uScale;
          varying float vBright; varying vec3 vColor;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(aSize * uScale / -mv.z, 1.5, 64.0);
            vBright = aBright;
            // warm gold → blush pink
            vColor = mix(vec3(1.0, 0.78, 0.45), vec3(1.0, 0.62, 0.72), aHue);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uAlpha;
          varying float vBright; varying vec3 vColor;
          void main() {
            vec2 c = gl_PointCoord - 0.5;
            float d = length(c) * 2.0;
            float core = smoothstep(0.35, 0.0, d);
            float halo = smoothstep(1.0, 0.0, d) * 0.6;
            float a = (core + halo) * vBright * uAlpha;
            gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.6) * a, a);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  const tmp = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const time = s.clock.elapsedTime
    const m = clock.music
    const head = input.head
    const veil = flowAt(t) // at place changes they swirl faster and closer
    const guide = activeGuide(t)
    // size in pixels per metre (bigger buffers in the headset)
    mat.uniforms.uScale.value = gl.getDrawingBufferSize(tmp).y * 0.9
    // Lights appear during the opening, stay through the reveal in her room, fade at the very end
    const present = inOutCubic(span(t, 1, 10))
    mat.uniforms.uAlpha.value = present * (0.55 + 0.45 * worldAlpha(t)) * (1 - span(t, RUNTIME - 5, 4))

    const { p, v, home, bright } = state
    const energy = m.energy
    for (let i = 0; i < N; i++) {
      const h = home[i]
      const j = i * 3
      // 1. Orbit around her; the music speeds it up
      h.theta += h.speed * (0.4 + energy * 1.4 + veil * 4) * dt
      const r = h.radius * (1 - veil * 0.3)
      const y = h.height + Math.sin(time * 0.7 + h.bob) * 0.1 + veil * Math.sin(h.theta * 2) * 0.4
      target.set(head.x + Math.cos(h.theta) * r, y, head.z + Math.sin(h.theta) * r)
      let stiff = 2.2
      let glow = 0.6 + energy * 0.5 + m.beat * 0.35 * (0.5 + 0.5 * Math.sin(time * h.twinkle))

      // 2. The guiding stream: flows from in front of her toward where she should look
      if (guide && i < GUIDES) {
        const k = (time * 0.45 + h.phase) % 1
        tmp.copy(input.dir).setY(0).normalize().multiplyScalar(0.8).add(head)
        tmp.y = head.y - 0.15
        target.lerpVectors(tmp, guide.pos, inOutCubic(k))
        target.y += Math.sin(k * Math.PI) * 0.35 + Math.sin(time * 3 + i) * 0.03
        stiff = 9
        glow = 1.1 * Math.sin(k * Math.PI) + 0.2
      }

      // 3. Hands: nearby lights spiral around her fingertips
      for (const hand of input.hands) {
        if (!hand.active) continue
        const dx = p[j] - hand.tip.x
        const dy = p[j + 1] - hand.tip.y
        const dz = p[j + 2] - hand.tip.z
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        const reach = 0.75 + (hand.pinching ? 0.5 : 0)
        if (d < reach) {
          const w = Math.pow(1 - d / reach, 1.4)
          const a = time * h.swirlSpeed + h.phase * 6.28
          const rr = h.swirl * (hand.pinching ? 0.55 : 1)
          tmp.set(hand.tip.x + Math.cos(a) * rr, hand.tip.y + Math.sin(a * 0.7) * rr * 0.6, hand.tip.z + Math.sin(a) * rr)
          target.lerp(tmp, Math.min(1, w * 1.3))
          stiff = THREE.MathUtils.lerp(stiff, 10, w)
          glow += w * 0.9
        }
      }

      // Spring toward the target, with damping
      v[j] += (target.x - p[j]) * stiff * dt
      v[j + 1] += (target.y - p[j + 1]) * stiff * dt
      v[j + 2] += (target.z - p[j + 2]) * stiff * dt
      const damp = Math.exp(-dt * 3.2)
      v[j] *= damp
      v[j + 1] *= damp
      v[j + 2] *= damp
      p[j] += v[j] * dt
      p[j + 1] += v[j + 1] * dt
      p[j + 2] += v[j + 2] * dt

      bright[i] = Math.min(1.4, glow + veil * 0.5) * (0.8 + 0.2 * Math.sin(time * h.twinkle + h.bob))
    }
    state.g.attributes.position.needsUpdate = true
    state.g.attributes.aBright.needsUpdate = true
  })

  return <points geometry={state.g} material={mat} frustumCulled={false} renderOrder={950} />
}
