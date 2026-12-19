import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { input, gaze, around } from '../input'
import { addGuide } from '../director'
import { outExpo, inExpo, span, clamp01 } from '../ease'

/**
 * A memory that's alive.
 *  arrives  flies in on a curve from further away (the guide lights lead her
 *           eyes there first), then the photo bleeds in like ink
 *  lives    floats, sways, slowly orbits her; a slow zoom inside the frame
 *  looked at  drifts closer and glows warm (and plays its clip, if it has one)
 *  touched  a ripple spreads from her fingertip, and it rocks gently
 *  pinched  she can take it and hold it close; let go and it floats back
 *  leaves   drifts back slowly, then away (ease-in-expo)
 *
 * A memory can be a photo (src), a photo with a clip that plays while she
 * looks (src + video), or just a video (video). A video with sound: true
 * plays its sound while she looks at it, and the song dips under it.
 */
export default function Photo(props) {
  return props.src ? <ImageMemory {...props} /> : <VideoMemory {...props} />
}

function ImageMemory(props) {
  const texture = useLoader(THREE.TextureLoader, props.src)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const vid = useVideo(props.video, false)
  return <Memory {...props} texture={texture} aspect={texture.image.width / texture.image.height} vid={vid} />
}

function VideoMemory(props) {
  const vid = useVideo(props.video, true)
  const [aspect, setAspect] = useState(16 / 9)
  useEffect(() => {
    const el = vid.el
    const set = () => el.videoWidth && setAspect(el.videoWidth / el.videoHeight)
    el.addEventListener('loadedmetadata', set)
    set()
    return () => el.removeEventListener('loadedmetadata', set)
  }, [vid])
  return <Memory {...props} texture={vid.tex} aspect={aspect} vid={vid} />
}

function useVideo(url, main) {
  const vid = useMemo(() => {
    if (!url) return null
    const el = document.createElement('video')
    Object.assign(el, { src: url, muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous', preload: 'metadata' })
    // until she looks at it, it rests on a still from the middle of the clip
    el.addEventListener('loadedmetadata', () => (el.currentTime = (el.duration || 0) * 0.45), { once: true })
    const tex = new THREE.VideoTexture(el)
    tex.colorSpace = THREE.SRGBColorSpace
    return { el, tex, main }
  }, [url, main])
  useEffect(() => () => vid?.el.pause(), [vid])
  return vid
}

function Memory({
  texture,
  aspect,
  vid,
  sound = false,
  tint = '#ffd9b0',
  angle = 0, // degrees around her: 0 front, 90 right, 180 behind
  dist = 2.5,
  y = 1.4,
  height = 1,
  film,
  start,
  end,
  seed = 0,
  orbit = 0.6, // degrees per second it drifts around her
  inDur = 2.4,
  outDur = 1.8,
  guide = true,
}) {
  const group = useRef()
  const st = useRef({ pull: 0, rock: 0, rockV: 0, glow: 0, angle, played: false, grab: null, held: 0, hold: new THREE.Vector3(), offset: new THREE.Vector3() })

  // The guide lights fly to where this photo will appear, just before it does
  useEffect(() => {
    if (!guide) return
    return addGuide(around(angle, dist, y), start - 2.2, start + 0.4)
  }, [angle, dist, y, start, guide])

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          map: { value: texture },
          vmap: { value: vid?.tex ?? texture },
          uVideo: { value: 0 },
          uReveal: { value: 0 },
          uAlpha: { value: 0 },
          uSeed: { value: seed * 17.3 + 1 },
          uAspect: { value: aspect },
          uZoom: { value: 1 },
          uPan: { value: new THREE.Vector2() },
          uGlow: { value: 0 },
          uRipple: { value: new THREE.Vector3(0.5, 0.5, -10) }, // uv.x, uv.y, time since touch
          uPad: { value: new THREE.Vector2(1, 1) }, // plane is bigger than the picture, for the glow
          uRim: { value: new THREE.Color(tint).lerp(new THREE.Color('#ffffff'), 0.3) },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform sampler2D vmap; uniform float uVideo;
          uniform float uReveal; uniform float uAlpha; uniform float uSeed; uniform float uAspect;
          uniform float uZoom; uniform vec2 uPan; uniform float uGlow; uniform vec3 uRipple;
          uniform vec2 uPad; uniform vec3 uRim;
          varying vec2 vUv;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
          void main() {
            // vUv covers the glow margin too; pUv is the picture itself
            vec2 pUv = (vUv - 0.5) * uPad + 0.5;
            vec2 p = (pUv - 0.5) * vec2(uAspect, 1.0);
            // Ripple from where she touched
            vec2 rp = (pUv - uRipple.xy) * vec2(uAspect, 1.0);
            float rd = length(rp);
            float wave = sin(rd * 60.0 - uRipple.z * 14.0) * exp(-rd * 6.0) * exp(-uRipple.z * 1.6) * step(0.0, uRipple.z);
            float ring = smoothstep(0.03, 0.0, abs(rd - uRipple.z * 0.55)) * exp(-uRipple.z * 2.0) * step(0.0, uRipple.z);
            vec2 uv = pUv + normalize(rp + 1e-5) * wave * 0.012;
            // Slow zoom / pan inside the frame
            uv = (uv - 0.5) / uZoom + 0.5 + uPan;
            vec3 photo = mix(texture2D(map, uv).rgb, texture2D(vmap, uv).rgb, uVideo);
            // Ink spreading from the centre, out of light
            float n = fbm(pUv * vec2(uAspect, 1.0) * 3.0 + uSeed);
            float d = length(p) / (0.5 * length(vec2(uAspect, 1.0)));
            float thr = d * 0.65 + n * 0.45;
            float ink = smoothstep(thr - 0.12, thr + 0.02, uReveal * 1.2);
            float inkEdge = smoothstep(thr - 0.2, thr - 0.04, uReveal * 1.2) - ink;
            // Rounded-box distance (picture units, height = 1)
            vec2 half_ = vec2(uAspect, 1.0) * 0.5;
            float r = 0.04;
            vec2 q = abs(p) - half_ + r;
            float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
            float inside = smoothstep(0.004, -0.004, sd);
            // A thin line of light around it, a soft halo outside
            float rim = smoothstep(0.012, 0.0, abs(sd)) ;
            float halo = exp(-max(sd, 0.0) * 22.0) * (1.0 - inside);
            vec3 col = mix(uRim * (0.12 + 0.18 * n) + uRim * inkEdge * 1.4, photo, ink);
            col *= 1.0 + uGlow * 0.12;
            col += uRim * ring * 0.5;
            float shimmer = 0.85 + 0.15 * sin(uSeed + atan(p.y, p.x) * 3.0 + uRipple.z * 0.0 + uZoom * 40.0);
            float lightA = (rim * (0.55 + uGlow * 0.6) * shimmer + halo * (0.22 + uGlow * 0.35)) * smoothstep(0.0, 0.5, uReveal + 0.2);
            col = mix(col, uRim * 1.4, clamp(lightA * (1.0 - inside * 0.4), 0.0, 1.0) * 0.8);
            float pa = inside * (0.35 + 0.65 * ink) * smoothstep(0.0, 0.35, uReveal + 0.15 * (1.0 - d));
            float a = clamp(pa + lightA, 0.0, 1.0) * uAlpha;
            gl_FragColor = vec4(col, a);
            #include <colorspace_fragment>
          }`,
      }),
    [texture, vid, seed, tint],
  )
  const MARGIN = 0.09 // glow margin around the picture (× height)
  mat.uniforms.uAspect.value = aspect
  mat.uniforms.uPad.value.set((aspect + MARGIN * 2) / aspect, 1 + MARGIN * 2)

  const tmp = useMemo(() => new THREE.Vector3(), [])
  const local = useMemo(() => new THREE.Vector3(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = film.time()
    const a = outExpo(span(t, start, inDur))
    const out = end != null ? inExpo(span(t, end - outDur, outDur)) : 0
    const g = group.current
    g.visible = a > 0.001 && out < 1
    const S = st.current
    if (!g.visible) {
      if (vid && !vid.el.paused) vid.el.pause()
      // start buffering a little before it arrives
      if (vid && t > start - 6 && vid.el.preload !== 'auto') vid.el.preload = 'auto'
      return
    }
    const time = state.clock.elapsedTime
    const life = span(t, start, (end ?? start + 20) - start)
    const dir = seed % 2 ? 1 : -1

    // Where it lives: slowly orbiting, bobbing
    S.angle += orbit * dir * dt
    pos.copy(around(S.angle, dist, y + Math.sin(time * 0.6 + seed) * 0.05))

    // Arrival: from further out, higher, and off to the side, on a curve
    const from = around(S.angle + 28 * dir, dist + 3.2, y + 1.1)
    pos.lerpVectors(from, pos, a)
    pos.y += Math.sin(a * Math.PI) * 0.25

    // She looks at it → it comes to her and glows
    const looking = a > 0.6 && out === 0 ? Math.max(gaze(pos, 18), S.held) : 0
    S.pull += (looking - S.pull) * (1 - Math.exp(-dt * (looking > S.pull ? 2.2 : 1.2)))
    tmp.subVectors(input.head, pos).setY(0).normalize()
    pos.addScaledVector(tmp, S.pull * 0.45 - out * 1.4)
    pos.y += out * 0.25

    // Held in her hand: follow the fingertip; let go → float back to its place
    if (S.grab && (!S.grab.pinching || !S.grab.active)) {
      S.grab.grabbing = null
      S.grab = null
    }
    if (S.grab) S.hold.copy(S.grab.tip).add(S.offset)
    S.held += ((S.grab ? 1 : 0) - S.held) * (1 - Math.exp(-dt * (S.grab ? 14 : 2.5)))
    pos.lerp(S.hold, S.held)

    g.position.copy(pos)
    g.lookAt(input.head)

    // Touch: fingertip on the photo → ripple + rock
    g.updateMatrixWorld()
    const w = height * aspect
    for (const h of input.hands) {
      if (!h.active) continue
      local.copy(h.tip)
      g.worldToLocal(local)
      const inside = Math.abs(local.x) < w / 2 && Math.abs(local.y) < height / 2
      // Pinch on it → pick it up
      if (h.justPinched && !h.grabbing && !S.grab && Math.abs(local.z) < 0.14 && inside) {
        S.grab = h
        h.grabbing = g
        S.offset.subVectors(g.position, h.tip).multiplyScalar(0.3)
        S.hold.copy(g.position)
      }
      if (Math.abs(local.z) < 0.07 && inside) {
        const r = mat.uniforms.uRipple.value
        if (r.z > 0.5 || r.z < 0) {
          r.set(local.x / w + 0.5, local.y / height + 0.5, 0)
          S.rockV += (local.x > 0 ? -1 : 1) * 1.8 + h.vel.x * 0.5
        }
      }
    }
    mat.uniforms.uRipple.value.z += dt
    // Spring for the rocking motion
    S.rockV += (-S.rock * 30 - S.rockV * 4) * dt
    S.rock += S.rockV * dt
    g.rotateZ(Math.sin(time * 0.5 + seed) * 0.03 + S.rock * 0.25)
    g.rotateY(S.rock * 0.3)

    const sc = (0.88 + 0.12 * a) * (1 + S.pull * 0.08) * (1 - S.held * 0.35)
    g.scale.setScalar(sc)

    // Inside the frame: slow zoom + pan
    mat.uniforms.uZoom.value = 1.0 + 0.07 * life
    mat.uniforms.uPan.value.set(Math.sin(seed) * 0.02 * life, Math.cos(seed) * 0.015 * life)
    mat.uniforms.uReveal.value = span(t, start + 0.15, inDur * 1.6)
    mat.uniforms.uAlpha.value = Math.min(a * 1.4, 1) * (1 - out)
    S.glow += (S.pull - S.glow) * (1 - Math.exp(-dt * 4))
    mat.uniforms.uGlow.value = S.glow

    // Video: a video memory plays while it's there; a photo's clip plays while she looks.
    // With sound, she hears it while she looks, and the song dips under it.
    if (vid) {
      if (vid.main) {
        // calm: a still until she looks at it, then it plays (and pauses again when she looks away)
        mat.uniforms.uVideo.value = 0
        const looking = S.pull > 0.45
        if (looking && vid.el.paused) vid.el.play().catch(() => {})
        if (!looking && !vid.el.paused && S.pull < 0.25) vid.el.pause()
      } else {
        const want = S.pull > 0.5
        if (want && vid.el.paused) vid.el.play().catch(() => {})
        mat.uniforms.uVideo.value = clamp01(mat.uniforms.uVideo.value + (want ? dt : -dt) * 1.5)
        if (!want && mat.uniforms.uVideo.value === 0 && !vid.el.paused) vid.el.pause()
      }
      if (sound) {
        const listen = S.pull > 0.55 && !vid.el.paused
        vid.el.muted = !listen
        vid.el.volume = clamp01(S.pull)
        if (listen && time - (S.ducked ?? -9) > 1) {
          S.ducked = time
          film.duck?.(0.3, 1.2)
        }
      }
    }
  })

  return (
    <group ref={group}>
      <mesh material={mat}>
        <planeGeometry args={[height * (aspect + MARGIN * 2), height * (1 + MARGIN * 2)]} />
      </mesh>
    </group>
  )
}
