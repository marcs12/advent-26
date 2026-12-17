import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, sceneAt, worldAlpha } from '../timeline'
import { inOutCubic, span } from '../ease'
import { dotTexture } from './dot'

/**
 * The world around her: a 360° photo sky per place (Poly Haven, via
 * scripts/make-skies.py), the real night sky from NASA for the opening and
 * December, and a soft gradient if a sky file is missing.
 *
 * It's never still: each sky turns very slowly around her and its light
 * breathes with the music. Between places it cuts behind the light veil
 * (Veil.jsx); into December it melts slowly instead.
 */

// Painted skies live in src/xr/skies/<name>.jpg
const SKY_FILES = import.meta.glob('../skies/*.jpg', { eager: true, query: '?url', import: 'default' })
export const skyUrl = (name) => (name ? SKY_FILES[`../skies/${name}.jpg`] ?? null : null)

const loader = new THREE.TextureLoader()
const cache = new Map() // url → texture

function getTexture(url) {
  if (!url) return null
  if (!cache.has(url)) {
    const tex = loader.load(url)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.generateMipmaps = false // no seam at the back of the sphere, and less memory
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.wrapS = THREE.RepeatWrapping
    cache.set(url, tex)
  }
  return cache.get(url)
}

// Keep only skies near the playhead in GPU memory (the Quest has little to spare)
function trimCache(keepUrls) {
  for (const [url, tex] of cache) {
    if (!keepUrls.has(url)) {
      tex.dispose()
      cache.delete(url)
    }
  }
}

export default function Sky() {
  const { clock } = useFilm()
  const stars = useRef()
  const dust = useRef()

  const scenes = useMemo(
    () =>
      TIMELINE.map((s) => ({
        url: skyUrl(s.skyImage),
        top: new THREE.Color(s.sky?.[0] ?? '#000'),
        hor: new THREE.Color(s.sky?.[1] ?? '#000'),
        yaw: ((s.skyYaw ?? 0) / 360) % 1,
        dir: s.index % 2 ? 1 : -1,
        exposure: s.skyExposure ?? 1,
      })),
    [],
  )

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: {
          mapA: { value: null },
          mapB: { value: null },
          hasA: { value: 0 },
          hasB: { value: 0 },
          topA: { value: new THREE.Color() },
          horA: { value: new THREE.Color() },
          topB: { value: new THREE.Color() },
          horB: { value: new THREE.Color() },
          yawA: { value: 0 },
          yawB: { value: 0 },
          expA: { value: 1 },
          expB: { value: 1 },
          uMix: { value: 1 },
          opacity: { value: 1 },
          uTime: { value: 0 },
          uBreath: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D mapA; uniform sampler2D mapB;
          uniform float hasA; uniform float hasB;
          uniform vec3 topA; uniform vec3 horA; uniform vec3 topB; uniform vec3 horB;
          uniform float yawA; uniform float yawB; uniform float expA; uniform float expB;
          uniform float uMix; uniform float opacity; uniform float uTime; uniform float uBreath;
          varying vec3 vDir;
          #define PI 3.14159265
          vec2 equi(vec3 d, float yaw) {
            return vec2(atan(d.x, -d.z) / (2.0 * PI) + 0.5 + yaw, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5);
          }
          vec3 grad(vec3 top, vec3 hor, vec3 d) {
            vec3 c = mix(hor, top, smoothstep(-0.05, 0.6, d.y));
            return mix(c, hor * 0.35, smoothstep(0.0, -0.5, d.y));
          }
          vec3 layer(sampler2D m, float has, vec3 top, vec3 hor, float yaw, float ex, vec3 d) {
            return has > 0.5 ? texture2D(m, equi(d, yaw)).rgb * ex : grad(top, hor, d);
          }
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            vec3 d = normalize(vDir);
            vec3 c = mix(layer(mapA, hasA, topA, horA, yawA, expA, d), layer(mapB, hasB, topB, horB, yawB, expB, d), uMix);
            // The light breathes with the music, a touch warmer on the swells
            c *= uBreath;
            c += vec3(0.03, 0.012, 0.0) * (uBreath - 1.0) * 8.0 * smoothstep(-0.1, 0.4, d.y);
            gl_FragColor = vec4(c, opacity);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  const starGeo = useMemo(() => points(1400, 30, 45, true), [])
  const dustGeo = useMemo(() => points(380, 0.8, 7, false), [])
  const starMat = useMemo(() => pointMat(0.11, '#fff3e6'), [])
  const dustMat = useMemo(() => pointMat(0.025, '#ffd7c2'), [])

  // Preload the current and next sky; free the rest
  const lastIndex = useRef(-1)
  useEffect(() => () => trimCache(new Set()), [])

  useFrame((state, dt) => {
    const t = clock.time()
    const s = sceneAt(t)
    const i = s.index
    const cur = scenes[i]
    const prev = scenes[Math.max(0, i - 1)]

    if (i !== lastIndex.current) {
      lastIndex.current = i
      const keep = new Set([prev.url, cur.url, scenes[i + 1]?.url, scenes[i + 2]?.url].filter(Boolean))
      keep.forEach(getTexture)
      trimCache(keep)
    }

    // Cut behind the veil, crossfade otherwise
    const k = s.cut || i === 0 ? 1 : inOutCubic(span(t, s.start, s.skyFade ?? 6))
    const U = mat.uniforms
    const A = getTexture(prev.url)
    const B = getTexture(cur.url)
    U.mapA.value = A
    U.hasA.value = A?.image ? 1 : 0
    U.mapB.value = B
    U.hasB.value = B?.image ? 1 : 0
    U.topA.value.copy(prev.top)
    U.horA.value.copy(prev.hor)
    U.topB.value.copy(cur.top)
    U.horB.value.copy(cur.hor)
    // Each sky turns slowly around her (about 0.25° a second)
    const drift = (sc, from) => sc.yaw + ((t - from) * 0.25 * (sc.dir ?? 1)) / 360
    U.yawA.value = drift(prev, TIMELINE[Math.max(0, i - 1)].start)
    U.yawB.value = drift(cur, s.start)
    U.uBreath.value = 0.94 + clock.music.level * 0.18 + clock.music.beat * 0.03
    U.expA.value = prev.exposure
    U.expB.value = cur.exposure
    U.uMix.value = k

    const world = worldAlpha(t)
    U.opacity.value = world
    // Extra twinkling stars only over painted gradients / star skies
    const starry = s.type === 'opening' || s.type === 'december' || s.type === 'finale' || !cur.url
    starMat.opacity = world * (starry ? 0.8 : 0.0)
    dustMat.opacity = (cur.url && s.type === 'place' ? 0.25 : 0.6) * world

    stars.current.rotation.y += dt * 0.004
    dust.current.rotation.y -= dt * 0.012
    dust.current.position.y = Math.sin(t * 0.2) * 0.05
  })

  return (
    <>
      <mesh material={mat} renderOrder={-10}>
        <sphereGeometry args={[60, 64, 32]} />
      </mesh>
      <points ref={stars} geometry={starGeo} material={starMat} />
      <points ref={dust} geometry={dustGeo} material={dustMat} position={[0, 1.3, 0]} />
    </>
  )
}

function points(count, rMin, rMax, upperOnly) {
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const r = rMin + Math.random() * (rMax - rMin)
    const theta = Math.random() * Math.PI * 2
    const y = upperOnly ? Math.random() * 0.95 + 0.02 : Math.random() * 2 - 1
    const s = Math.sqrt(1 - y * y)
    pos.set([Math.cos(theta) * s * r, y * r, Math.sin(theta) * s * r], i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  return g
}

function pointMat(size, color) {
  return new THREE.PointsMaterial({
    size,
    color,
    map: dotTexture(),
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
  })
}
