import * as THREE from 'three'

/** Soft glowing points (shared by snow, fireflies, petals, candles…). */
export function glowGeometry(n) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n).fill(0.03), 1))
  g.setAttribute('aBright', new THREE.BufferAttribute(new Float32Array(n), 1))
  g.setAttribute('aHue', new THREE.BufferAttribute(new Float32Array(n).map(() => Math.random()), 1))
  return g
}

export function glowMaterial(colorA = '#ffc97a', colorB = '#ff9fb4', { soft = false, additive = true } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uScale: { value: 1200 },
      uAlpha: { value: 1 },
      uA: { value: new THREE.Color(colorA) },
      uB: { value: new THREE.Color(colorB) },
      uSoft: { value: soft ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aHue; attribute float aBright;
      uniform float uScale; uniform vec3 uA; uniform vec3 uB;
      varying float vBright; varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uScale / -mv.z, 1.0, 96.0);
        vBright = aBright;
        vColor = mix(uA, uB, aHue);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha; uniform float uSoft;
      varying float vBright; varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(mix(0.35, 0.8, uSoft), 0.0, d);
        float halo = smoothstep(1.0, 0.0, d) * 0.4;
        float a = (core + halo) * vBright * uAlpha;
        gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.5 * (1.0 - uSoft)) * a, a);
        #include <colorspace_fragment>
      }`,
  })
}
