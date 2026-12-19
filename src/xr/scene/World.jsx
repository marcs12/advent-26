import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, sceneAt, worldAlpha } from '../timeline'
import { inOutCubic, span } from '../ease'
import { input } from '../input'
import { flowAt, director } from '../director'
import starsUrl from '../skies/stars.jpg'

/**
 * The dream she stands in: a deep sky with the real stars (NASA Deep Star
 * Maps) and slow nebula clouds, over a dark mirror floor that reflects it.
 * Each place has its own mood (colours), and the sky drifts between them.
 * Soft ripples run out from her feet on the beats. Everything fades away in
 * the finale to reveal her room.
 */
const DEFAULT_MOOD = ['#05061a', '#1b1640', '#8c7dff']

const SKY_FUNCS = /* glsl */ `
  #define PI 3.14159265
  uniform sampler2D uStars;
  uniform vec3 uTopA; uniform vec3 uHorA; uniform vec3 uAccA;
  uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uAcc;
  uniform float uWipe; uniform vec3 uWipeDir; uniform float uStarRot;
  uniform float uTime; uniform float uBreath; uniform float uStarBright;
  uniform float uAurora; uniform vec3 uAuroraA; uniform vec3 uAuroraB;
  // How far the new place's colours have swept across the sky in direction d
  float sweep(vec3 d) {
    float ang = acos(clamp(dot(normalize(d), uWipeDir), -1.0, 1.0));
    float w = uWipe * 3.9;
    return 1.0 - smoothstep(w - 0.7, w, ang);
  }
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; } return v; }
  // Northern lights: slow curtains low over the horizon, fine vertical rays,
  // green at the foot fading to violet above
  vec3 aurora(vec3 d) {
    if (uAurora < 0.01 || d.y < 0.02) return vec3(0.0);
    float az = atan(d.x, -d.z);
    float t = uTime * 0.04;
    float base = 0.16 + 0.07 * sin(az * 2.0 + t * 1.3) + 0.06 * (noise(vec3(az * 2.5, t, 1.0)) - 0.5);
    float above = d.y - base;
    float foot = smoothstep(-0.015, 0.01, above);
    float fall = exp(-max(above, 0.0) * 5.5);
    float rays = 0.45 + 0.55 * noise(vec3(az * 42.0, t * 6.0, 3.0));
    float folds = smoothstep(0.25, 0.85, noise(vec3(az * 3.2 + t * 2.0, t, 7.0)));
    float a = foot * fall * rays * folds;
    vec3 col = mix(uAuroraA, uAuroraB, smoothstep(0.0, 0.3, above));
    return col * a * uAurora;
  }
  vec3 sky(vec3 d) {
    float h = d.y;
    float m = sweep(d);
    vec3 top = mix(uTopA, uTop, m), hor = mix(uHorA, uHor, m), acc = mix(uAccA, uAcc, m);
    vec3 c = mix(hor, top, smoothstep(-0.02, 0.55, h));
    // glowing horizon band, brightest right at the sweeping edge
    float edge = exp(-pow((acos(clamp(dot(normalize(d), uWipeDir), -1.0, 1.0)) - uWipe * 3.9 + 0.35) * 3.0, 2.0)) * step(0.01, uWipe) * step(uWipe, 0.99);
    c += acc * (0.35 * exp(-abs(h) * 14.0) + edge * 0.25);
    // slow nebula clouds in the upper sky
    float n = fbm(d * 2.2 + vec3(uTime * 0.012, 0.0, uTime * 0.008));
    float neb = smoothstep(0.45, 0.85, n) * smoothstep(-0.05, 0.4, h);
    c += mix(acc, vec3(1.0, 0.75, 0.9), 0.3) * neb * 0.22;
    c += aurora(d) * 0.55;
    // real stars, slowly turning (they whirl as the light passes between places)
    float a = atan(d.x, -d.z) + uStarRot;
    vec2 uv = vec2(a / (2.0 * PI) + 0.5, asin(clamp(h, -1.0, 1.0)) / PI + 0.5);
    vec3 st = texture2D(uStars, uv).rgb;
    c += st * uStarBright * smoothstep(-0.05, 0.25, h) * mix(vec3(1.0), acc, 0.25);
    return c * uBreath;
  }
`

export default function World() {
  const { clock } = useFilm()
  const floor = useRef()

  const stars = useMemo(() => {
    const t = new THREE.TextureLoader().load(starsUrl)
    t.colorSpace = THREE.SRGBColorSpace
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    t.wrapS = THREE.RepeatWrapping
    return t
  }, [])

  const moods = useMemo(() => TIMELINE.map((s) => (s.mood ?? DEFAULT_MOOD).map((c) => new THREE.Color(c))), [])

  const shared = useMemo(
    () => ({
      uStars: { value: stars },
      uTopA: { value: new THREE.Color() },
      uHorA: { value: new THREE.Color() },
      uAccA: { value: new THREE.Color() },
      uWipe: { value: 1 },
      uWipeDir: { value: new THREE.Vector3(0, 0.15, -1).normalize() },
      uStarRot: { value: 0 },
      uTop: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uAcc: { value: new THREE.Color() },
      uTime: { value: 0 },
      uBreath: { value: 1 },
      uStarBright: { value: 0.9 },
      uOpacity: { value: 1 },
      uRings: { value: new THREE.Vector4(-9, -9, -9, -9) },
      uAurora: { value: 0 },
      uAuroraA: { value: new THREE.Color('#3dffb0') },
      uAuroraB: { value: new THREE.Color('#a985ff') },
      uFog: { value: 0.5 },
      uCenter: { value: new THREE.Vector3() },
    }),
    [stars],
  )

  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: shared,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          ${SKY_FUNCS}
          uniform float uOpacity;
          varying vec3 vDir;
          void main() {
            gl_FragColor = vec4(sky(normalize(vDir)), uOpacity);
            #include <colorspace_fragment>
          }`,
      }),
    [shared],
  )

  const floorMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...shared, uFloorFade: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vWorld;
          void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          ${SKY_FUNCS}
          uniform float uOpacity; uniform vec4 uRings; uniform vec3 uCenter; uniform float uFloorFade;
          varying vec3 vWorld;
          void main() {
            vec3 v = normalize(vWorld - cameraPosition);
            vec2 q = vWorld.xz - uCenter.xz;
            float r = length(q);
            // gentle water-like wobble in the reflection
            vec3 nrm = normalize(vec3(sin(vWorld.x * 3.0 + uTime) * 0.015, 1.0, cos(vWorld.z * 2.7 - uTime * 0.8) * 0.015));
            vec3 refl = reflect(v, nrm);
            float fres = 0.25 + 0.75 * pow(1.0 - max(dot(-v, nrm), 0.0), 3.0);
            float m = sweep(vec3(v.x, 0.0, v.z));
            vec3 hor = mix(uHorA, uHor, m), acc = mix(uAccA, uAcc, m);
            vec3 c = hor * 0.08 + sky(refl) * fres * 0.6;
            // a soft pool of light where she stands
            c += acc * 0.18 * exp(-r * r * 0.8);
            // ripples from her feet on the beats
            for (int i = 0; i < 4; i++) {
              float age = uTime - uRings[i];
              if (age < 0.0 || age > 4.0) continue;
              float ring = exp(-pow((r - age * 1.6) * 6.0, 2.0)) * exp(-age * 0.9);
              c += acc * ring * 0.35;
            }
            // fade the floor into the horizon
            float fade = 1.0 - smoothstep(18.0, 38.0, r);
            gl_FragColor = vec4(c, uOpacity * fade * (1.0 - uFloorFade));
            #include <colorspace_fragment>
          }`,
      }),
    [shared],
  )

  // Low fog drifting over the mirror floor: a few stacked layers, clear right
  // around her, thickening into the distance, tinted by the place
  const fogMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { ...shared, uLayer: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vWorld;
          void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          ${SKY_FUNCS}
          uniform float uOpacity; uniform vec3 uCenter; uniform float uFog; uniform float uLayer;
          varying vec3 vWorld;
          void main() {
            vec2 q = vWorld.xz - uCenter.xz;
            float r = length(q);
            vec3 p = vec3(vWorld.x * 0.16 + uTime * (0.05 + uLayer * 0.02), uLayer * 3.7, vWorld.z * 0.16 + uTime * 0.03);
            float n = noise(p) * 0.6 + noise(p * 2.3 + 5.0) * 0.4;
            float density = smoothstep(0.35, 0.85, n) * smoothstep(1.4, 5.0, r) * (1.0 - smoothstep(16.0, 30.0, r));
            vec3 v = normalize(vWorld - cameraPosition);
            float m = sweep(vec3(v.x, 0.0, v.z));
            vec3 hor = mix(uHorA, uHor, m), acc = mix(uAccA, uAcc, m);
            vec3 c = mix(hor * 1.6, acc, 0.35) * (0.9 + 0.2 * uBreath);
            gl_FragColor = vec4(c, density * uFog * 0.2 * uOpacity);
            #include <colorspace_fragment>
          }`,
      }),
    [shared],
  )
  const fogLayers = useMemo(
    () =>
      [0.15, 0.45].map((y, i) => {
        const m = fogMat.clone()
        m.uniforms = { ...shared, uLayer: { value: i } }
        return { y, m }
      }),
    [fogMat, shared],
  )
  const auroraTarget = useMemo(() => TIMELINE.map((s) => (s.aurora === true ? 1 : s.aurora || 0)), [])
  const fogTarget = useMemo(() => TIMELINE.map((s) => s.fog ?? (s.scenery?.mist ? 1 : 0.55)), [])

  const rings = useRef({ i: 0, lastBeat: 0 })

  useFrame((_, dt) => {
    const t = clock.time()
    const s = sceneAt(t)
    const i = s.index
    // The next scene's colours sweep across the sky (from in front of her to
    // behind her) as the light flows in; it starts a moment before the change.
    const nextScene = TIMELINE[i + 1]
    const early = nextScene?.cut && t > nextScene.start - 0.7
    const from = early ? moods[i] : moods[Math.max(0, i - 1)]
    const to = early ? moods[i + 1] : moods[i]
    const wipeStart = early ? nextScene.start - 0.7 : s.cut ? s.start - 0.7 : s.start
    const wipeDur = (early ? nextScene : s).cut ? 2.4 : s.moodFade ?? 5
    const w = i === 0 && !early ? 1 : inOutCubic(span(t, wipeStart, wipeDur))
    shared.uTopA.value.copy(from[0])
    shared.uHorA.value.copy(from[1])
    shared.uAccA.value.copy(from[2])
    shared.uTop.value.copy(to[0])
    shared.uHor.value.copy(to[1])
    shared.uAcc.value.copy(to[2])
    shared.uWipe.value = w
    shared.uTime.value += dt
    // northern lights and fog ease in and out with each place
    const ease = 1 - Math.exp(-dt * 0.45)
    // auroraAt: the northern lights wait, then pour in (Lake Louise)
    const auroraGoal = s.auroraAt != null && t - s.start < s.auroraAt ? 0.06 : auroraTarget[i]
    shared.uAurora.value += (auroraGoal - shared.uAurora.value) * (s.auroraAt != null && auroraGoal > 0.5 ? 1 - Math.exp(-dt * 0.9) : ease)
    shared.uFog.value += (fogTarget[i] - shared.uFog.value) * ease
    // stars whirl briefly as the light passes between places
    shared.uStarRot.value += dt * (0.004 + flowAt(t, 0.8) * 0.22)
    const m = clock.music
    shared.uBreath.value = 0.92 + m.level * 0.2 + m.beat * 0.04
    const world = worldAlpha(t)
    shared.uOpacity.value = world
    // December: the floor gives way to the clouds below, and the stars grow bright
    floorMat.uniforms.uFloorFade.value = director.floorFade ?? 0
    shared.uStarBright.value = 0.9 + (director.starBoost ?? 0) * 0.9
    shared.uCenter.value.set(input.head.x, 0, input.head.z)
    // a big ripple when something ignites (light gates)
    while (director.ripples.length) {
      director.ripples.shift()
      const R = shared.uRings.value
      R.setComponent(rings.current.i++ % 4, shared.uTime.value)
    }
    // a ripple on each strong beat
    if (m.beat > 0.95 && shared.uTime.value - rings.current.lastBeat > 0.6) {
      const R = shared.uRings.value
      const idx = rings.current.i++ % 4
      R.setComponent(idx, shared.uTime.value)
      rings.current.lastBeat = shared.uTime.value
    }
  })

  return (
    <>
      <mesh material={skyMat} renderOrder={-10}>
        <sphereGeometry args={[60, 64, 32]} />
      </mesh>
      <mesh ref={floor} material={floorMat} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-9}>
        <circleGeometry args={[40, 96]} />
      </mesh>
      {fogLayers.map(({ y, m }, i) => (
        <mesh key={i} material={m} rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} renderOrder={-8 + i}>
          <circleGeometry args={[30, 64]} />
        </mesh>
      ))}
    </>
  )
}
