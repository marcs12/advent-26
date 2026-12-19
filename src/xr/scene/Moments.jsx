import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, envelope, worldAlpha } from '../timeline'
import { input, gaze, nearestHand, around, heldOutHand } from '../input'
import { clamp01, inCubic, outBack, outCubic, outExpo, span } from '../ease'
import { glowGeometry, glowMaterial } from './glow'
import { LineArt } from './LineArt'
import { dotTexture as dotTex } from './dot'
import AnimatedText from './AnimatedText'
import { mic, readBreath, closeMic } from '../mic'
import { sfx } from '../sfx'
import Cake from './Cake'
import Garden from './Garden'
import Hall from './Hall'
import Comet from './Comet'
import Sakura from './Sakura'
import Court from './NightCourt'
import Lake from './LakeLouise'
import TrainStreet from './TrainStreet'
import Palace from './Palace'
import { Table } from './Chef'
import { director } from '../director'

/**
 * One small interactive moment per place. Every one of them reacts to her
 * hands (or where she looks), and every one plays out on its own if she
 * doesn't interact, so the film never waits.
 */
const MOMENTS = { snow: Snow, cake: Cake, garden: Garden, hall: Hall, palace: Palace, comet: Comet, sakura: Sakura, candles: Candles, canopy: Canopy, fireflies: Fireflies, lanterns: Lanterns, court: Court, lake: Lake, table: Table, trainstreet: TrainStreet }

export default function Moments() {
  return TIMELINE.filter((s) => s.moment).flatMap((s) =>
    [].concat(s.moment).map((name) => {
      const M = MOMENTS[name]
      return M ? <M key={s.index + name} scene={s} /> : null
    }),
  )
}


/** Scene presence (0..1): quick in/out at cuts, gentle otherwise, and gone when the world dissolves. */
function usePresence(scene) {
  const { clock } = useFilm()
  const next = TIMELINE[scene.index + 1]
  return () => {
    const t = clock.time()
    return envelope(t - scene.start, scene.length, scene.cut ? 1 : 3, next?.cut ? 1.3 : 3) * worldAlpha(t)
  }
}

function useScale(mat) {
  const { gl } = useThree()
  const v = useMemo(() => new THREE.Vector2(), [])
  return () => (mat.uniforms.uScale.value = gl.getDrawingBufferSize(v).y * 1.1)
}

const rand = (a, b) => a + Math.random() * (b - a)

/* ───────────── The Forks: snow that lands on her palm, glows, and melts into light ───────────── */
function Snow({ scene }) {
  const N = 700
  const presence = usePresence(scene)
  const geo = useMemo(() => glowGeometry(N), [])
  const mat = useMemo(() => glowMaterial('#ffffff', '#dfeaff', { soft: true }), [])
  const scale = useScale(mat)
  const flakes = useMemo(
    () =>
      Array.from({ length: N }, () => ({
        p: new THREE.Vector3(rand(-6, 6), rand(-0.5, 5), rand(-6, 6)),
        fall: rand(0.22, 0.45),
        sway: rand(0, 6.28),
        state: 0, // 0 falling, 1 resting on her hand
        rest: 0,
        off: new THREE.Vector3(),
        size: rand(0.012, 0.03),
      })),
    [],
  )
  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const a = presence()
    mat.uniforms.uAlpha.value = a
    if (a <= 0) return
    scale()
    const time = s.clock.elapsedTime
    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    flakes.forEach((f, i) => {
      if (f.state === 0) {
        f.p.y -= f.fall * dt
        f.p.x += Math.sin(time * 0.8 + f.sway) * 0.12 * dt
        f.p.z += Math.cos(time * 0.6 + f.sway) * 0.08 * dt
        // Lands on a palm it falls onto
        for (const h of input.hands) {
          if (!h.active) continue
          const dx = f.p.x - h.palm.x
          const dz = f.p.z - h.palm.z
          const dy = f.p.y - h.palm.y
          if (dy > 0 && dy < 0.06 && dx * dx + dz * dz < 0.12 * 0.12) {
            f.state = 1
            f.rest = 0
            f.off.set(dx, 0.02, dz)
            f.hand = h
          }
        }
        if (f.p.y < -0.5) f.p.set(input.head.x + rand(-6, 6), rand(3, 5), input.head.z + rand(-6, 6))
        br[i] = 0.55
        sz[i] = f.size
      } else {
        // Resting: glows warmer, then melts into a spark
        f.rest += dt
        f.p.copy(f.hand.palm).add(f.off)
        const melt = clamp01((f.rest - 1.1) / 0.6)
        br[i] = 0.8 + Math.sin(f.rest * 9) * 0.2 + melt * 1.5
        sz[i] = f.size * (1 + melt * 2.5)
        f.p.y += melt * 0.12
        if (f.rest > 1.7) {
          f.state = 0
          f.p.set(input.head.x + rand(-6, 6), rand(3, 5), input.head.z + rand(-6, 6))
        }
      }
      pos[i * 3] = f.p.x
      pos[i * 3 + 1] = f.p.y
      pos[i * 3 + 2] = f.p.z
    })
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={30} />
}

/* ───────────── Alberta (her birthday): candle flames — touch one, or look at it, and it rises into the sky as a star ───────────── */
// Candle timings (seconds into the scene)
const CANDLES = {
  light: 6, // they light one by one, in an arc in front of her
  gather: 8.2, // as "blow" appears they glide in close and form a ring
  ready: 11.4, // the ring is formed: now she can blow
  breeze: 20, // if she hasn't blown yet, a breeze does it
}

function Candles({ scene }) {
  const CANDLE = useMemo(() => ({ ...CANDLES, ...(scene.candles ?? {}) }), [scene])
  const { clock } = useFilm()
  const N = 12
  const WISP = 7 // motes in each flame's wisp of smoke
  const RING = 0.15 // the ring's radius, like candles round a cake
  const presence = usePresence(scene)
  const geo = useMemo(() => glowGeometry(N * (3 + WISP)), [])
  const mat = useMemo(() => glowMaterial('#ff9a2e', '#ffe6a8'), [])
  const scale = useScale(mat)
  const flames = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const arc = around(-48 + (96 * i) / (N - 1), 0.78, 1.12 + Math.sin(i * 1.7) * 0.04)
        return {
          arc,
          home: arc.clone(), // where the flame is right now (arc, then the ring)
          blow: 0, // how close to going out
          lean: 0,
          out: -1, // film time it went out
          outAt: null, // when it's due to go out (set by her puff)
          outPos: new THREE.Vector3(),
          outDir: new THREE.Vector3(),
          // where its wisp ends up: a star in the sky above (the wish)
          sky: around(-60 + (120 * i) / (N - 1) + rand(-6, 6), 14, 9 + rand(-2, 3)),
          flick: rand(0, 6.28),
        }
      }),
    [scene],
  )
  // the candles themselves (little sticks under each flame) and the ring they stand on
  const sticks = useMemo(
    () => new LineArt(flames.map(() => [new THREE.Vector3(), new THREE.Vector3(0, 0.01, 0)]), { width: 0.004, color: '#ffd6e2', glow: 0.9, minWidth: 0.0035 }),
    [flames],
  )
  const ringArt = useMemo(() => {
    const pts = Array.from({ length: 49 }, (_, k) => new THREE.Vector3(Math.cos((k / 48) * Math.PI * 2) * (RING + 0.025), 0, Math.sin((k / 48) * Math.PI * 2) * (RING + 0.025)))
    return new LineArt([pts], { width: 0.004, color: '#ffe6c8', glow: 1, minWidth: 0.0035 })
  }, [])
  // after the puff: little party flames that dance to the song
  const partyGeo = useMemo(() => glowGeometry(N * 2), [])
  const partyMat = useMemo(() => glowMaterial('#ff9ad5', '#a8ffe6'), [])
  const partyScale = useScale(partyMat)
  const textRef = useRef()
  const st = useRef({ duckAt: -9, closed: false, center: new THREE.Vector3(), toHer: new THREE.Vector3(), placed: false, spin: 0, spinVel: 0 })
  const tmpS = useMemo(() => [], [])
  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    // Listen all film long, so the mic knows the room (and the song) by the time she blows
    let breath = readBreath(dt)
    // after the candles, the mic is done
    if (!S.closed && t > scene.end + 2) {
      S.closed = true
      closeMic()
    }
    const a = presence()
    mat.uniforms.uAlpha.value = a
    if (a <= 0) {
      sticks.visible = ringArt.visible = false
      S.placed = false
      S.spin = S.spinVel = 0
      return
    }
    scale()
    const lt = t - scene.start
    const time = s.clock.elapsedTime

    // The ring: set once, close in front of her, a little below her chin
    if (!S.placed && lt > CANDLE.gather - 0.1) {
      const f = input.dir.clone().setY(0).normalize()
      S.center.copy(input.head).addScaledVector(f, 0.42)
      S.center.y = input.head.y - 0.24
      S.toHer.copy(f).negate()
      S.placed = true
    }
    const ringed = lt > CANDLE.ready
    // Leaning in close works if there's no mic; a breeze helps at the end
    if (!mic.on && !mic.key) breath = Math.max(breath, clamp01((0.36 - input.head.distanceTo(S.center)) / 0.12))
    if (lt > CANDLE.breeze) breath = Math.max(breath, 0.8)
    if (!ringed) breath = 0
    // A hand swept through the ring counts too
    for (const h of input.hands) if (ringed && h.active && h.tip.distanceTo(S.center) < RING + 0.06 && h.vel.length() > 0.3) breath = 1

    // One breath is enough: a short puff sets it all off. The ring whirls,
    // and the candles go out one after another as they come round to her.
    if (ringed && S.blownAt == null) {
      S.puff = (S.puff ?? 0) + breath * dt
      if (S.puff > 0.22) {
        S.blownAt = t
        director.puffAt = t // the cherry tree's petals answer her breath
        S.spinVel = 4.5
        // out in the order they pass in front of her, starting with the nearest
        const order = flames
          .map((f, i) => ({ f, d: ((((i / N) * Math.PI * 2 + S.spin) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) }))
          .sort((a, b) => (Math.PI * 2 - a.d) % (Math.PI * 2) - (Math.PI * 2 - b.d) % (Math.PI * 2))
        order.forEach(({ f }, k) => (f.outAt = t + 0.2 + k * 0.26))
      }
    }
    if (lt < CANDLE.gather && S.blownAt != null) director.puffAt = null
    if (lt < CANDLE.gather) (S.blownAt = null), (S.puff = 0), flames.forEach((f) => ((f.outAt = null), (f.out = -1), (f.kick = null), (f.leap = 0)))
    const lit = flames.filter((f) => f.out < 0).length
    // Once they're all out: they relight as party candles and dance to the song,
    // then leap up into the sky just before the next place
    const allOutAt = lit ? Infinity : Math.max(...flames.map((f) => f.out))
    const danceK = outCubic(span(t, allOutAt + 1.6, 1.2))
    const leapAt = scene.length - 3.6
    if (danceK > 0 && S.partyAt == null) S.partyAt = t
    if (lt < CANDLE.gather) S.partyAt = null
    S.spin += Math.sin(time * 0.9) * 0.35 * dt * danceK
    const beatPh = t * (89 / 60) * Math.PI * 2
    S.spinVel *= Math.exp(-dt * (lit ? 0.55 : 1.4))
    S.spin += S.spinVel * dt
    const baseAngle = Math.atan2(S.toHer.x, S.toHer.z)

    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    flames.forEach((f, i) => {
      const appear = outCubic(span(lt, CANDLE.light + i * 0.12, 1.2)) // flames light up one by one
      // where it sits on the ring, and how directly it faces her breath
      const ang = baseAngle + (i / N) * Math.PI * 2 + S.spin
      const facing = Math.max(0, Math.cos(ang - baseAngle)) ** 4
      tmpV.set(S.center.x + Math.sin(ang) * RING, S.center.y + 0.05, S.center.z + Math.cos(ang) * RING)
      // glide from the arc into the ring, on a gentle curve, one after another
      const g = inOutCubicLocal(span(lt, CANDLE.gather + i * 0.08, 2.2))
      f.home.lerpVectors(f.arc, tmpV, g)
      f.home.y += Math.sin(g * Math.PI) * 0.08
      if (danceK > 0) {
        // a wave of little hops running round the ring, two beats per lap
        const wave = Math.pow(Math.max(0, Math.sin(beatPh * 0.5 - (i / N) * Math.PI * 2)), 2)
        const kick = f.kick != null ? Math.sin(Math.PI * clamp01((t - f.kick) / 0.5)) * 0.06 : 0
        // then they leave the ring and dance round her in a little line, one
        // after another, weaving in and out, so she turns to follow them
        const paradeAt = allOutAt + 3.2
        const pk = inOutCubicLocal(span(t, paradeAt + i * 0.16, 2.4))
        if (pk > 0) {
          const lead = baseAngle + Math.PI + (t - paradeAt) * ((Math.PI * 2) / 11) * Math.min(1, (t - paradeAt) / 3 + 0.2)
          const phi = lead - i * 0.27
          const R = 0.85 + 0.12 * Math.sin(beatPh * 0.5 + i * 0.9)
          tmpW.set(input.head.x + Math.sin(phi) * R, input.head.y - 0.32 + 0.07 * Math.sin(phi * 2 + time), input.head.z + Math.cos(phi) * R)
          f.home.lerp(tmpW, pk)
        }
        f.home.y += (wave * 0.032 + kick) * danceK
        // touch one and it does a little jump
        const near = nearestHand(f.home, 0.07)
        if (near && (f.kick == null || t - f.kick > 0.6)) (f.kick = t), sfx.sparkle?.(f.home, 2)
        // the leap: up and away into the sky, one after another
        const leap = inCubic(span(lt, leapAt + i * 0.08, 1.8))
        if (leap > 0) {
          tmpW.subVectors(f.home, input.head).setY(0).normalize()
          f.home.addScaledVector(tmpW, leap * 1.6)
          f.home.y += leap * 2.6
        }
        f.leap = leap
      }
      if (f.out < 0) {
        // her breath makes the flames lean and flicker; the puff blows them out in turn
        f.lean += (Math.max(breath * (0.3 + facing), S.spinVel * 0.12) - f.lean) * (1 - Math.exp(-dt * 12))
        if (f.outAt != null && t >= f.outAt) {
          f.out = t
          f.outPos.copy(f.home)
          f.outDir.subVectors(f.home, S.center).setY(0).normalize()
          sfx.puff?.(f.home)
        }
      }
      // Lean away from her breath (and trail behind as the ring spins)
      tmpW.subVectors(f.home, input.head).setY(0).normalize().multiplyScalar(Math.min(1, f.lean) * 0.014)
      const flicker = 0.85 + 0.15 * Math.sin(time * 13 + f.flick) * Math.sin(time * 7.3 + f.flick * 2)
      const gust = 1 - Math.min(1, f.lean) * 0.35 * (0.5 + 0.5 * Math.sin(time * 41 + f.flick))
      const dying = f.out < 0 ? 1 : 1 - outExpo(span(t, f.out, 0.35))
      const bob = Math.sin(time * 2 + f.flick) * 0.003
      const closer = 1 - g * 0.35 // smaller halos up close
      const layers = [
        { dy: 0.005, b: 0.55, size: 0.16 * closer, bend: 0.3 },
        { dy: 0, b: 1.4, size: 0.04 * closer, bend: 0.5 },
        { dy: 0.018 + Math.sin(time * 11 + f.flick) * 0.003, b: 1.1, size: 0.02, bend: 1 },
      ]
      layers.forEach((L, layer) => {
        const j = i * (3 + WISP) + layer
        pos.set([f.home.x + tmpW.x * L.bend, f.home.y + bob + L.dy * (1 - Math.min(1, f.lean) * 0.5), f.home.z + tmpW.z * L.bend], j * 3)
        br[j] = appear * flicker * gust * L.b * dying
        sz[j] = L.size * (0.6 + 0.4 * dying)
      })
      // the stick under the flame
      tmpS[i] = tmpS[i] ?? [new THREE.Vector3(), new THREE.Vector3()]
      tmpS[i][0].set(f.home.x, f.home.y - 0.012, f.home.z)
      tmpS[i][1].set(f.home.x, f.home.y - 0.012 - 0.036 * g, f.home.z)
      // Its wisp: a curl of light rising from the wick, the head of it
      // carrying on up into the sky to become a star
      for (let w = 0; w < WISP; w++) {
        const j = i * (3 + WISP) + 3 + w
        if (f.out < 0) {
          br[j] = 0
          continue
        }
        const age = t - f.out - w * 0.12
        if (age < 0) {
          br[j] = 0
          continue
        }
        if (w === 0) {
          // the flame flies out from the ring, then rises up to its place in the sky
          const fly = outExpo(clamp01(age / 0.7))
          tmpV.copy(f.outPos).addScaledVector(f.outDir, 0.5 * fly)
          tmpV.y += 0.15 * fly
          const k = inCubic(span(age, 0.45, 5))
          const curl = 1 - k
          tmpW.lerpVectors(tmpV, f.sky, k)
          tmpW.x += Math.sin(age * 3 + f.flick) * 0.03 * curl
          pos.set([tmpW.x, tmpW.y, tmpW.z], j * 3)
          br[j] = 1.2
          sz[j] = 0.02 * (1 + k * 9)
        } else {
          const rise = age * 0.16
          pos.set([f.home.x + Math.sin(age * 4 + w + f.flick) * 0.015 * (1 + age), f.home.y + 0.03 + rise, f.home.z + Math.cos(age * 3.3 + w) * 0.01 * (1 + age)], j * 3)
          br[j] = Math.max(0, 0.6 - age * 0.35) * (1 - (w / WISP) * 0.5)
          sz[j] = 0.012 + age * 0.02
        }
      }
    })
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true

    // the sticks and the ring of light they stand on (it fades once they're all out)
    const holder = a * outCubic(span(lt, CANDLE.gather + 0.6, 1.2)) * (1 - span(lt, leapAt, 1.6))

    // the party flames on top of the dancing candles
    partyScale()
    partyMat.uniforms.uAlpha.value = a
    const pp = partyGeo.attributes.position.array
    const pb = partyGeo.attributes.aBright.array
    const ps = partyGeo.attributes.aSize.array
    flames.forEach((f, i) => {
      const flick = 0.85 + 0.15 * Math.sin(time * 15 + f.flick)
      const fade = danceK * (1 - clamp01(((f.leap ?? 0) - 0.6) / 0.4))
      pp.set([f.home.x, f.home.y + 0.004, f.home.z], i * 6)
      pp.set([f.home.x, f.home.y + 0.008, f.home.z], i * 6 + 3)
      pb[i * 2] = fade * 1.3 * flick
      pb[i * 2 + 1] = fade * 0.5
      ps[i * 2] = 0.026
      ps[i * 2 + 1] = 0.1
    })
    partyGeo.attributes.position.needsUpdate = true
    partyGeo.attributes.aBright.needsUpdate = true
    partyGeo.attributes.aSize.needsUpdate = true
    if (textRef.current) {
      textRef.current.position.set(S.center.x, S.center.y + 0.19, S.center.z)
      textRef.current.rotation.set(0, Math.atan2(input.head.x - S.center.x, input.head.z - S.center.z), 0)
    }
    sticks.visible = ringArt.visible = holder > 0.001
    sticks.setStrokes(tmpS)
    sticks.alpha = holder * 0.9
    sticks.draw = 1
    sticks.tick(dt)
    ringArt.position.set(S.center.x, S.center.y, S.center.z)
    ringArt.rotation.y = S.spin
    ringArt.alpha = holder * 0.7 * (1 - span(t, allOutAt + 3.2, 1.6))
    ringArt.draw = outExpo(span(lt, CANDLE.gather + 0.8, 1.6))
    ringArt.tick(dt)

    // While she makes her wish, the song steps back a little so she can blow
    if (lit && lt > CANDLE.light && lt < CANDLE.breeze + 3 && time - S.duckAt > 1) {
      S.duckAt = time
      clock.duck?.(0.55, 1.2)
    }
  })
  return (
    <>
      <points geometry={geo} material={mat} frustumCulled={false} renderOrder={31} />
      <primitive object={sticks} />
      <primitive object={ringArt} />
      <points geometry={partyGeo} material={partyMat} frustumCulled={false} renderOrder={33} />
      <group ref={textRef}>
        <AnimatedText font="italic" size={0.028} color="#fff1e0" position={[0, 0, 0]} start={() => (st.current.partyAt ?? Infinity) + 0.2} end={scene.start + scene.length - 3.2} inDur={1.6} spread={0.5} float={0.003}>
          happy birthday, Jo
        </AnimatedText>
      </group>
    </>
  )
}

const inOutCubicLocal = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

function Canopy({ scene }) {
  const { clock } = useFilm()
  const presence = usePresence(scene)
  const STRINGS = 10
  const PER = 22
  const PETALS = scene.petals === false ? 0 : 220
  const bulbs = useMemo(() => {
    const out = []
    const apex = new THREE.Vector3(0, 3.3, 0)
    for (let s = 0; s < STRINGS; s++) {
      const end = around((360 * s) / STRINGS, 3.4, 2.2)
      for (let k = 1; k <= PER; k++) {
        const u = k / PER
        const p = apex.clone().lerp(end, u)
        p.y -= Math.sin(u * Math.PI) * 0.45 // the drape
        out.push({ p, u, s })
      }
    }
    return out
  }, [])
  const bulbGeo = useMemo(() => {
    const g = glowGeometry(bulbs.length)
    bulbs.forEach((b, i) => g.attributes.position.array.set([b.p.x, b.p.y, b.p.z], i * 3))
    return g
  }, [bulbs])
  const bulbMat = useMemo(() => glowMaterial('#fff1d6', '#ffd58a'), [])
  const petalGeo = useMemo(() => glowGeometry(PETALS), [])
  const petalMat = useMemo(() => glowMaterial('#ffc2d1', '#ff8fab', { soft: true }), [])
  const s1 = useScale(bulbMat)
  const s2 = useScale(petalMat)
  const petals = useMemo(
    () =>
      Array.from({ length: PETALS }, () => ({
        p: new THREE.Vector3(rand(-4, 4), rand(0, 3.5), rand(-4, 4)),
        v: new THREE.Vector3(),
        sway: rand(0, 6.28),
      })),
    [],
  )
  useFrame((st, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const a = presence()
    bulbMat.uniforms.uAlpha.value = a
    petalMat.uniforms.uAlpha.value = a * 0.9
    if (a <= 0) return
    s1()
    s2()
    const lt = t - scene.start
    const time = st.clock.elapsedTime
    const m = clock.music
    // Bulbs light up from the centre outward, then twinkle with the song.
    // With clearAt (December), they let go of their strings, the outer ones
    // first, and float up and away to make room for the rose.
    const clearAt = scene.clearAt ?? Infinity
    const br = bulbGeo.attributes.aBright.array
    const sz = bulbGeo.attributes.aSize.array
    const bp = bulbGeo.attributes.position.array
    bulbs.forEach((b, i) => {
      const on = outExpo(span(lt, 0.6 + b.u * 2.2 + b.s * 0.05, 0.6))
      const k = span(lt, clearAt + (1 - b.u) * 1.6 + (i % 5) * 0.08, 4)
      const rise = inCubic(k)
      bp[i * 3] = b.p.x * (1 + rise * 0.6) + Math.sin(time * 1.3 + i) * 0.1 * k
      bp[i * 3 + 1] = b.p.y + rise * 7
      bp[i * 3 + 2] = b.p.z * (1 + rise * 0.6)
      br[i] = on * (1.0 + 0.25 * Math.sin(time * 2 + i) + m.beat * 0.5) * (1 - outCubic(span(k, 0.4, 0.6)))
      sz[i] = 0.07
    })
    if (lt > clearAt) bulbGeo.attributes.position.needsUpdate = true
    bulbGeo.attributes.aBright.needsUpdate = true
    bulbGeo.attributes.aSize.needsUpdate = true
    const petalsLeft = 1 - span(lt, clearAt, 3)
    // Petals drift down; her hand sweeps them along
    const pos = petalGeo.attributes.position.array
    const pb = petalGeo.attributes.aBright.array
    const ps = petalGeo.attributes.aSize.array
    petals.forEach((p, i) => {
      p.v.y += (-0.18 - p.v.y) * dt * 1.5
      p.v.x += (Math.sin(time * 0.9 + p.sway) * 0.2 - p.v.x) * dt * 1.2
      p.v.z += (Math.cos(time * 0.7 + p.sway) * 0.15 - p.v.z) * dt * 1.2
      for (const h of input.hands) {
        if (!h.active) continue
        const d = p.p.distanceTo(h.tip)
        if (d < 0.35) {
          const w = 1 - d / 0.35
          p.v.addScaledVector(h.vel, w * 0.6 * dt * 10)
          p.v.y += w * 0.4 * dt * 10 * 0.2
        }
      }
      p.p.addScaledVector(p.v, dt)
      if (p.p.y < -0.3) p.p.set(input.head.x + rand(-4, 4), 3.6, input.head.z + rand(-4, 4))
      pos.set([p.p.x, p.p.y, p.p.z], i * 3)
      pb[i] = 0.9 * petalsLeft
      ps[i] = 0.045
    })
    petalGeo.attributes.position.needsUpdate = true
    petalGeo.attributes.aBright.needsUpdate = true
    petalGeo.attributes.aSize.needsUpdate = true
  })
  return (
    <>
      <points geometry={bulbGeo} material={bulbMat} frustumCulled={false} renderOrder={31} />
      <points geometry={petalGeo} material={petalMat} frustumCulled={false} renderOrder={29} />
    </>
  )
}

/* ───────────── Vancouver, September: fireflies gather in her open hand (or into a heart, on their own) ───────────── */
function heartPoint(u, size, center) {
  const a = u * Math.PI * 2
  const x = 16 * Math.pow(Math.sin(a), 3)
  const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
  return new THREE.Vector3(center.x + (x / 17) * size, center.y + (y / 17) * size, center.z)
}
function Fireflies({ scene }) {
  const { clock } = useFilm()
  const N = 120
  const presence = usePresence(scene)
  const geo = useMemo(() => glowGeometry(N), [])
  const mat = useMemo(() => glowMaterial('#d8ff7a', '#ffe07a'), [])
  const scale = useScale(mat)
  const flies = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => ({
        p: around(rand(-180, 180), rand(1, 4), rand(0.4, 2.4)),
        v: new THREE.Vector3(),
        wander: rand(0, 100),
        blink: rand(0.6, 1.6),
        u: i / N,
        delay: rand(0, 1.2),
      })),
    [],
  )
  // Hold out your hand: they all come streaming in to her palm, swirl into a
  // ball, become a beating heart above her hand, and then it lifts away and
  // hangs in the sky in front of her. (No hand: it happens just in front of her.)
  const askAt = scene.start + (scene.hintAt ?? 7.6) - 1
  const fallbackAt = askAt + 3.5
  const liftBy = scene.start + Math.min(14, scene.length - 8.5)
  const st = useRef({ phase: 'wander', at: 0, hand: null, anchor: new THREE.Vector3(), sky: new THREE.Vector3(), from: new THREE.Vector3(), tinkle: 0 })
  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const S = st.current
    const a = presence()
    mat.uniforms.uAlpha.value = a
    if (a <= 0) {
      if (t < scene.start) S.phase = 'wander'
      return
    }
    scale()
    const time = s.clock.elapsedTime
    const go = (p) => ((S.phase = p), (S.at = t))

    if (S.phase === 'wander' && t > askAt) {
      const h = heldOutHand(0.25)
      if (h || t > fallbackAt) {
        S.hand = h
        if (!h) {
          const f = input.dir.clone().setY(0).normalize()
          S.anchor.copy(input.head).addScaledVector(f, 0.45)
          S.anchor.y = input.head.y - 0.25
        }
        go('gather')
      }
    }
    if ((S.phase === 'gather' || S.phase === 'heart') && S.hand?.active) S.anchor.lerp(tmpV.copy(S.hand.palm).setY(S.hand.palm.y + 0.08), 1 - Math.exp(-dt * 10))
    if (S.phase === 'gather' && t - S.at > 3.2) {
      sfx.chime?.(S.anchor)
      go('heart')
    }
    if (S.phase === 'heart' && (t - S.at > 3.6 || t > liftBy)) {
      S.from.copy(S.anchor)
      const f = input.dir.clone().setY(0).normalize()
      // (under the northern lights it rises high, into them)
      const high = scene.auroraAt != null
      S.sky.copy(input.head).addScaledVector(f, high ? 7 : 2.6)
      S.sky.y = input.head.y + (high ? 4.5 : 0.7)
      sfx.whoosh?.(S.anchor)
      go('lift')
    }

    // the heart's centre and size, and which way it faces (towards her)
    let center = S.anchor
    let size = 0.075
    if (S.phase === 'lift') {
      const k = inOutCubicLocal(clamp01((t - S.at) / 3.6))
      center = tmpW.lerpVectors(S.from, S.sky, k)
      center.y += Math.sin(k * Math.PI) * 0.25
      size = 0.075 + k * (scene.auroraAt != null ? 0.9 : 0.32)
    }
    const beat = clock.music.beat
    const faceX = input.head.x - center.x
    const faceZ = input.head.z - center.z
    const fl = Math.hypot(faceX, faceZ) || 1
    const rightX = faceZ / fl
    const rightZ = -faceX / fl

    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    let arrived = 0
    flies.forEach((f, i) => {
      const w = f.wander + time * 0.3
      const goal = f.p.clone().add(new THREE.Vector3(Math.sin(w * 1.3), Math.sin(w * 0.9) * 0.5, Math.cos(w * 1.1)).multiplyScalar(0.5))
      let pull = 0.4
      let glow = 0
      if (S.phase === 'gather' && t - S.at > f.delay) {
        // stream in and swirl round in a ball above her palm
        const k = time * 3 + f.u * 6.28
        const r = 0.05 + 0.03 * Math.sin(f.u * 40)
        goal.copy(S.anchor).add(new THREE.Vector3(Math.cos(k) * r, Math.sin(k * 1.7 + f.u * 9) * r, Math.sin(k) * r))
        pull = 6
        glow = 0.5
      } else if (S.phase === 'heart' || S.phase === 'lift') {
        // a heart, beating with the song
        const hp = heartPoint(f.u, 1, new THREE.Vector3(0, 0, 0))
        const sc = size * (1 + beat * 0.12)
        goal.set(center.x + rightX * hp.x * sc, center.y + hp.y * sc, center.z + rightZ * hp.x * sc)
        pull = S.phase === 'lift' ? 14 : 9
        glow = 0.8 + beat * 0.4
      }
      f.v.addScaledVector(goal.sub(f.p), pull * dt)
      f.v.multiplyScalar(Math.exp(-dt * (pull > 1 ? 5 : 2)))
      f.p.addScaledVector(f.v, dt)
      if (S.phase === 'gather' && f.p.distanceTo(S.anchor) < 0.12) arrived++
      pos.set([f.p.x, f.p.y, f.p.z], i * 3)
      // the firefly blink (they stop blinking and glow once they're together)
      const blink = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(time * f.blink * 3 + f.wander)), 3)
      br[i] = THREE.MathUtils.lerp(blink, 1, Math.min(1, glow)) + glow * 0.3
      sz[i] = S.phase === 'lift' ? 0.03 + size * 0.06 : glow ? 0.022 : 0.03
    })
    // a little tinkle as they arrive
    if (S.phase === 'gather' && arrived > S.tinkle + 12) (S.tinkle = arrived), sfx.sparkle?.(S.anchor, 2)
    if (S.phase !== 'gather') S.tinkle = 0
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={31} />
}

/* ───────────── Sa Pa: the lantern — it manifests, she holds it a moment, she lets it go ─────────────
 *  1. forming  sparks swirl in from around her and gather into a lantern
 *  2. offered  it floats in front of her: "hold here"
 *  3. held     it settles in her palm and glows warmer: "hold it close"
 *  4. release  after a breath: "now let it go" — lifting her hand, or moving it away, lets it go
 *  5. flying   it rises gently from her hand, and a sky of lanterns rises with it
 *  Fallbacks: if she never takes it, it rises by itself; if she never lets go, it slips free.
 */
function Lanterns({ scene }) {
  const { clock } = useFilm()
  const N = 90
  const SPARKS = 140
  const presence = usePresence(scene)
  const lantern = useRef()
  const glowRef = useRef()
  const [phase, setPhase] = useState({ name: 'waiting', at: 0 })
  const st = useRef({ phase: 'waiting', at: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), hand: null, released: -1, heldFor: 0 })
  const formAt = scene.start + (scene.lanternAt ?? 5)
  const offerAt = formAt + 2.6
  const home = useMemo(() => around(0, 0.55, 1.22), [])
  const geo = useMemo(() => glowGeometry(N), [])
  const mat = useMemo(() => glowMaterial('#ff9a3c', '#ffc46b', { soft: true }), [])
  const sparkGeo = useMemo(() => glowGeometry(SPARKS), [])
  const sparkMat = useMemo(() => glowMaterial('#ffd08a', '#ffb070'), [])
  const s1 = useScale(mat)
  const s2 = useScale(sparkMat)
  const others = useMemo(
    () =>
      Array.from({ length: N }, () => ({
        base: around(rand(-180, 180), rand(5, 28), rand(-3, -0.5)),
        speed: rand(0.25, 0.6),
        delay: rand(0.5, 7),
        sway: rand(0, 6.28),
      })),
    [],
  )
  const sparks = useMemo(
    () =>
      Array.from({ length: SPARKS }, () => {
        const from = around(rand(-120, 120), rand(1.2, 3), rand(0.4, 2.6))
        // a point on the lantern's paper (relative to its centre)
        const a = rand(0, 6.28)
        const y = rand(-0.1, 0.1)
        const r = 0.05 + Math.sin(((y + 0.11) / 0.22) * Math.PI) * 0.05
        return { from, local: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), delay: rand(0, 0.9), swirl: rand(0, 6.28) }
      }),
    [],
  )
  // The other lanterns: real paper lanterns all around her, rising with hers in
  // a wave that spreads out from where she let go, near ones and far ones
  const CROWD = 120
  const crowd = useMemo(
    () =>
      Array.from({ length: CROWD }, (_, i) => {
        const near = i < 40
        const az = rand(-180, 180)
        const dist = near ? rand(1.6, 5) : rand(5, 18)
        return {
          az,
          base: around(az, dist, near ? rand(0.4, 1.3) : rand(-0.5, 1.2)),
          scale: near ? rand(1.4, 2.1) : rand(2.2, 3.6),
          speed: rand(0.15, 0.36),
          sway: rand(0, 6.28),
          spin: rand(-0.4, 0.4),
          lag: rand(0, 1.8),
        }
      }),
    [],
  )
  const crowdRef = useRef()
  const crowdFade = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(CROWD), 1), [])
  const crowdPhase = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(CROWD).map(() => Math.random() * 6.28), 1), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const lanternGeo = useMemo(() => {
    const pts = []
    for (let i = 0; i <= 16; i++) {
      const u = i / 16
      pts.push(new THREE.Vector2(0.045 + Math.sin(u * Math.PI) * 0.05 + (u < 0.1 ? 0.01 : 0), -0.11 + u * 0.22))
    }
    return new THREE.LatheGeometry(pts, 32)
  }, [])
  const lanternMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { opacity: { value: 0 }, uFlicker: { value: 1 }, uHeat: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          void main() {
            vPos = position;
            vN = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float opacity; uniform float uFlicker; uniform float uHeat;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView;
          void main() {
            float h = vPos.y / 0.22 + 0.5;
            float inner = exp(-h * 2.2) * (1.4 + uHeat) + 0.35;
            float rim = pow(1.0 - abs(dot(vN, vView)), 2.0);
            float ribs = 0.9 + 0.1 * smoothstep(0.85, 1.0, abs(sin(atan(vPos.z, vPos.x) * 6.0)));
            vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.82, 0.5), inner * 0.6) * (inner + rim * 0.5) * ribs * uFlicker;
            gl_FragColor = vec4(col, opacity * (0.75 + rim * 0.25));
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  // the same paper, for many lanterns at once (each with its own fade and flicker)
  const crowdGeo = useMemo(() => {
    const g = lanternGeo.clone()
    g.setAttribute('aFade', crowdFade)
    g.setAttribute('aPhase', crowdPhase)
    return g
  }, [lanternGeo, crowdFade, crowdPhase])
  const crowdMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float aFade; attribute float aPhase;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView; varying float vFade; varying float vPhase;
          void main() {
            vPos = position; vFade = aFade; vPhase = aPhase;
            vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
            vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vPos; varying vec3 vN; varying vec3 vView; varying float vFade; varying float vPhase;
          void main() {
            if (vFade < 0.01) discard;
            float flick = 0.9 + 0.1 * sin(uTime * 9.0 + vPhase * 7.0) * sin(uTime * 5.3 + vPhase);
            float h = vPos.y / 0.22 + 0.5;
            float inner = exp(-h * 2.2) * 1.15 + 0.3;
            float rim = pow(1.0 - abs(dot(vN, vView)), 2.0);
            vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.82, 0.5), inner * 0.6) * (inner + rim * 0.5) * flick;
            gl_FragColor = vec4(col, vFade * (0.75 + rim * 0.25));
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  const go = (name, t) => {
    st.current.phase = name
    st.current.at = t
    if (name === 'flying') director.lanternAt = t // Train Street lights up as it rises
    setPhase({ name, at: t })
  }

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const a = presence()
    mat.uniforms.uAlpha.value = a
    sparkMat.uniforms.uAlpha.value = a
    lantern.current.visible = a > 0
    if (a <= 0) return
    s1()
    s2()
    const time = s.clock.elapsedTime
    const S = st.current

    // ── state machine ──
    if (t < formAt - 0.5) director.lanternAt = null
    if (S.phase === 'waiting' && t >= formAt) go('forming', t)
    if (S.phase === 'forming' && t >= offerAt) {
      S.pos.copy(home)
      go('offered', t)
    }
    if (S.phase === 'offered') {
      // she takes it: palm or fingertip comes to it
      for (const h of input.hands) {
        if (h.active && (h.palm.distanceTo(S.pos) < 0.15 || h.tip.distanceTo(S.pos) < 0.12)) {
          S.hand = h
          S.heldFor = 0
          go('held', t)
          break
        }
      }
      // nobody takes it: it drifts to her, then rises by itself
      if (S.phase === 'offered' && t - S.at > 7) {
        S.vel.set(0, 0.15, -0.05)
        S.released = t
        go('flying', t)
        sfx.whoosh?.(S.pos)
      }
    }
    if (S.phase === 'held' || S.phase === 'release') {
      const h = S.hand
      S.heldFor += dt
      // in her palm (held firmly at first, more loosely once it's ready to go)
      const grip = S.phase === 'held' ? 14 : 4
      if (h?.active) S.pos.lerp(tmpV.copy(h.palm).setY(h.palm.y + 0.13), 1 - Math.exp(-dt * grip))
      if (S.phase === 'held' && S.heldFor > 2.2) go('release', t)
      if (S.phase === 'release') {
        const lifted = h?.active && h.vel.y > 0.35
        const away = !h?.active || h.palm.distanceTo(S.pos) > 0.2
        if (lifted || away || t - S.at > 5) {
          S.vel.set(0, 0.22 + (lifted ? Math.min(h.vel.y, 1.2) * 0.35 : 0), 0)
          S.released = t
          go('flying', t)
          sfx.whoosh?.(S.pos)
        }
      }
    }
    if (S.phase === 'flying') {
      // its own warmth lifts it, slowly at first, swaying, drifting away from her
      S.vel.y = Math.min(S.vel.y + 0.16 * dt, 0.9)
      tmpV.copy(S.pos).sub(input.head).setY(0).normalize()
      S.vel.x += (tmpV.x * 0.12 - S.vel.x) * dt * 0.5
      S.vel.z += (tmpV.z * 0.12 - S.vel.z) * dt * 0.5
      S.pos.addScaledVector(S.vel, dt)
      S.pos.x += Math.sin(time * 0.9) * 0.002
    }

    // ── the sparks gather into the lantern ──
    const sp = sparkGeo.attributes.position.array
    const sb = sparkGeo.attributes.aBright.array
    const ss = sparkGeo.attributes.aSize.array
    const form = S.phase === 'forming' ? (t - S.at) / 2.6 : S.phase === 'waiting' ? -1 : 2
    sparks.forEach((p, i) => {
      const k = clamp01((form - p.delay * 0.4) / 0.6)
      const e = k * k * (3 - 2 * k)
      const target = tmpW.copy(home).add(p.local)
      const swirlR = (1 - e) * 0.4
      const x = THREE.MathUtils.lerp(p.from.x, target.x, e) + Math.cos(time * 3 + p.swirl) * swirlR
      const y = THREE.MathUtils.lerp(p.from.y, target.y, e) + Math.sin(time * 2 + p.swirl) * swirlR * 0.5
      const z = THREE.MathUtils.lerp(p.from.z, target.z, e) + Math.sin(time * 3 + p.swirl) * swirlR
      sp.set([x, y, z], i * 3)
      sb[i] = form < 0 || form > 1.4 ? 0 : 0.9 * (form > 1 ? 1 - (form - 1) / 0.4 : Math.min(1, form * 3))
      ss[i] = 0.018
    })
    sparkGeo.attributes.position.needsUpdate = true
    sparkGeo.attributes.aBright.needsUpdate = true
    sparkGeo.attributes.aSize.needsUpdate = true

    // ── her lantern ──
    const shown = S.phase === 'forming' ? clamp01((t - S.at - 1.8) / 0.8) : S.phase === 'waiting' ? 0 : 1
    const flyFade = S.phase === 'flying' ? 1 - span(t, S.released + 9, 5) : 1
    if (S.phase === 'forming') S.pos.copy(home)
    if (S.phase === 'offered') {
      S.pos.copy(home)
      S.pos.y += Math.sin(time * 1.2) * 0.012
    }
    lantern.current.position.copy(S.pos)
    lantern.current.rotation.y = time * 0.3
    lanternMat.uniforms.opacity.value = shown * a * flyFade
    lanternMat.uniforms.uFlicker.value = 0.92 + 0.08 * Math.sin(time * 9) * Math.sin(time * 5.3)
    const inHand = S.phase === 'held' || S.phase === 'release'
    lanternMat.uniforms.uHeat.value = inHand ? 0.8 : S.phase === 'flying' ? 0.5 : 0
    const k = S.phase === 'flying' ? clamp01((t - S.released) / 6) : 0
    glowRef.current.scale.setScalar(0.45 + (inHand ? 0.15 : 0) + k * 2.5)
    glowRef.current.material.opacity = shown * a * 0.45 * flyFade

    // ── the sky of lanterns rises after hers ──
    const pos = geo.attributes.position.array
    const br = geo.attributes.aBright.array
    const sz = geo.attributes.aSize.array
    others.forEach((o, i) => {
      const since = S.released < 0 ? -1 : t - S.released - o.delay
      const rise = since < 0 ? 0 : since * o.speed
      pos.set([o.base.x + Math.sin(time * 0.4 + o.sway) * 0.3, o.base.y + rise, o.base.z], i * 3)
      br[i] = since < 0 ? 0 : clamp01(since / 2) * (0.8 + 0.2 * Math.sin(time * 5 + o.sway))
      sz[i] = 0.55
    })
    geo.attributes.position.needsUpdate = true
    geo.attributes.aBright.needsUpdate = true
    geo.attributes.aSize.needsUpdate = true

    // ── and all around her, real lanterns rise with hers ──
    // They light up in a wave spreading out from where hers was let go,
    // nearest first, then lift, sway and drift up into the sky.
    const herAz = Math.atan2(S.pos.x - input.head.x, -(S.pos.z - input.head.z)) * (180 / Math.PI)
    crowdMat.uniforms.uTime.value = time
    crowd.forEach((c, i) => {
      const apart = Math.abs(((c.az - herAz + 540) % 360) - 180) / 180 // 0 = beside hers, 1 = behind her
      const since = S.released < 0 ? -1 : t - S.released - 0.6 - apart * 3.5 - c.lag
      if (since < 0) {
        crowdFade.array[i] = 0
        dummy.scale.setScalar(0.0001)
      } else {
        // they glow into being, then the warmth lifts them, faster and faster
        const up = since * c.speed + since * since * 0.012
        dummy.position.set(c.base.x + Math.sin(time * 0.5 + c.sway) * 0.15, c.base.y + up, c.base.z + Math.cos(time * 0.4 + c.sway) * 0.15)
        dummy.rotation.set(Math.sin(time * 0.7 + c.sway) * 0.06, time * c.spin, Math.cos(time * 0.6 + c.sway) * 0.06)
        dummy.scale.setScalar(c.scale * outBack(clamp01(since / 1.2)))
        crowdFade.array[i] = a * clamp01(since / 1.5) * (1 - clamp01((dummy.position.y - 22) / 8))
      }
      dummy.updateMatrix()
      crowdRef.current.setMatrixAt(i, dummy.matrix)
    })
    crowdRef.current.instanceMatrix.needsUpdate = true
    crowdFade.needsUpdate = true
  })

  const cue = { offered: 'hold here', held: 'hold it close', release: 'now let it go' }[phase.name] ?? null
  return (
    <>
      <group ref={lantern}>
        <mesh geometry={lanternGeo} material={lanternMat} />
        <sprite ref={glowRef}>
          <spriteMaterial color="#ffb36b" transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0} map={dotTex()} />
        </sprite>
      </group>
      <points geometry={sparkGeo} material={sparkMat} frustumCulled={false} renderOrder={32} />
      <points geometry={geo} material={mat} frustumCulled={false} renderOrder={28} />
      <instancedMesh ref={crowdRef} args={[crowdGeo, crowdMat, CROWD]} frustumCulled={false} renderOrder={27} />
      {cue && (
        <AnimatedText key={phase.name} font="italic" size={0.045} color="#ffe2c0" position={[0, 1.5, -1.05]} start={phase.at + 0.2} end={Math.min(phase.at + 30, scene.start + scene.length - 0.3)} inDur={1.4} spread={0.5}>
          {cue}
        </AnimatedText>
      )}
    </>
  )
}

const tmpV = new THREE.Vector3()
const tmpW = new THREE.Vector3()
