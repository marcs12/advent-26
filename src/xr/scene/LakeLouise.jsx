import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { envelope, worldAlpha, TIMELINE } from '../timeline'
import { input } from '../input'
import { clamp01, inOutCubic, outCubic, outExpo, span } from '../ease'
import { LineArt } from './LineArt'
import AnimatedText from './AnimatedText'
import { ClipSurface, MemorySurfaces } from './Clip'
import { sfx } from '../sfx'

/**
 * Lake Louise, frozen. Fine cracks of light run out across the ice; a red
 * ribbon (her red coat) dances over it, twirling, and then settles onto the
 * ice, where your clip of her dancing there surfaces, as if the lake
 * remembered. The northern lights pour in over the glacier (World.jsx,
 * `auroraAt`), and love rises out of the ice in other languages, the way
 * the drama's lovers kept needing a translator, and comes together into one.
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ICE_CLIP = V(0.15, 0.25, -3.0) // where the memory surfaces on the ice
const WORDS = [
  { text: '사랑해', font: 'kr', angle: -118 },
  { text: 'ti amo', font: 'italic', angle: -72 },
  { text: '愛してる', font: 'jp', angle: -34 },
  { text: 'mahal kita', font: 'italic', angle: 34 },
  { text: 'anh yêu em', font: 'italic', angle: 72 },
  { text: 'je t’aime', font: 'italic', angle: 118 },
]

function iceCracks() {
  let s = 4242
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const S = []
  const crack = (x, z, ang, len, depth) => {
    const pts = [V(x, 0.012, z)]
    let cx = x
    let cz = z
    let a = ang
    const steps = Math.max(3, Math.round(len / 0.25))
    for (let i = 0; i < steps; i++) {
      a += (r() - 0.5) * 0.7
      cx += Math.sin(a) * (len / steps)
      cz += -Math.cos(a) * (len / steps)
      pts.push(V(cx, 0.012, cz))
      if (depth > 0 && r() < 0.18) crack(cx, cz, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.45, depth - 1)
    }
    S.push(pts)
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4
    crack(Math.sin(a) * 1.1, -Math.cos(a) * 1.1, a, 4 + r() * 6, 2)
  }
  // skate marks: long loops scratched into the ice
  for (let k = 0; k < 3; k++) {
    const cx = -2 + k * 2.2
    const cz = -4 - k * 1.3
    S.push(Array.from({ length: 61 }, (_, i) => {
      const u = (i / 60) * Math.PI * 2
      return V(cx + Math.sin(u) * (1.6 + k * 0.4), 0.012, cz + Math.cos(u * 2) * 0.7)
    }))
  }
  return S
}

/** Where the ribbon's lead point is, u seconds into its dance. */
function dancePoint(u, out) {
  const x = Math.sin(u * 0.85) * 1.9 + Math.cos(u * 3.1) * 0.32
  const z = -3.3 + Math.sin(u * 1.6) * 1.0 + Math.sin(u * 3.1) * 0.32
  const y = 0.95 + Math.sin(u * 2.2) * 0.45 + Math.sin(u * 5.3) * 0.08
  return out.set(x, y, z)
}

export default function LakeLouise({ scene }) {
  const { clock } = useFilm()
  const next = TIMELINE[scene.index + 1]
  const S0 = scene.start
  const mem = scene.memory
  const memAt = mem ? S0 + mem.at : S0 + 8
  const wordsAt = S0 + (scene.words?.at ?? 12.4)

  const cracks = useMemo(() => new LineArt(iceCracks(), { width: 0.012, color: '#bfe8ff', glow: 0.9, minWidth: 0.0035 }), [])
  const N = 80
  const ribbon = useMemo(() => new LineArt([Array.from({ length: N }, () => V(0, -5, 0))], { width: 0.11, color: '#ff0f3a', glow: 1.8 }), [])
  const ribbon2 = useMemo(() => new LineArt([Array.from({ length: N }, () => V(0, -5, 0))], { width: 0.035, color: '#ff6a85', glow: 1.2 }), [])
  const pts = useMemo(() => Array.from({ length: N }, () => V(0, 0, 0)), [])
  const pts2 = useMemo(() => Array.from({ length: N }, () => V(0, 0, 0)), [])
  const tmp = useMemo(() => V(0, 0, 0), [])
  const groups = useRef([])
  const st = useRef({ chimed: false, landed: false })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const lt = t - S0
    const a = envelope(lt, scene.length, scene.cut ? 0.9 : 2.5, next?.cut ? 1.3 : 2.5) * worldAlpha(t)
    const beat = clock.music.beat
    const St = st.current
    if (lt < 0) (St.chimed = false), (St.landed = false)

    // the ice cracks of light, running out from her feet
    cracks.draw = outExpo(span(lt, 0.6, 4.5))
    cracks.alpha = a * (0.55 + beat * 0.15)
    cracks.tick(dt)

    // the red ribbon dances, then settles on the ice where the memory surfaces
    const dance = lt - 1.0
    const settle = inOutCubic(span(t, memAt - 1.1, 1.6))
    const showR = a * clamp01(dance / 0.8) * (1 - span(t, memAt + 0.2, 1.2))
    ribbon.visible = ribbon2.visible = showR > 0.001
    if (ribbon.visible) {
      for (let k = 0; k < N; k++) {
        const u = Math.max(0, dance - k * 0.016)
        dancePoint(u, pts[k])
        // a silk ribbon: the tail swings wider than the head
        const sway = Math.sin(u * 4 + k * 0.12) * 0.06 * (k / N)
        pts[k].x += sway
        // settling: it lays down along the ice in front of her
        tmp.set(ICE_CLIP.x - 1.0 + (k / N) * 2.0, 0.03, ICE_CLIP.z + 0.55 + Math.sin(k * 0.25) * 0.06)
        pts[k].lerp(tmp, settle)
        pts2[k].copy(pts[k]).add(V(0, 0.05 * Math.sin(u * 3 + k * 0.2), 0))
      }
      ribbon.setStrokes([pts])
      ribbon2.setStrokes([pts2])
      ribbon.alpha = showR
      ribbon2.alpha = showR * 0.8
      ribbon.draw = ribbon2.draw = 1
      ribbon.material.uniforms.uGlow.value = 1.5 + beat * 0.4
      ribbon.tick(dt)
      ribbon2.tick(dt)
    }
    if (!St.landed && t > memAt) (St.landed = true), sfx.chime?.(ICE_CLIP)

    // the words rise out of the ice around her, then drift together into one
    const gather = inOutCubic(span(t, wordsAt + 3.4, 1.6))
    WORDS.forEach((w, i) => {
      const g = groups.current[i]
      if (!g) return
      const ang = THREE.MathUtils.degToRad(w.angle * (1 - gather * 0.85))
      const d = 2.5 - gather * 0.2
      const rise = outCubic(span(t, wordsAt + i * 0.32, 2))
      g.position.set(input.head.x + Math.sin(ang) * d, 0.2 + rise * (1.35 + (i % 2) * 0.18) - gather * 0.1, input.head.z - Math.cos(ang) * d)
      g.lookAt(input.head.x, g.position.y, input.head.z)
    })
    if (!St.chimed && t > wordsAt + 4.6) (St.chimed = true), sfx.chime?.(V(input.head.x, 1.6, input.head.z - 2.3))
  })

  const end = S0 + scene.length
  return (
    <>
      <primitive object={cracks} />
      <primitive object={ribbon} />
      <primitive object={ribbon2} />
      {mem && (
        <MemorySurfaces mem={mem} sceneStart={S0} position={ICE_CLIP.toArray()} rotation={[-Math.PI / 2 + 0.5, 0, 0]} height={1.15} style="ice" opacity={0.85} />
      )}
      {WORDS.map((w, i) => (
        <group key={w.text} ref={(el) => (groups.current[i] = el)}>
          <AnimatedText font={w.font} size={w.font === 'italic' ? 0.11 : 0.1} color="#e6f6ff" position={[0, 0, 0]} start={wordsAt + i * 0.32} end={wordsAt + 4.8} inDur={1.6} outDur={1.1} spread={0.4}>
            {w.text}
          </AnimatedText>
        </group>
      ))}
      <AnimatedText font="title" size={0.16} color="#fff4f6" position={[0, 1.55, -2.35]} start={wordsAt + 4.4} end={end - 0.5} inDur={2.2} spread={0.5}>
        I love you
      </AnimatedText>
      <AnimatedText font="italic" size={0.05} color="#cde9ff" position={[0, 1.36, -2.35]} start={wordsAt + 5.6} end={end - 0.6} inDur={1.8} spread={0.5}>
        Our love cannot be translated
      </AnimatedText>
    </>
  )
}
