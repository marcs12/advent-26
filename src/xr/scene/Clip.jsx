import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { worldAlpha } from '../timeline'
import { clip, isPhoto } from '../film'
import { span } from '../ease'

/**
 * Your clips, inside the world instead of on floating screens.
 * Each place lets her live the moment first; near the end, its one clip
 * surfaces in something that belongs there (the ice, the court, the
 * tablecloth, a frame of petals, a train's windows), plays silently, and
 * fades away again.
 *
 *   useClip('vietnam2.mp4')  → { el, tex, aspect } or null (file not added yet)
 *   <ClipSurface url=… start end position rotation height style />
 */
const cache = new Map() // one video element / texture per file, however many surfaces show it
export function useClip(name) {
  const url = name ? clip(name) : null
  const vid = useMemo(() => {
    if (!url) return null
    if (cache.has(url)) return cache.get(url)
    const made = makeClip(name, url)
    cache.set(url, made)
    return made
  }, [url, name])
  return vid
}
function makeClip(name, url) {
  {
    if (isPhoto(name)) {
      // a photo: same surfaces, it just doesn't move
      const v = { el: null, tex: null, aspect: 4 / 3, photo: true }
      v.tex = new THREE.TextureLoader().load(url, (t) => (v.aspect = t.image.width / t.image.height))
      v.tex.colorSpace = THREE.SRGBColorSpace
      return v
    }
    const el = document.createElement('video')
    Object.assign(el, { src: url, muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', preload: 'metadata' })
    const tex = new THREE.VideoTexture(el)
    tex.colorSpace = THREE.SRGBColorSpace
    const v = { el, tex, aspect: 16 / 9 }
    el.addEventListener('loadedmetadata', () => {
      if (el.videoWidth) v.aspect = el.videoWidth / el.videoHeight
      el.currentTime = 0.05
    })
    return v
  }
}

/** Play while `on`, and get it buffered a little before it's needed. */
export function driveClip(vid, t, start, end, on) {
  if (!vid?.el) return
  if (t > start - 6 && vid.el.preload !== 'auto') vid.el.preload = 'auto'
  if (on && vid.el.paused) vid.el.play().catch(() => {})
  if (!on && !vid.el.paused) vid.el.pause()
  // from the top each time it surfaces
  if (!on && t < start && vid.el.currentTime > 0.2 && vid.el.readyState > 0) vid.el.currentTime = 0.05
}

// How each place shows its memory
export const STYLES = {
  petals: { tint: '#ffd3e4', rim: '#ff9cc4', frost: 0, light: 1, mix: 0.12 },
  ice: { tint: '#cfeaff', rim: '#bfe6ff', frost: 1, light: 1, mix: 0.25 },
  court: { tint: '#ffe0b0', rim: '#ffcf8a', frost: 0, light: 1.05, mix: 0.15 },
  table: { tint: '#fff0d8', rim: '#ffd9a0', frost: 0, light: 1.15, mix: 0.08 }, // like the projection on the real table
  portrait: { tint: '#fff2dc', rim: '#ffd27a', frost: 0, light: 1, mix: 0.06 },
}

export function clipMaterial(tex, style = STYLES.petals) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      map: { value: tex },
      uAspect: { value: 16 / 9 },
      uReveal: { value: 0 },
      uAlpha: { value: 0 },
      uTint: { value: new THREE.Color(style.tint) },
      uRim: { value: new THREE.Color(style.rim) },
      uFrost: { value: style.frost },
      uLight: { value: style.light },
      uMix: { value: style.mix },
      uTime: { value: 0 },
      uCrop: { value: new THREE.Vector4(0, 0, 1, 1) }, // which part of the clip this surface shows
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uAspect; uniform float uReveal; uniform float uAlpha;
      uniform vec3 uTint; uniform vec3 uRim; uniform float uFrost; uniform float uLight; uniform float uMix; uniform float uTime;
      uniform vec4 uCrop;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        // soft, uneven edges, like a memory surfacing (frosted for the ice)
        float n = fbm(vUv * vec2(uAspect, 1.0) * 4.0 + uTime * 0.05);
        vec2 e = (0.5 - abs(vUv - 0.5)) * vec2(uAspect, 1.0); // distance to each edge
        float edge = min(e.x, e.y);
        float soft = smoothstep(0.0, 0.16 + n * 0.08, edge);
        // it dissolves in from the middle
        float d = length(p) / (0.5 * length(vec2(uAspect, 1.0)));
        float reveal = smoothstep(d * 0.7 + n * 0.4 - 0.15, d * 0.7 + n * 0.4 + 0.05, uReveal * 1.25);
        vec2 uv = mix(uCrop.xy, uCrop.zw, vUv);
        vec3 c = texture2D(map, uv).rgb;
        // a little softer and warmer than the raw footage, so it sits in the dream
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(c, vec3(lum) * uTint, uMix) * uLight;
        // frost: a pale bloom creeping in from the edges
        float frost = uFrost * (1.0 - smoothstep(0.02, 0.22, edge + n * 0.05)) * 0.6;
        c = mix(c, vec3(0.86, 0.94, 1.0), frost);
        // a faint glowing rim where the picture meets the dark
        float rim = smoothstep(0.0, 0.05, edge) * (1.0 - smoothstep(0.05, 0.12, edge)) * 0.25;
        c += uRim * rim;
        float a = soft * reveal * uAlpha;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  })
}

/**
 * One clip on one surface. `height` is the picture's height in metres;
 * its width follows the clip. Fades in at `start`, out by `end`.
 */
export function ClipSurface({ name, start, end, position, rotation = [0, 0, 0], height = 0.8, style = 'petals', opacity = 0.92, inDur = 2.2, outDur = 1.8, onFrame }) {
  const { clock } = useFilm()
  const vid = useClip(name)
  const mat = useMemo(() => (vid ? clipMaterial(vid.tex, STYLES[style] ?? STYLES.petals) : null), [vid, style])
  const mesh = useRef()
  useFrame((s, dt) => {
    if (!vid || !mesh.current) return
    const t = clock.time()
    const a = span(t, start, inDur) * (1 - span(t, end - outDur, outDur)) * worldAlpha(t)
    const on = a > 0 && t < end
    mesh.current.visible = on
    driveClip(vid, t, start, end, on)
    if (!on) return
    mat.uniforms.uAspect.value = vid.aspect
    mesh.current.scale.set(height * vid.aspect, height, 1)
    mat.uniforms.uReveal.value = span(t, start, inDur * 1.4) * (1 - span(t, end - outDur, outDur))
    mat.uniforms.uAlpha.value = opacity * Math.min(1, a * 1.6)
    mat.uniforms.uTime.value += dt
    onFrame?.(mesh.current, t)
  })
  if (!vid) return null
  return (
    <mesh ref={mesh} material={mat} position={position} rotation={rotation} renderOrder={36} visible={false}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

/**
 * A place's memory: one clip (or photo), or a clip and then a photo in the
 * same spot: `memory: { video, at, until, then: 'newvidphoto19.jpg', thenAt }`.
 */
export function MemorySurfaces({ mem, sceneStart, ...props }) {
  if (!mem?.video) return null
  const at = sceneStart + mem.at
  const until = sceneStart + mem.until
  const thenAt = mem.then ? sceneStart + mem.thenAt : null
  return (
    <>
      <ClipSurface name={mem.video} start={at} end={thenAt != null ? thenAt + 0.9 : until} outDur={thenAt != null ? 0.9 : 1.8} {...props} />
      {mem.then && <ClipSurface name={mem.then} start={thenAt} end={until} inDur={1.4} {...props} />}
    </>
  )
}
