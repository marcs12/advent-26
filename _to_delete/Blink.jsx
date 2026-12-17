import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE } from '../timeline'
import { inCubic, outCubic, span } from '../ease'

/**
 * Her eyes close and open between memories. The scene changes while
 * they're closed. (The Quest 3S can't see her real eyes, so the film
 * blinks for her.)
 *
 * Speed ramp: lids drop fast (0.2s, accelerating), stay shut a moment,
 * then lift slowly like waking (0.7s, decelerating).
 */
const CLOSE = 0.22
const HOLD = 0.2
const OPEN = 0.7

export function lidAt(t) {
  let lid = 0
  for (const s of TIMELINE) {
    if (!s.blink) continue
    const d = t - s.start
    if (d < -CLOSE || d > HOLD + OPEN) continue
    const v = d < 0 ? inCubic(span(d, -CLOSE, CLOSE)) : d < HOLD ? 1 : 1 - outCubic(span(d, HOLD, OPEN))
    lid = Math.max(lid, v)
  }
  return lid
}

export default function Blink() {
  const { clock } = useFilm()
  const mesh = useRef()
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uLid: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uLid;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = atan(d.x, -d.z);          // left/right angle
            float e = asin(clamp(d.y, -1.0, 1.0)); // up/down angle
            // Lids meet slightly below centre; edges curve like real eyelids
            float open = (1.0 - uLid);
            float upper = mix(-0.05, 0.95, open) + 0.25 * h * h * open;
            float lower = mix(-0.05, -0.75, open) - 0.18 * h * h * open;
            float soft = 0.08 + 0.16 * open;
            float a = smoothstep(upper - soft, upper + soft, e) + (1.0 - smoothstep(lower - soft, lower + soft, e));
            a = clamp(a, 0.0, 1.0);
            // Also dim everything a little as they close
            a = max(a, uLid * uLid * 0.85);
            // Warm dark, like light through eyelids
            // Nearly black, with the faintest warmth (light through closed lids)
            vec3 col = mix(vec3(0.002, 0.001, 0.0012), vec3(0.012, 0.004, 0.005), uLid * uLid);
            gl_FragColor = vec4(col, a);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  useFrame(({ camera }) => {
    const lid = lidAt(clock.time())
    mesh.current.visible = lid > 0.001
    if (!mesh.current.visible) return
    mat.uniforms.uLid.value = lid
    // Follow her head exactly
    camera.getWorldPosition(mesh.current.position)
    camera.getWorldQuaternion(mesh.current.quaternion)
  })

  return (
    <mesh ref={mesh} material={mat} renderOrder={1000} frustumCulled={false}>
      <sphereGeometry args={[0.3, 32, 16]} />
    </mesh>
  )
}
