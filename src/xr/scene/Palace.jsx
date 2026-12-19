import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { worldAlpha } from '../timeline'
import { input } from '../input'
import { clamp01, inCubic, inOutCubic, outCubic, outExpo, span } from '../ease'
import { LineArt } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import { useClip, clipMaterial, driveClip, STYLES } from './Clip'
import { CH, WIDE, ring, at, chandelierStrokes, chandelierLights } from './Hall'
import { director } from '../director'
import { sfx } from '../sfx'

/**
 * December, "dance with me". In four movements:
 *  1. The winter palace: the gazebo's lights fly up into a chandelier over
 *     the two of you, and a palace of ice draws itself all around: crystal
 *     columns, tall pointed windows laced with frost, a snowflake inlaid in
 *     the floor. Snow falls inside, and turns to light as it comes down.
 *  2. Portraits: your photos through the years hang between the columns in
 *     gold frames, one by one (and one of them moves: Jo dancing).
 *  3. Above the clouds: the walls melt away and the floor drifts up out of a
 *     sea of clouds, under the moon. You keep dancing on the snowflake.
 *  4. The sky: the vaulted ceiling opens like a flower, the chandelier's
 *     lights rise into the stars, and the stars become a rose (DoorStars).
 * Configure in film.js with `palace: { at, clouds, open }` (seconds in).
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const PR = 6.8 // the palace's radius
const COLS = 12
const TOP = 7.6 // where the columns end and the vault begins
const APEX = 11.5
const SNOW = 420

function palaceStrokes() {
  const cols = []
  const windows = []
  for (let i = 0; i < COLS; i++) {
    const a = (i / COLS) * Math.PI * 2
    // a column of three slender ice crystals, faceted, with spiky crowns
    for (const [da, dr, h] of [[-0.022, 0, TOP], [0.022, 0, TOP - 0.3], [0, -0.25, TOP + 0.5]]) {
      const aa = a + da
      const r = PR + dr
      const w = 0.09
      const base = [at(aa - w / r, r, 0), at(aa + w / r, r, 0)]
      cols.push([base[0], at(aa - w / r, r, h - 0.4), at(aa, r, h + 0.35), at(aa + w / r, r, h - 0.4), base[1]])
    }
    // frost spiralling up the column
    cols.push(Array.from({ length: 90 }, (_, k) => {
      const y = (k / 89) * (TOP - 0.4)
      const u = k * 0.42
      return at(a + (Math.cos(u) * 0.16) / PR, PR + Math.sin(u) * 0.16, y)
    }))
    // a tall pointed window between this column and the next, with tracery
    const b = ((i + 1) / COLS) * Math.PI * 2
    const m = (a + b) / 2
    const hw = 0.95 / PR
    const sill = 1.1
    const spring = 5.2
    const tip = 6.9
    const arc = (from, to) => new THREE.QuadraticBezierCurve3(at(from, PR, spring), at(from + (to - from) * 0.15, PR, tip - 0.15), at(m, PR, tip)).getPoints(14)
    windows.push([at(m - hw, PR, sill), at(m - hw, PR, spring), ...arc(m - hw, m + hw).slice(1)])
    windows.push([at(m + hw, PR, sill), at(m + hw, PR, spring), ...arc(m + hw, m - hw).slice(1)])
    windows.push([at(m - hw, PR, sill), at(m + hw, PR, sill)])
    windows.push([at(m, PR, sill), at(m, PR, spring + 0.4)]) // the mullion
    // a rose window in the point of the arch
    windows.push(Array.from({ length: 25 }, (_, k) => {
      const u = (k / 24) * Math.PI * 2
      return at(m + (Math.cos(u) * 0.38) / PR, PR, spring + 0.75 + Math.sin(u) * 0.38)
    }))
    // frost feathers growing up from the sill
    for (let f = 0; f < 3; f++) {
      const fx = m + ((f - 1) * 0.5) / PR
      windows.push([at(fx, PR - 0.02, sill), at(fx + 0.12 / PR, PR - 0.02, sill + 0.55 + f * 0.12), at(fx - 0.06 / PR, PR - 0.02, sill + 0.9 + f * 0.1)])
    }
  }
  // rings tying it together
  cols.push(ring(PR, 0.02), ring(PR, TOP - 0.2))
  return { cols, windows }
}

/** The vault's ribs, from the tops of the columns up to the apex. */
function vaultRibs() {
  const ribs = []
  for (let i = 0; i < COLS; i++) {
    const a = (i / COLS) * Math.PI * 2
    ribs.push({ a, pts: new THREE.QuadraticBezierCurve3(at(a, PR, TOP), at(a, PR * 0.85, APEX - 0.6), V(0, APEX, 0)).getPoints(30) })
  }
  return ribs
}

/** A great snowflake inlaid in the dance floor. */
function snowflake() {
  const S = []
  const y = 0.016
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    S.push([V(0, y, 0), at(a, 2.7, y)])
    for (const [d, l] of [[0.9, 0.55], [1.6, 0.45], [2.2, 0.3]]) {
      S.push([at(a, d, y), at(a + l / d, d + l * 0.8, y)], [at(a, d, y), at(a - l / d, d + l * 0.8, y)])
    }
  }
  S.push(ring(0.6, y, 36), ring(3.0, y), ring(3.25, y))
  return S
}

function goldFrame(w, h) {
  const S = []
  const rect = (x, y) => [V(-x, -y, 0), V(x, -y, 0), V(x, y, 0), V(-x, y, 0), V(-x, -y, 0)]
  S.push(rect(w / 2 + 0.05, h / 2 + 0.05), rect(w / 2 + 0.11, h / 2 + 0.11))
  // corner curls
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    S.push(Array.from({ length: 16 }, (_, i) => {
      const u = (i / 15) * Math.PI * 1.6
      const r = 0.05 + u * 0.012
      return V(sx * (w / 2 + 0.11) + Math.cos(u) * r * sx, sy * (h / 2 + 0.11) + Math.sin(u) * r * sy, 0)
    }))
  }
  // a little crest on top
  S.push(new THREE.QuadraticBezierCurve3(V(-0.16, h / 2 + 0.11, 0), V(0, h / 2 + 0.32, 0), V(0.16, h / 2 + 0.11, 0)).getPoints(14))
  return S
}

function cloudMaterial(layer) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uLayer: { value: layer } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uAlpha; uniform float uLayer;
      varying vec3 vWorld;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        vec2 q = vWorld.xz * (0.07 + uLayer * 0.03) + vec2(uTime * 0.012, uTime * 0.006) + uLayer * 7.0;
        float n = fbm(q + fbm(q * 1.7) * 0.6);
        float c = smoothstep(0.38, 0.78, n);
        float r = length(vWorld.xz);
        float fade = smoothstep(1.2, 5.0, r) * (1.0 - smoothstep(38.0, 58.0, r));
        // moonlit tops, rose and lavender in the hollows
        vec3 col = mix(vec3(0.42, 0.28, 0.55), vec3(1.0, 0.86, 0.95), smoothstep(0.5, 0.95, n));
        gl_FragColor = vec4(col * (0.75 + 0.25 * uLayer), c * fade * uAlpha * (0.8 - uLayer * 0.25));
        #include <colorspace_fragment>
      }`,
  })
}

const PORTRAIT_R = 4.6 // portraits float in front of the walls, one in each window bay
// in the order they appear: in front of you first, then out to the sides and behind
const BAYS = [15, -15, 45, -45, 75, -75, 105, -105, 135, -135, 165, -165]

/** A photo (or a clip: a portrait that moves) in a gold frame. */
function Portrait({ name, angle, film, start, end, lift }) {
  const vid = useClip(name)
  const mat = useMemo(() => (vid ? clipMaterial(vid.tex, STYLES.portrait) : null), [vid])
  const frameRef = useRef()
  const plane = useRef()
  const frame = useMemo(() => new LineArt(goldFrame(1, 1), { width: 0.012, color: '#ffd27a', glow: 1.3, minWidth: 0.003 }), [])
  const st = useRef({ aspect: 0 })
  useFrame((s, dt) => {
    if (!vid) return
    const t = film()
    const a = outCubic(span(t, start, 1.8)) * (1 - span(t, end - 1.5, 1.5)) * worldAlpha(t)
    const on = a > 0.001
    frameRef.current.visible = on
    driveClip(vid, t, start, end, on)
    if (!on) return
    // landscape pictures a little lower, portrait ones taller
    const A = vid.aspect
    const h = A > 1 ? 1.25 : 1.65
    if (st.current.aspect !== A) {
      st.current.aspect = A
      frame.setStrokes(goldFrame(h * A, h))
    }
    plane.current.scale.set(h * A, h, 1)
    const up = inCubic(span(t, lift, 4.5))
    const p = at(THREE.MathUtils.degToRad(angle), PORTRAIT_R + up * 2, 2.2 + up * 5 + Math.sin(s.clock.elapsedTime * 0.5 + angle) * 0.03)
    frameRef.current.position.copy(p)
    frameRef.current.lookAt(0, p.y, 0)
    mat.uniforms.uAspect.value = A
    mat.uniforms.uReveal.value = span(t, start, 2.4)
    mat.uniforms.uAlpha.value = a * 0.97
    mat.uniforms.uTime.value += dt
    frame.alpha = a
    frame.draw = outExpo(span(t, start - 0.3, 2))
    frame.tick(dt)
  })
  if (!vid) return null
  return (
    <group ref={frameRef} visible={false}>
      <mesh ref={plane} material={mat} renderOrder={35}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <primitive object={frame} />
    </group>
  )
}

export default function Palace({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const cfg = scene.palace ?? {}
  const S0 = scene.start
  const startAt = S0 + (cfg.at ?? 6.5)
  const cloudsAt = S0 + (cfg.clouds ?? 15.2)
  const openAt = S0 + (cfg.open ?? 18.4)
  const endAt = S0 + scene.length
  const film = () => clock.time()
  const group = useRef()
  const chand = useRef()

  const strokes = useMemo(palaceStrokes, [])
  const cols = useMemo(() => new LineArt(strokes.cols, { width: 0.02, color: '#d6efff', glow: 1.15 }), [strokes])
  const wins = useMemo(() => new LineArt(strokes.windows, { width: 0.014, color: '#e8f4ff', glow: 1 }), [strokes])
  const refl = useMemo(
    () =>
      [cols, wins].map((art) => {
        const m = new THREE.Mesh(art.geometry, art.material.clone())
        m.scale.y = -1
        m.frustumCulled = false
        m.renderOrder = 39
        return { art, m }
      }),
    [cols, wins],
  )
  const ribs = useMemo(vaultRibs, [])
  const ribPts = useMemo(() => ribs.map((r) => r.pts.map((p) => p.clone())), [ribs])
  const vault = useMemo(() => new LineArt(ribPts, { width: 0.02, color: '#e4f2ff', glow: 1.1 }), [ribPts])
  const floorArt = useMemo(() => new LineArt(snowflake(), { width: 0.03, color: '#ffe6c4', glow: 1.2 }), [])

  // the chandelier (from the gazebo's lights)
  const frame = useMemo(() => new LineArt(chandelierStrokes(), { width: 0.008, color: '#ffe6c0', glow: 1.5, minWidth: 0.004 }), [])
  const lights = useMemo(() => chandelierLights(), [])
  const from = useMemo(() => lights.map(() => at(Math.random() * Math.PI * 2, 0.6 + Math.random() * 2, 2.6)), [lights])
  const sky = useMemo(() => lights.map(() => at(Math.random() * Math.PI * 2, 8 + Math.random() * 20, 9 + Math.random() * 14)), [lights])
  const lGeo = useMemo(() => glowGeometry(lights.length), [lights])
  const lMat = useMemo(() => glowMaterial('#ffe3a8', '#ffffff'), [])

  // snow inside, turning to light as it falls
  const flakes = useMemo(() => Array.from({ length: SNOW }, () => ({ p: V((Math.random() - 0.5) * 12, Math.random() * 9, (Math.random() - 0.5) * 12), fall: 0.25 + Math.random() * 0.3, sway: Math.random() * 6.28 })), [])
  const sGeo = useMemo(() => glowGeometry(SNOW), [])
  const sMat = useMemo(() => glowMaterial('#eaf4ff', '#ffd27a', { soft: true }), [])

  // the sea of clouds and the moon
  const clouds = useMemo(() => [cloudMaterial(0), cloudMaterial(1)], [])
  const cloudMesh = useRef([])
  const moonGeo = useMemo(() => glowGeometry(2), [])
  const moonMat = useMemo(() => glowMaterial('#fff6e8', '#ffd9ef', { soft: true }), [])
  const moonAt = useMemo(() => at(THREE.MathUtils.degToRad(128), 30, 13), [])

  const portraits = useMemo(
    () => (scene.portraits ?? []).slice(0, BAYS.length).map((name, i) => ({ name, angle: BAYS[i], start: startAt + 1.6 + i * 0.55 })),
    [scene, startAt],
  )

  const st = useRef({ cues: {} })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const world = worldAlpha(t)
    const on = t > startAt - 0.3 && t < endAt + 3
    group.current.visible = on
    const St = st.current
    if (t < startAt) St.cues = {}
    // the world beneath: the floor gives way to clouds, the stars grow bright
    const cloudK = inOutCubic(span(t, cloudsAt, 4.5))
    director.floorFade = on ? cloudK : 0
    director.starBoost = on ? outCubic(span(t, openAt, 4)) : 0
    if (!on) return
    const time = s.clock.elapsedTime
    const beat = clock.music.beat
    const cue = (name, when, fn) => t >= when && !St.cues[name] && ((St.cues[name] = true), fn())
    const centre = V(0, CH, 0)
    cue('lift', startAt, () => (sfx.whoosh?.(centre), sfx.chime?.(centre)))
    cue('lit', startAt + 4, () => sfx.sparkle?.(centre, 6))
    cue('clouds', cloudsAt, () => sfx.whoosh?.(V(0, -1, 0)))
    cue('open', openAt, () => (sfx.chime?.(V(0, APEX, 0)), sfx.burst?.(V(0, 8, -4))))

    // 1. the palace draws itself, then melts away as the clouds come
    const melt = inCubic(span(t, cloudsAt - 0.4, 3.4))
    cols.draw = outCubic(span(t, startAt + 0.3, 6)) * (1 - melt)
    wins.draw = outCubic(span(t, startAt + 1.6, 6)) * (1 - melt)
    cols.alpha = wins.alpha = world * 0.85 * (1 - span(t, cloudsAt + 2.4, 1))
    cols.material.uniforms.uGlow.value = 1.15 + beat * 0.35
    cols.tick(dt)
    wins.tick(dt)
    refl.forEach(({ art, m }) => {
      m.visible = art.visible
      const u = m.material.uniforms
      u.uDraw.value = art.material.uniforms.uDraw.value
      u.uAlpha.value = art.material.uniforms.uAlpha.value * 0.25 * (1 - cloudK)
      u.uTime.value = art.material.uniforms.uTime.value
    })

    // the vault: drawn with the palace, then it opens like a flower and falls away
    const open = inOutCubic(span(t, openAt, 3.2))
    ribs.forEach((r, i) => {
      const axis = V(Math.cos(r.a), 0, Math.sin(r.a)) // tangent to the circle at the rib's foot
      const base = at(r.a, PR, TOP)
      const q = new THREE.Quaternion().setFromAxisAngle(axis, open * 1.9)
      r.pts.forEach((p, k) => ribPts[i][k].copy(p).sub(base).applyQuaternion(q).add(base).multiplyScalar(1 + open * 0.35))
    })
    vault.setStrokes(ribPts)
    vault.draw = outCubic(span(t, startAt + 3, 5))
    vault.alpha = world * 0.8 * (1 - span(t, openAt + 1.6, 1.8))
    vault.tick(dt)

    // the snowflake in the floor stays with you all the way up
    floorArt.draw = outExpo(span(t, startAt + 0.2, 3))
    floorArt.alpha = world * (0.75 + beat * 0.2) * (1 - span(t, endAt - 1.2, 1.2))
    floorArt.material.uniforms.uGlow.value = 1.2 + cloudK * 0.4
    floorArt.tick(dt)

    // 2. the chandelier: the gazebo's lights fly up into it; at the end they rise into the stars
    chand.current.rotation.y += dt * 0.08
    frame.draw = outCubic(span(t, startAt + 3.4, 2.2))
    frame.alpha = world * (1 - span(t, openAt + 0.3, 1.5))
    frame.material.uniforms.uGlow.value = 1.5 + beat * 0.5
    frame.tick(dt)
    const lp = lGeo.attributes.position.array
    const lb = lGeo.attributes.aBright.array
    const ls = lGeo.attributes.aSize.array
    const rot = chand.current.rotation.y
    const c = Math.cos(rot)
    const sn = Math.sin(rot)
    lights.forEach((L, i) => {
      const k = outExpo(span(t, startAt + (i % 16) * 0.12, 3.6))
      const tgt = V((L.p.x * c + L.p.z * sn) * WIDE, L.p.y, (-L.p.x * sn + L.p.z * c) * WIDE)
      if (L.kind === 'crystal') tgt.y += Math.sin(time * 1.3 + i) * 0.01
      const p = from[i].clone().lerp(tgt, k)
      const curl = Math.sin(k * Math.PI) * 0.6
      p.x += Math.cos(i + k * 4) * curl
      p.z += Math.sin(i + k * 4) * curl
      // into the stars
      const rise = inOutCubic(span(t, openAt + 0.2 + (i % 12) * 0.12, 4))
      p.lerp(sky[i], rise)
      lp.set([p.x, p.y, p.z], i * 3)
      const twinkle = L.kind === 'crystal' ? 0.6 + 0.4 * Math.pow(Math.max(0, Math.sin(time * 2.2 + i * 1.7)), 6) + beat * 0.4 : 0.9 + 0.1 * Math.sin(time * 9 + i)
      const halo = L.kind === 'halo' ? 1 - rise : 1
      lb[i] = world * (L.kind === 'finial' ? 1.8 : L.kind === 'halo' ? 0.28 + beat * 0.12 : twinkle * 1.4) * clamp01(k * 3) * halo * (1 - span(t, openAt + 5, 3) * 0.6)
      ls[i] = (L.kind === 'candle' ? 0.085 : L.kind === 'finial' ? 0.12 : L.kind === 'halo' ? 2.4 : 0.05) * (1 + rise * 4)
    })
    lGeo.attributes.position.needsUpdate = true
    lGeo.attributes.aBright.needsUpdate = true
    lGeo.attributes.aSize.needsUpdate = true
    const px = gl.getDrawingBufferSize(buf).y * 1.1
    lMat.uniforms.uScale.value = px
    lMat.uniforms.uAlpha.value = 1
    if (t > startAt + 4 && t < cloudsAt && time - (St.tinkle ?? 0) > 4.5) (St.tinkle = time), sfx.sparkle?.(centre, 3)

    // snow falls inside the palace and turns to light as it comes down
    sMat.uniforms.uScale.value = px
    sMat.uniforms.uAlpha.value = world * span(t, startAt + 1, 2) * (1 - span(t, openAt + 2, 2))
    const sp = sGeo.attributes.position.array
    const sb = sGeo.attributes.aBright.array
    const ss = sGeo.attributes.aSize.array
    const sh = sGeo.attributes.aHue.array
    flakes.forEach((f, i) => {
      f.p.y -= f.fall * dt
      f.p.x += Math.sin(time * 0.6 + f.sway) * 0.1 * dt
      if (f.p.y < 0.05) f.p.set((Math.random() - 0.5) * 12, 8.5 + Math.random(), (Math.random() - 0.5) * 12)
      const warm = 1 - clamp01((f.p.y - 0.4) / 2.4)
      sp.set([f.p.x, f.p.y, f.p.z], i * 3)
      sh[i] = warm
      sb[i] = 0.45 + warm * 0.9
      ss[i] = 0.035 + warm * 0.03
    })
    sGeo.attributes.position.needsUpdate = true
    sGeo.attributes.aBright.needsUpdate = true
    sGeo.attributes.aSize.needsUpdate = true
    sGeo.attributes.aHue.needsUpdate = true

    // 3. the clouds: they sink away below, as if you're rising
    clouds.forEach((m, i) => {
      m.uniforms.uTime.value += dt
      m.uniforms.uAlpha.value = world * cloudK * (1 - span(t, endAt - 0.5, 2.5))
      const mesh = cloudMesh.current[i]
      if (mesh) mesh.position.y = -0.4 - i * 1.6 - cloudK * (3.5 + i * 2.5) - span(t, cloudsAt + 4.5, 12) * 1.5
    })
    moonMat.uniforms.uScale.value = px
    moonMat.uniforms.uAlpha.value = world * cloudK
    const mp = moonGeo.attributes.position.array
    mp.set(moonAt.toArray(), 0)
    mp.set(moonAt.toArray(), 3)
    moonGeo.attributes.aBright.array.set([1.3, 0.35])
    moonGeo.attributes.aSize.array.set([2.6, 14])
    moonGeo.attributes.position.needsUpdate = true
    moonGeo.attributes.aBright.needsUpdate = true
    moonGeo.attributes.aSize.needsUpdate = true
  })

  return (
    <group ref={group} visible={false}>
      <primitive object={cols} />
      <primitive object={wins} />
      {refl.map(({ m }, i) => (
        <primitive key={i} object={m} />
      ))}
      <primitive object={vault} />
      <primitive object={floorArt} />
      <group ref={chand} scale={[WIDE, 1, WIDE]}>
        <primitive object={frame} />
      </group>
      <points geometry={lGeo} material={lMat} frustumCulled={false} renderOrder={66} />
      <points geometry={sGeo} material={sMat} frustumCulled={false} renderOrder={32} />
      {clouds.map((m, i) => (
        <mesh key={i} ref={(el) => (cloudMesh.current[i] = el)} material={m} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-7 - i}>
          <circleGeometry args={[60, 64]} />
        </mesh>
      ))}
      <points geometry={moonGeo} material={moonMat} frustumCulled={false} renderOrder={-6} />
      {portraits.map((p, i) => (
        <Portrait key={i} name={p.name} angle={p.angle} film={film} start={p.start} end={cloudsAt + 4} lift={cloudsAt} />
      ))}
    </group>
  )
}
