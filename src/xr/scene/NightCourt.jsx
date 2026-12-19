import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { envelope, worldAlpha, TIMELINE } from '../timeline'
import { clamp01, inCubic, outCubic, outExpo, span } from '../ease'
import { LineArt, curve, ellipse } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { ClipSurface } from './Clip'
import { sfx } from '../sfx'

/**
 * Calgary, April 28 → 30.
 *  1. The Peace Bridge: its red lattice draws itself around her, a tube of
 *     light she stands inside.
 *  2. Night: the lattice lets go and the night court lights up instead:
 *     the lines of the court glow at her feet, the hoop, the graffiti wall,
 *     string lights blinking on overhead one by one.
 *  3. Two scooters streak round her, one pink, one blue (your ride at midnight).
 *  4. The scoreboard: 11:59… 12:00. April 30. Her candles appear (Moments.jsx).
 *  5. Near the end, the court remembers: your clip of that night surfaces on
 *     the court in front of her.
 * Configure in film.js with `court: { at, midnight }` (seconds in).
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const BASKET = V(0, 3.05, -6.0)

function bridgeStrokes() {
  const S = []
  const N = 9
  const Z0 = 16
  const Z1 = -18
  const strand = (k, hand) => {
    let cur = []
    for (let z = Z0; z >= Z1; z -= 0.25) {
      const phi = (k / N) * Math.PI * 2 + hand * z * 0.42
      const y = 1.45 + Math.sin(phi) * 2.35
      const x = Math.cos(phi) * 2.7
      if (y < 0.02) {
        if (cur.length > 1) S.push(cur)
        cur = []
        continue
      }
      cur.push(V(x, y, z))
    }
    if (cur.length > 1) S.push(cur)
  }
  for (let k = 0; k < N; k++) strand(k, 1), strand(k, -1)
  // the deck's edges and the handrails
  for (const x of [-1.9, 1.9]) S.push([V(x, 0.02, Z0), V(x, 0.02, Z1)], [V(x * 1.02, 1.05, Z0), V(x * 1.02, 1.05, Z1)])
  return S
}

function courtStrokes() {
  const S = []
  const y = 0.015
  const rect = (x0, z0, x1, z1) => [V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), V(x0, y, z0)]
  const arc = (cx, cz, r, a0, a1, n = 48) => Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return V(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r)
  })
  S.push(rect(-7.5, 7.2, 7.5, -7.6)) // the court
  S.push([V(-7.5, y, 6.4), V(7.5, y, 6.4)]) // half court
  S.push(arc(0, 6.4, 1.8, Math.PI / 2, Math.PI * 1.5)) // centre circle (her half)
  S.push(rect(-2.45, -7.6, 2.45, -1.8)) // the key
  S.push(arc(0, -1.8, 1.8, -Math.PI / 2, Math.PI / 2)) // free throw circle
  // the three-point line
  const r3 = 6.75
  const a3 = Math.asin(6.6 / r3)
  S.push([V(-6.6, y, -7.6), V(-6.6, y, BASKET.z + Math.cos(a3) * r3)])
  S.push(arc(BASKET.x, BASKET.z, r3, -a3, a3, 64))
  S.push([V(6.6, y, BASKET.z + Math.cos(a3) * r3), V(6.6, y, -7.6)])
  return S
}

function hoopStrokes() {
  const S = []
  const bz = -6.4
  S.push([V(-0.9, 2.9, bz), V(0.9, 2.9, bz), V(0.9, 3.95, bz), V(-0.9, 3.95, bz), V(-0.9, 2.9, bz)]) // backboard
  S.push([V(-0.3, 3.05, bz), V(0.3, 3.05, bz), V(0.3, 3.5, bz), V(-0.3, 3.5, bz), V(-0.3, 3.05, bz)])
  const rim = ellipse(0, 0, 0.23, 0.23, 28).map((p) => V(p.x, 3.05, BASKET.z + p.y))
  S.push(rim)
  // the net
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    S.push([V(Math.cos(a) * 0.23, 3.05, BASKET.z + Math.sin(a) * 0.23), V(Math.cos(a + 0.5) * 0.13, 2.62, BASKET.z + Math.sin(a + 0.5) * 0.13)])
  }
  S.push(ellipse(0, 0, 0.13, 0.13, 20).map((p) => V(p.x, 2.62, BASKET.z + p.y)))
  // the pole and its arm
  S.push([V(0, 0, -7.9), V(0, 3.4, -7.9), V(0, 3.4, bz)])
  // the fence behind, with the city's towers peeking over
  const fz = -9.2
  S.push([V(-8.5, 0, fz), V(8.5, 0, fz)], [V(-8.5, 3.2, fz), V(8.5, 3.2, fz)])
  for (let x = -8.5; x <= 8.5; x += 1.7) S.push([V(x, 0, fz), V(x, 3.2, fz)])
  // the light poles that carry the strings
  for (const z of [6, 1.5, -3, -7.5]) for (const x of [-7.9, 7.9]) S.push([V(x, 0, z), V(x, 5.4, z)])
  return S
}

/** Bubbly neon tags on the fence: loops and swooshes. */
function graffiti(seed) {
  let s = seed
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const S = []
  for (let k = 0; k < 6; k++) {
    const x0 = -7.4 + k * 2.6 + r() * 0.6
    const y0 = 0.7 + r() * 1.4
    const pts = []
    for (let i = 0; i <= 5; i++) pts.push([x0 + i * 0.32 + r() * 0.1, y0 + (i % 2 ? 0.55 : -0.2) * (0.6 + r() * 0.6)])
    pts.push([x0 + 2.0, y0 + 0.15])
    S.push(curve(pts, 50).map((p) => V(p.x, p.y, -9.15)))
    if (r() < 0.6) S.push(ellipse(x0 + 0.9 + r() * 0.6, y0 + 0.9, 0.22, 0.32, 24).map((p) => V(p.x, p.y, -9.15)))
  }
  return S
}

/** String lights zig-zagging across the court between the poles. */
function stringBulbs() {
  const out = []
  const poles = [6, 1.5, -3, -7.5]
  for (let i = 0; i < poles.length - 1; i++) {
    for (const [za, zb, sa] of [[poles[i], poles[i + 1], -1], [poles[i], poles[i + 1], 1]]) {
      const a = V(7.9 * sa, 5.3, za)
      const b = V(-7.9 * sa, 5.3, zb)
      const n = 26
      for (let k = 1; k < n; k++) {
        const u = k / n
        const p = a.clone().lerp(b, u)
        p.y -= Math.sin(u * Math.PI) * 0.9
        out.push({ p, order: i * 2 + u })
      }
    }
  }
  return out
}

export default function NightCourt({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const cfg = scene.court ?? {}
  const S0 = scene.start
  const courtAt = S0 + (cfg.at ?? 5.5)
  const midnight = S0 + (cfg.midnight ?? 9.2)
  const next = TIMELINE[scene.index + 1]

  const bridge = useMemo(() => new LineArt(bridgeStrokes(), { width: 0.03, color: '#ff5a72', glow: 1.15 }), [])
  const court = useMemo(() => new LineArt(courtStrokes(), { width: 0.035, color: '#ffe2b8', glow: 1 }), [])
  const hoop = useMemo(() => new LineArt(hoopStrokes(), { width: 0.022, color: '#ffd6a8', glow: 1.1 }), [])
  const tags = useMemo(
    () => [
      new LineArt(graffiti(11), { width: 0.05, color: '#5ff3ff', glow: 1.4 }),
      new LineArt(graffiti(29), { width: 0.05, color: '#ff5fd2', glow: 1.4 }),
      new LineArt(graffiti(47), { width: 0.04, color: '#ffe45f', glow: 1.3 }),
    ],
    [],
  )
  const refl = useMemo(
    () =>
      [bridge, hoop, ...tags].map((art) => {
        const m = new THREE.Mesh(art.geometry, art.material.clone())
        m.scale.y = -1
        m.frustumCulled = false
        m.renderOrder = 39
        return { art, m }
      }),
    [bridge, hoop, tags],
  )

  const bulbs = useMemo(stringBulbs, [])
  const bulbGeo = useMemo(() => {
    const g = glowGeometry(bulbs.length)
    bulbs.forEach((b, i) => g.attributes.position.array.set([b.p.x, b.p.y, b.p.z], i * 3))
    return g
  }, [bulbs])
  const bulbMat = useMemo(() => glowMaterial('#fff0cf', '#ffc874'), [])
  const wireArt = useMemo(() => {
    const poles = [6, 1.5, -3, -7.5]
    const S = []
    for (let i = 0; i < poles.length - 1; i++)
      for (const sa of [-1, 1]) {
        const a = V(7.9 * sa, 5.3, poles[i])
        const b = V(-7.9 * sa, 5.3, poles[i + 1])
        S.push(Array.from({ length: 27 }, (_, k) => a.clone().lerp(b, k / 26).setY(5.3 - Math.sin((k / 26) * Math.PI) * 0.9)))
      }
    return new LineArt(S, { width: 0.006, color: '#ffe8c8', glow: 0.6, minWidth: 0.003 })
  }, [])

  // two scooters: light trails that streak round her
  const TRAIL = 46
  const scooters = useMemo(
    () =>
      [
        { color: '#ff7fb6', at: courtAt + 1.6, r: 3.2, y: 0.95, dir: 1, a0: -2.4 },
        { color: '#7fe6ff', at: courtAt + 2.15, r: 3.9, y: 0.85, dir: 1, a0: -2.6 },
      ].map((sc) => ({ ...sc, art: new LineArt([Array.from({ length: TRAIL }, () => V(0, -5, 0))], { width: 0.05, color: sc.color, glow: 1.6 }), whooshed: false })),
    [courtAt],
  )
  const trailPts = useMemo(() => Array.from({ length: TRAIL }, () => V(0, 0, 0)), [])

  const st = useRef({ cues: {} })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const lt = t - S0
    const world = worldAlpha(t)
    const a = envelope(lt, scene.length, scene.cut ? 0.9 : 2.5, next?.cut ? 1.3 : 2.5) * world
    const time = s.clock.elapsedTime
    const beat = clock.music.beat
    const St = st.current
    if (lt < 0) St.cues = {}
    const cue = (name, when, fn) => t >= when && t < when + 1 && !St.cues[name] && ((St.cues[name] = true), fn())

    // 1. the bridge: draws on, then lets go as night falls
    const bridgeOut = inCubic(span(t, courtAt - 0.6, 2.4))
    bridge.draw = outCubic(span(lt, 0.5, 3.4)) * (1 - bridgeOut)
    bridge.alpha = a * (1 - span(t, courtAt + 1.4, 0.8))
    bridge.material.uniforms.uGlow.value = 1.15 + beat * 0.3
    bridge.tick(dt)

    // 2. the court, the hoop, the tags
    court.draw = outExpo(span(t, courtAt, 2.6))
    court.alpha = a * 0.75
    court.tick(dt)
    hoop.draw = outCubic(span(t, courtAt + 0.5, 3))
    hoop.alpha = a * 0.9
    hoop.tick(dt)
    tags.forEach((g, i) => {
      g.draw = outCubic(span(t, courtAt + 1.2 + i * 0.5, 2.2))
      // neon flickers as it comes on
      const fl = t - courtAt - 1.2 - i * 0.5
      const flick = fl < 1.2 && fl > 0 ? (Math.sin(time * 60 + i) > 0 ? 1 : 0.3) : 1
      g.alpha = a * 0.85 * flick
      g.material.uniforms.uGlow.value = 1.4 + beat * 0.5
      g.tick(dt)
    })
    refl.forEach(({ art, m }) => {
      m.visible = art.visible
      const u = m.material.uniforms
      u.uDraw.value = art.material.uniforms.uDraw.value
      u.uAlpha.value = art.material.uniforms.uAlpha.value * 0.25
      u.uTime.value = art.material.uniforms.uTime.value
    })
    cue('night', courtAt, () => sfx.whoosh?.(V(0, 2, -3)))

    // string lights blink on one by one, then twinkle with the song
    bulbMat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    bulbMat.uniforms.uAlpha.value = a
    const br = bulbGeo.attributes.aBright.array
    const sz = bulbGeo.attributes.aSize.array
    bulbs.forEach((b, i) => {
      const on = span(t, courtAt + 0.4 + b.order * 0.55 + (i % 4) * 0.05, 0.12)
      br[i] = on * (0.9 + 0.2 * Math.sin(time * 2.2 + i * 1.3) + beat * 0.35)
      sz[i] = 0.09
    })
    bulbGeo.attributes.aBright.needsUpdate = true
    bulbGeo.attributes.aSize.needsUpdate = true
    wireArt.alpha = a * 0.5 * span(t, courtAt + 0.2, 1)
    wireArt.draw = 1
    wireArt.tick(dt)

    // 3. the scooters
    scooters.forEach((sc) => {
      const age = t - sc.at
      const on = age > 0 && age < 3.2
      sc.art.visible = on
      if (!on) {
        if (age < 0) sc.whooshed = false
        return
      }
      if (!sc.whooshed && age > 0.4) (sc.whooshed = true), sfx.whoosh?.(V(0, 1, -sc.r))
      // round her, three quarters of a lap in 1.8 s, then off into the night
      for (let k = 0; k < TRAIL; k++) {
        const u = Math.max(0, age - k * 0.012)
        const ang = sc.a0 + sc.dir * outCubic(clamp01(u / 1.8)) * Math.PI * 1.6
        const out = Math.max(0, u - 1.4) * 6
        trailPts[k].set(Math.sin(ang) * (sc.r + out), sc.y + Math.sin(u * 7) * 0.04, -Math.cos(ang) * (sc.r + out))
      }
      sc.art.setStrokes([trailPts])
      sc.art.alpha = a * (1 - span(age, 2.2, 1))
      sc.art.draw = 1
      sc.art.tick(dt)
    })

    // 4. midnight
    cue('twelve', midnight, () => (sfx.chime?.(V(0, 4.6, -8.8)), sfx.sparkle?.(V(0, 4.6, -8.8), 8)))
  })

  const board = [0, 4.75, -8.9]
  return (
    <>
      <primitive object={bridge} />
      <primitive object={court} />
      <primitive object={hoop} />
      {tags.map((g, i) => (
        <primitive key={i} object={g} />
      ))}
      {refl.map(({ m }, i) => (
        <primitive key={'r' + i} object={m} />
      ))}
      <primitive object={wireArt} />
      <points geometry={bulbGeo} material={bulbMat} frustumCulled={false} renderOrder={34} />
      {scooters.map((sc, i) => (
        <primitive key={'s' + i} object={sc.art} />
      ))}
      <AnimatedText font="title" size={0.62} color="#ffe9cf" position={board} start={midnight - 3.4} end={midnight + 0.25} inDur={1.2} outDur={0.3} spread={0.2}>
        11:59
      </AnimatedText>
      <AnimatedText font="title" size={0.72} color="#fff4e4" position={board} start={midnight} end={midnight + 3.4} inDur={0.5} outDur={1} spread={0.15}>
        12:00
      </AnimatedText>
      <AnimatedText font="title" size={0.55} maxWidth={8} color="#ffd0e0" position={board} start={midnight + 3} end={scene.start + scene.length - 0.6} inDur={1.6} spread={0.4}>
        April 30
      </AnimatedText>
      {scene.memory && (
        <ClipSurface
          name={scene.memory.video}
          start={S0 + scene.memory.at}
          end={S0 + scene.memory.until}
          position={[0, 0.22, -2.75]}
          rotation={[-Math.PI / 2 + 0.42, 0, 0]}
          height={1.1}
          style="court"
          opacity={0.88}
        />
      )}
    </>
  )
}
