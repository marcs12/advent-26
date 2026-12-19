import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Text } from 'troika-three-text'
import { useFilm } from '../FilmContext'
import { envelope, worldAlpha, TIMELINE } from '../timeline'
import { clamp01, outCubic, outExpo, span } from '../ease'
import { LineArt } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'
import AnimatedText from './AnimatedText'
import { useClip, clipMaterial, driveClip, STYLES } from './Clip'
import { ALLEY } from './drawings'
import { FONTS } from './fonts'
import { addGuide, director } from '../director'
import { sfx } from '../sfx'

/**
 * Train Street, Hà Nội, at night. The alley's houses draw themselves around
 * her (drawings.js), then it comes alive: neon signs flicker on down the
 * street, lanterns light up overhead, the café stools and little tables
 * glow, your photos are pinned on the café wall beside her. Her lantern forms
 * (Moments.jsx). Then the rails start to shine, a horn far off, a headlight
 * at the end of the alley, and the train comes, slowing as it reaches her,
 * and rolls past close enough to touch, your clip of that night playing in
 * its windows, carriage after carriage.
 * Configure in film.js with `trainstreet: { trainAt, passAt }` (seconds in).
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const MID = (ALLEY.railA + ALLEY.railB) / 2
const SIDE = MID - 1.25 // the train's side nearest her
const LOCO = 7.4
const CAR = 6.6
const GAP = 0.45
const CARS = 4
const LENGTH = LOCO + CARS * (CAR + GAP)
const FAR = -78
const SLOW = 4.2 // m/s as it passes her

const SIGNS = [
  { text: 'CÀ PHÊ', color: '#ff5fa8', side: -1, z: -3.2, y: 3.2, blade: true },
  { text: 'TRAIN STREET', color: '#5ff0ff', side: 1, z: -6.5, y: 3.6, blade: true },
  { text: 'Cà phê trứng', color: '#ffd36a', side: -1, z: -9.5, y: 2.9, blade: false },
  { text: 'BIA HƠI', color: '#ff6b5f', side: 1, z: -12.5, y: 3.2, blade: true },
  { text: 'PHỞ', color: '#8dff7a', side: -1, z: -15.5, y: 4.4, blade: true },
  { text: 'Hà Nội', color: '#ff8fd0', side: 1, z: -19, y: 2.9, blade: false },
  { text: 'TRÀ CHANH', color: '#ffe066', side: -1, z: -22.5, y: 3.4, blade: true },
  { text: 'OPEN', color: '#ff4f6e', side: 1, z: -26, y: 2.6, blade: true },
  { text: 'BÁNH MÌ', color: '#6fe0ff', side: -1, z: -30, y: 3.8, blade: true },
  { text: 'Cafe 94', color: '#ffb36a', side: 1, z: -34, y: 3.3, blade: true },
  { text: 'CÀ PHÊ', color: '#ff7ad9', side: -1, z: -39, y: 3.0, blade: true },
  { text: 'KARAOKE', color: '#9a8cff', side: 1, z: -45, y: 3.8, blade: true },
  { text: 'PHỞ BÒ', color: '#ffd36a', side: -1, z: -51, y: 3.4, blade: true },
]

function railStrokes() {
  const S = []
  for (const x of [ALLEY.railA, ALLEY.railB]) S.push([V(x, 0.03, ALLEY.near), V(x, 0.03, ALLEY.far)])
  for (let z = ALLEY.near; z > ALLEY.far; z -= 0.7) S.push([V(ALLEY.railA - 0.25, 0.015, z), V(ALLEY.railB + 0.25, 0.015, z)])
  return S
}

/** Tiny plastic stools and low tables along both walls. */
function cafeStrokes() {
  const S = []
  const box = (x, z, w, d, h) => {
    S.push([V(x - w, h, z - d), V(x + w, h, z - d), V(x + w, h, z + d), V(x - w, h, z + d), V(x - w, h, z - d)])
    for (const [a, b] of [[-w, -d], [w, -d], [w, d], [-w, d]]) S.push([V(x + a * 0.85, 0, z + b * 0.85), V(x + a, h, z + b)])
  }
  for (let z = 4; z > -30; z -= 1.9) {
    if (Math.abs(z) < 1.3) continue // leave room where she stands
    box(-1.05, z, 0.22, 0.22, 0.42) // table
    box(-1.05, z - 0.55, 0.13, 0.13, 0.26) // stools
    box(-1.05, z + 0.55, 0.13, 0.13, 0.26)
  }
  for (let z = 3; z > -30; z -= 2.3) {
    box(3.25, z, 0.2, 0.2, 0.4)
    box(3.25, z - 0.5, 0.12, 0.12, 0.25)
  }
  return S
}

function lanternSpots() {
  const out = []
  for (let z = 7; z > -48; z -= 2.1) {
    for (let k = 0; k < 4; k++) {
      const x = ALLEY.left + 0.6 + k * ((ALLEY.right - ALLEY.left - 1.2) / 3)
      const y = 5.6 - Math.sin(((k + 0.5) / 4) * Math.PI) * 0.45 + Math.sin(z * 1.7) * 0.1
      out.push({ p: V(x, y, z), z, hue: (k + Math.round(z)) % 3 === 0 ? 1 : 0 })
    }
  }
  return out
}

/** The train, in 3D: boxes with their windows on the side she sees, coming head first. */
function trainStrokes() {
  const S = []
  const x0 = SIDE
  const x1 = SIDE + 2.5
  const boxStr = (z0, z1, y0, y1) => {
    for (const x of [x0, x1]) S.push([V(x, y0, z0), V(x, y1, z0), V(x, y1, z1), V(x, y0, z1), V(x, y0, z0)])
    for (const [y, z] of [[y0, z0], [y1, z0], [y1, z1], [y0, z1]]) S.push([V(x0, y, z), V(x1, y, z)])
  }
  // the locomotive (its nose at z = 0, body trailing towards -z… it drives towards +z)
  boxStr(-LOCO, -0.5, 0.55, 3.2)
  S.push([V(x0, 3.2, -0.5), V(x0 + 0.1, 2.2, 0), V(x1 - 0.1, 2.2, 0), V(x1, 3.2, -0.5)]) // sloping cab front
  S.push([V(x0 + 0.1, 2.2, 0), V(x0 + 0.1, 0.55, 0), V(x1 - 0.1, 0.55, 0), V(x1 - 0.1, 2.2, 0)])
  S.push([V(x0 + 0.3, 2.05, 0), V(x1 - 0.3, 2.05, 0), V(x1 - 0.4, 2.9, -0.4), V(x0 + 0.4, 2.9, -0.4), V(x0 + 0.3, 2.05, 0)]) // windscreen
  S.push([V(x0, 1.3, -LOCO), V(x0, 1.3, -0.5)], [V(x0, 1.15, -LOCO), V(x0, 1.15, -0.5)]) // the stripe
  for (let c = 0; c < CARS; c++) {
    const z1 = -LOCO - GAP - c * (CAR + GAP)
    const z0 = z1 - CAR
    boxStr(z0, z1, 0.55, 3.1)
    // window frames on her side (the clip plays behind them)
    for (let w = 0; w < 6; w++) {
      const a = z0 + 0.35 + w * 1.03
      S.push([V(x0 - 0.01, 1.5, a), V(x0 - 0.01, 2.25, a), V(x0 - 0.01, 2.25, a + 0.85), V(x0 - 0.01, 1.5, a + 0.85), V(x0 - 0.01, 1.5, a)])
    }
    S.push([V(x0 - 0.01, 1.2, z0), V(x0 - 0.01, 1.2, z1)])
    S.push([V(x0 + 1.25, 0.55, z1), V(x0 + 1.25, 0.55, z1 + GAP)]) // coupling
  }
  // wheels on her side
  const wheel = (z, r) => Array.from({ length: 19 }, (_, i) => V(x0 + 0.05, r + Math.sin((i / 18) * Math.PI * 2) * r, z + Math.cos((i / 18) * Math.PI * 2) * r))
  for (const z of [-1.2, -2.1, -5.2, -6.1]) S.push(wheel(z, 0.36))
  for (let c = 0; c < CARS; c++) {
    const z1 = -LOCO - GAP - c * (CAR + GAP)
    for (const z of [z1 - 0.8, z1 - 1.6, z1 - CAR + 1.6, z1 - CAR + 0.8]) S.push(wheel(z, 0.3))
  }
  return S
}

/** Where the train's nose is at film time t. */
function noseAt(t, trainAt, passAt) {
  const T = passAt - trainAt
  if (t < trainAt) return FAR
  if (t < passAt) {
    // fast far away, slowing down as it reaches her (ends at SLOW m/s)
    const u = (t - trainAt) / T
    const k = 1 - (SLOW * T) / -FAR
    return FAR + -FAR * (u * (1 + k) - k * u * u)
  }
  return (t - passAt) * SLOW
}

function NeonSign({ s, film, onAt }) {
  const text = useMemo(() => {
    const t = new Text()
    t.text = s.text
    t.font = FONTS.title
    t.fontSize = s.blade ? 0.32 : 0.42
    t.anchorX = 'center'
    t.anchorY = 'middle'
    t.color = s.color
    t.outlineWidth = 0.02
    t.outlineBlur = 0.18
    t.outlineColor = s.color
    t.outlineOpacity = 0.7
    t.sdfGlyphSize = 64
    t.renderOrder = 38
    t.frustumCulled = false
    t.sync()
    return t
  }, [s])
  useEffect(() => () => text.dispose(), [text])
  const X = s.side < 0 ? ALLEY.left : ALLEY.right
  // blade signs stick out from the wall and face down the alley (towards her);
  // the others lie flat on the wall
  const pos = s.blade ? [X - s.side * 0.75, s.y, s.z] : [X - s.side * 0.03, s.y, s.z]
  const rot = s.blade ? [0, 0, 0] : [0, s.side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]
  const frame = useMemo(() => {
    const w = s.text.length * (s.blade ? 0.2 : 0.26) + 0.3
    const h = s.blade ? 0.62 : 0.72
    const pts = [V(-w / 2, -h / 2, -0.01), V(w / 2, -h / 2, -0.01), V(w / 2, h / 2, -0.01), V(-w / 2, h / 2, -0.01), V(-w / 2, -h / 2, -0.01)]
    const S = [pts]
    return new LineArt(S, { width: 0.02, color: s.color, glow: 1.4 })
  }, [s])
  useFrame((st, dt) => {
    const t = film()
    const a = onAt.alpha
    const since = t - onAt.at
    // neon stutters on: a few flickers, then steady, with the odd buzz
    const stutter = since < 0 ? 0 : since < 0.9 ? (Math.sin(since * 47 + s.z) > -0.2 ? 1 : 0.15) : 0.92 + 0.08 * Math.sin(st.clock.elapsedTime * 31 + s.z) * (Math.sin(st.clock.elapsedTime * 0.7 + s.z) > 0.95 ? 3 : 0.3)
    const v = a * stutter
    text.visible = v > 0.01
    text.fillOpacity = v
    text.outlineOpacity = 0.7 * v
    frame.alpha = v * 0.9
    frame.draw = 1
    frame.tick(dt)
  })
  return (
    <group position={pos} rotation={rot}>
      <primitive object={text} />
      <primitive object={frame} />
    </group>
  )
}

function Polaroid({ src, position, rotation, film, start, end }) {
  const tex = useLoader(THREE.TextureLoader, src)
  tex.colorSpace = THREE.SRGBColorSpace
  const aspect = tex.image.width / tex.image.height
  const H = 0.26
  const W = H * aspect
  const photo = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }), [tex])
  const card = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f4ead8', transparent: true, opacity: 0, depthWrite: false }), [])
  const g = useRef()
  useFrame(() => {
    const t = film()
    const a = outCubic(span(t, start, 1.2)) * (1 - span(t, end - 1.2, 1.2))
    g.current.visible = a > 0.001
    photo.opacity = a * 0.95
    card.opacity = a * 0.85
    g.current.position.y = position[1] + (1 - a) * 0.12
  })
  return (
    <group ref={g} position={position} rotation={rotation}>
      <mesh material={card} position={[0, -0.025, -0.002]} renderOrder={34}>
        <planeGeometry args={[W + 0.05, H + 0.1]} />
      </mesh>
      <mesh material={photo} renderOrder={35}>
        <planeGeometry args={[W, H]} />
      </mesh>
    </group>
  )
}

export default function TrainStreet({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const next = TIMELINE[scene.index + 1]
  const S0 = scene.start
  const cfg = scene.trainstreet ?? {}
  const trainAt = S0 + (cfg.trainAt ?? 10.5)
  const passAt = S0 + (cfg.passAt ?? 16.5)
  const film = () => clock.time()

  const rails = useMemo(() => new LineArt(railStrokes(), { width: 0.02, color: '#ffcf8a', glow: 0.9 }), [])
  const cafe = useMemo(() => new LineArt(cafeStrokes(), { width: 0.012, color: '#ffd9b0', glow: 0.9, minWidth: 0.004 }), [])
  const train = useMemo(() => {
    const t = new LineArt(trainStrokes(), { width: 0.03, color: '#ffc27a', glow: 1.6 })
    t.renderOrder = 42 // over its own dark body
    return t
  }, [])
  const trainGroup = useRef()
  const bodyMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#12070c', transparent: true, opacity: 0, depthWrite: false }), [])
  const bodies = useMemo(() => {
    const out = [{ z0: -LOCO, z1: 0 }]
    for (let c = 0; c < CARS; c++) {
      const z1 = -LOCO - GAP - c * (CAR + GAP)
      out.push({ z0: z1 - CAR, z1 })
    }
    return out
  }, [])

  const spots = useMemo(lanternSpots, [])
  const lGeo = useMemo(() => {
    const g = glowGeometry(spots.length)
    spots.forEach((l, i) => g.attributes.position.array.set([l.p.x, l.p.y, l.p.z], i * 3))
    spots.forEach((l, i) => (g.attributes.aHue.array[i] = l.hue))
    return g
  }, [spots])
  const lMat = useMemo(() => glowMaterial('#ff3d2e', '#ffc85a', { soft: true }), [])
  const strings = useMemo(() => {
    const S = []
    for (let z = 7; z > -48; z -= 2.1) S.push(Array.from({ length: 13 }, (_, k) => V(ALLEY.left + (k / 12) * (ALLEY.right - ALLEY.left), 5.75 - Math.sin((k / 12) * Math.PI) * 0.5, z)))
    return new LineArt(S, { width: 0.006, color: '#ffcf9a', glow: 0.5, minWidth: 0.003 })
  }, [])
  // glowing cups on the café tables, and the train's lights
  const lights = useMemo(() => glowGeometry(4), [])
  const lightMat = useMemo(() => glowMaterial('#fff3d6', '#ffe08a'), [])

  // a memory in every window: your Vietnam photos and clips, carriage after carriage
  const winItems = scene.trainstreet?.windows ?? []
  const signs = useMemo(() => SIGNS.map((s, i) => ({ ...s, i, on: { at: Infinity, alpha: 0 } })), [])
  const st = useRef({ horn1: false, horn2: false, sound: null })
  const winState = useMemo(() => ({ passing: false, alpha: 0, reveal: 0, t: 0 }), [])

  useMemo(() => addGuide(V(MID, 1.6, -30), trainAt - 0.5, trainAt + 2.5), [trainAt])

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const lt = t - S0
    const a = envelope(lt, scene.length, scene.cut ? 0.9 : 2.5, next?.cut ? 1.3 : 2.5) * worldAlpha(t)
    const time = s.clock.elapsedTime
    const beat = clock.music.beat
    const px = gl.getDrawingBufferSize(buf).y * 1.1
    const St = st.current

    // the alley wakes up when her lantern rises: neon stutters on down the street,
    // the lanterns overhead light from her outwards (on its own by lightsBy)
    const released = director.lanternAt != null && director.lanternAt > S0 ? director.lanternAt : Infinity
    const litAt = Math.min(released + 0.6, S0 + (cfg.lightsBy ?? 14))
    signs.forEach((sg) => {
      sg.on.alpha = a
      sg.on.at = litAt + 0.4 + (Math.abs(sg.z) / 50) * 3.5 + (sg.i % 2) * 0.2
    })
    cafe.draw = outCubic(span(lt, 1.0, 3))
    cafe.alpha = a * (0.3 + 0.3 * span(t, litAt, 2))
    cafe.tick(dt)

    // lanterns light up from her outwards
    lMat.uniforms.uScale.value = px
    lMat.uniforms.uAlpha.value = a
    const lb = lGeo.attributes.aBright.array
    const ls = lGeo.attributes.aSize.array
    spots.forEach((l, i) => {
      const on = span(t, litAt + Math.abs(l.z) * 0.06, 0.5)
      lb[i] = on * (0.75 + 0.15 * Math.sin(time * 1.5 + i) + beat * 0.2)
      ls[i] = 0.34
    })
    lGeo.attributes.aBright.needsUpdate = true
    lGeo.attributes.aSize.needsUpdate = true
    strings.alpha = a * 0.45 * span(t, litAt, 1.5)
    strings.draw = 1
    strings.tick(dt)

    // the rails: faint, then shining as the train nears (it's coming)
    const nose = noseAt(t, trainAt, passAt)
    const near = t > trainAt ? clamp01(1 - Math.abs(nose) / 60) : 0
    rails.draw = outExpo(span(lt, 0.4, 3))
    rails.alpha = a * (0.45 + near * 0.55 + (t > trainAt ? 0.15 * Math.sin(time * 18) * near : 0))
    rails.material.uniforms.uGlow.value = 0.9 + near * 0.9
    rails.tick(dt)

    // the horn, far off, then again as it comes
    if (t < trainAt) (St.horn1 = false), (St.horn2 = false)
    if (!St.horn1 && t > trainAt + 0.3 && t < trainAt + 2) (St.horn1 = true), sfx.horn?.(V(MID, 2, -60))
    if (!St.horn2 && t > passAt - 2.6 && t < passAt) (St.horn2 = true), sfx.horn?.(V(MID, 2, -12))
    const rolling = t > trainAt && nose - LENGTH < 25 && clock.running
    if (rolling && !St.sound && sfx.rumble) St.sound = sfx.rumble()
    if (!rolling && St.sound) (St.sound.stop(), (St.sound = null))
    St.sound?.move({ x: MID, y: 1, z: Math.min(nose, Math.max(nose - LENGTH, 0)) })

    // the train
    const onTrack = t > trainAt - 0.2 && nose - LENGTH < 30
    trainGroup.current.visible = onTrack && a > 0
    trainGroup.current.position.z = nose
    const fadeIn = clamp01((nose - FAR) / 14)
    train.alpha = a * fadeIn
    bodyMat.opacity = a * fadeIn * 0.82
    train.draw = 1
    train.material.uniforms.uGlow.value = 1.25 + beat * 0.3
    train.tick(dt)

    winState.passing = onTrack && nose > -20
    winState.alpha = a * clamp01((nose + 18) / 6)
    winState.reveal = clamp01((nose + 18) / 10)
    winState.t = t

    // headlights and their beam down the alley
    lightMat.uniforms.uScale.value = px
    lightMat.uniforms.uAlpha.value = a
    const lp = lights.attributes.position.array
    const lbr = lights.attributes.aBright.array
    const lsz = lights.attributes.aSize.array
    lp.set([SIDE + 0.45, 1.05, nose + 0.05], 0)
    lp.set([SIDE + 2.05, 1.05, nose + 0.05], 3)
    lp.set([MID, 1.6, nose + 3.5], 6)
    lp.set([MID, 2.8, nose - 0.2], 9)
    const on = onTrack ? fadeIn : 0
    lbr[0] = lbr[1] = on * 3
    lbr[2] = on * 0.9
    lbr[3] = on * (0.9 + 0.1 * Math.sin(time * 7))
    lsz[0] = lsz[1] = 0.55
    lsz[2] = 7
    lsz[3] = 0.25
    lights.attributes.position.needsUpdate = true
    lights.attributes.aBright.needsUpdate = true
    lights.attributes.aSize.needsUpdate = true
  })

  const photos = scene.photos ?? []
  return (
    <>
      <primitive object={rails} />
      <primitive object={cafe} />
      <primitive object={strings} />
      <points geometry={lGeo} material={lMat} frustumCulled={false} renderOrder={33} />
      {signs.map((sg, i) => (
        <NeonSign key={i} s={sg} film={film} onAt={sg.on} />
      ))}
      {photos.map((src, i) => (
        <Polaroid
          key={i}
          src={src}
          film={film}
          start={S0 + 2.4 + i * 0.35}
          end={S0 + scene.length - 0.4}
          position={[ALLEY.left + 0.03, 1.45 + (i % 2) * 0.32 + Math.sin(i * 2.3) * 0.04, 1.1 - i * 0.42]}
          rotation={[0, Math.PI / 2, Math.sin(i * 1.9) * 0.08]}
        />
      ))}
      <group ref={trainGroup} visible={false}>
        {bodies.map((b, i) => (
          <group key={'b' + i}>
            {/* her side, the top, and the front of each carriage: dark, so the train blocks the alley behind it */}
            <mesh material={bodyMat} position={[SIDE, 1.85, (b.z0 + b.z1) / 2]} rotation={[0, -Math.PI / 2, 0]} renderOrder={41}>
              <planeGeometry args={[b.z1 - b.z0, 2.6]} />
            </mesh>
            <mesh material={bodyMat} position={[SIDE + 1.25, 3.15, (b.z0 + b.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={41}>
              <planeGeometry args={[2.5, b.z1 - b.z0]} />
            </mesh>
            <mesh material={bodyMat} position={[SIDE + 1.25, 1.85, b.z1]} renderOrder={41}>
              <planeGeometry args={[2.5, 2.6]} />
            </mesh>
          </group>
        ))}
        <primitive object={train} />
        {winItems.length > 0 && <Windows items={winItems} state={winState} passAt={passAt} />}
      </group>
      <points geometry={lights} material={lightMat} frustumCulled={false} renderOrder={44} />
      <AnimatedText font="italic" size={0.05} color="#ffe2c0" position={[-0.3, 1.0, -1.4]} start={trainAt + 1.2} end={passAt + 1.5} inDur={1.6} spread={0.6}>
        Keep your knees close to the wall!!!
      </AnimatedText>
    </>
  )
}

/** The windows on her side of the train (in the train's own coordinates). */
function windowSpots() {
  const out = []
  for (let c = 0; c < CARS; c++) {
    const z0 = -LOCO - GAP - c * (CAR + GAP) - CAR
    for (let w = 0; w < 6; w++) out.push({ z: z0 + 0.35 + w * 1.03 + 0.425 })
  }
  return out
}
const WIN_W = 0.85
const WIN_H = 0.75

/** One memory per window, repeating through the list. */
function Windows({ items, state, passAt }) {
  const spots = useMemo(windowSpots, [])
  return spots.map((sp, i) => <WindowItem key={i} name={items[i % items.length]} z={sp.z} state={state} passAt={passAt} first={i < items.length} />)
}

function WindowItem({ name, z, state, passAt, first }) {
  const vid = useClip(name)
  const mat = useMemo(() => (vid ? clipMaterial(vid.tex, STYLES.court) : null), [vid])
  useFrame((s, dt) => {
    if (!mat) return
    // fill the window, cropping the picture to its shape
    const wa = WIN_W / WIN_H
    const A = vid.aspect
    if (A > wa) mat.uniforms.uCrop.value.set(0.5 - wa / A / 2, 0, 0.5 + wa / A / 2, 1)
    else mat.uniforms.uCrop.value.set(0, 0.5 - A / wa / 2, 1, 0.5 + A / wa / 2)
    mat.uniforms.uAspect.value = wa
    mat.uniforms.uReveal.value = state.reveal
    mat.uniforms.uAlpha.value = state.alpha * 0.95
    mat.uniforms.uTime.value += dt
    // each clip plays (the same element serves every window showing it)
    if (first) driveClip(vid, state.t, passAt - 4, passAt + 12, state.passing)
  })
  if (!mat) return null
  return (
    <mesh material={mat} position={[SIDE - 0.02, 1.875, z]} rotation={[0, -Math.PI / 2, 0]} renderOrder={43}>
      <planeGeometry args={[WIN_W, WIN_H]} />
    </mesh>
  )
}
