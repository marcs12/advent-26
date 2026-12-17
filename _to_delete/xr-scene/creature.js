import * as THREE from 'three'

/**
 * Soft-glow creatures: a character is described as a signed-distance shape
 * (rounded blobs, smoothly merged), and drawn as a luminous, translucent
 * body: a faint inner fill that brightens toward the edges, a bright rim,
 * a soft outer glow, and a slow pastel shimmer. Original style for our
 * puppy and teddy bear.
 */
export const SDF_LIB = /* glsl */ `
  float sdCircle(vec2 p, vec2 c, float r) { return length(p - c) - r; }
  float sdEllipse(vec2 p, vec2 c, vec2 r) {
    vec2 q = (p - c) / r;
    float k = length(q);
    return (k - 1.0) * min(r.x, r.y);
  }
  float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
  }
  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  vec2 rot(vec2 p, vec2 c, float a) {
    vec2 q = p - c; float s = sin(a), co = cos(a);
    return c + vec2(q.x * co - q.y * s, q.x * s + q.y * co);
  }
  float sdHeart(vec2 p, vec2 c, float s) {
    p = (p - c) / s; p.x = abs(p.x);
    if (p.y + p.x > 1.0) return (sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0) * s;
    return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y) * s;
  }
`

/**
 * shape: GLSL that defines `float shape(vec2 p)` (metres; y up, x right) and
 *        optionally `vec4 details(vec2 p, float d)` → rgb tint + amount (eyes, nose…)
 * size:  [width, height] of the quad in metres; the origin is bottom-centre
 */
export function creatureMaterial({ shape, size, uniforms = {}, colorA = '#cfe3ff', colorB = '#ffd3ec' }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 1 },
      uGlow: { value: 1 },
      uA: { value: new THREE.Color(colorA) },
      uB: { value: new THREE.Color(colorB) },
      uSize: { value: new THREE.Vector2(...size) },
      ...uniforms,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uAlpha; uniform float uGlow; uniform vec3 uA; uniform vec3 uB; uniform vec2 uSize;
      ${Object.keys(uniforms)
        .map((k) => {
          const v = uniforms[k].value
          const type = typeof v === 'number' ? 'float' : v.isVector2 ? 'vec2' : v.isVector3 ? 'vec3' : v.isVector4 ? 'vec4' : 'vec3'
          return `uniform ${type} ${k};`
        })
        .join('\n')}
      varying vec2 vUv;
      ${SDF_LIB}
      ${shape}
      void main() {
        vec2 p = (vUv - vec2(0.5, 0.0)) * uSize;
        float d = shape(p);
        float px = 0.0025;
        float inside = smoothstep(px, -px, d);
        // translucent body: faint core, brighter toward the edge (like light in glass)
        float body = inside * (0.16 + 0.42 * smoothstep(-0.05, 0.0, d));
        float rim = exp(-abs(d) * 120.0) * 1.1;
        float halo = exp(-max(d, 0.0) * 32.0) * 0.45 * uGlow;
        // slow pastel shimmer across the body
        float s = 0.5 + 0.5 * sin(p.y * 14.0 + p.x * 9.0 + uTime * 0.9);
        vec3 tint = mix(uA, uB, clamp(p.y * 2.2 + s * 0.35, 0.0, 1.0));
        vec3 col = tint * (body + halo) + mix(tint, vec3(1.0), 0.6) * rim;
        float a = clamp(body + rim + halo, 0.0, 1.0);
        #ifdef HAS_DETAILS
          vec4 det = details(p, d);
          col = mix(col, det.rgb, det.a * inside);
          a = max(a, det.a * inside);
        #endif
        a *= uAlpha;
        gl_FragColor = vec4(col * uGlow, a);
        #include <colorspace_fragment>
      }`,
    defines: shape.includes('vec4 details') ? { HAS_DETAILS: '' } : {},
  })
}
