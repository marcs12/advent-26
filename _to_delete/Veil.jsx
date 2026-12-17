import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { veilAt } from '../director'

/**
 * Between places, a warm glow swells around her as the fairy lights rush
 * in. The place changes at the peak, and the new one opens up behind it.
 */
export default function Veil() {
  const { clock } = useFilm()
  const mesh = useRef()
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uV: { value: 0 }, uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uV; uniform float uTime;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            // Brightest straight ahead, softer at the edges of her view
            float ahead = smoothstep(-0.2, 1.0, -d.z);
            float shimmer = 0.92 + 0.08 * sin(uTime * 3.0 + d.x * 9.0 + d.y * 7.0);
            vec3 warm = mix(vec3(0.6, 0.28, 0.2), vec3(1.0, 0.74, 0.48), ahead) * shimmer;
            float a = uV * mix(0.82, 0.96, ahead);
            gl_FragColor = vec4(warm * mix(0.55, 0.85, uV), a);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  useFrame(({ camera }, dt) => {
    const v = veilAt(clock.time())
    mesh.current.visible = v > 0.001
    if (!mesh.current.visible) return
    mat.uniforms.uV.value = v
    mat.uniforms.uTime.value += dt
    camera.getWorldPosition(mesh.current.position)
    camera.getWorldQuaternion(mesh.current.quaternion)
  })

  return (
    <mesh ref={mesh} material={mat} renderOrder={900} frustumCulled={false}>
      <sphereGeometry args={[0.35, 32, 16]} />
    </mesh>
  )
}
