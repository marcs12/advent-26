import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { envelope, worldAlpha, TIMELINE } from '../timeline'
import { director } from '../director'
import { input } from '../input'
import { clamp01, outCubic, span } from '../ease'
import { LineArt } from './LineArt'
import { glowGeometry, glowMaterial } from './glow'

/**
 * Alberta, her birthday in April: a cherry tree of light grows beside the
 * lake, its branches drawing themselves up and out, then blossoms opening
 * from the trunk to the tips until it's a cloud of pink. Petals drift past
 * her. When she blows out her candles, a gust lifts the petals into a storm
 * that swirls all around her while the candles dance; at the end they blow
 * up and away with the candles.
 * Configure in film.js with `moment: [..., 'sakura']` and `sakura: { angle, dist }`.
 */
const V = (x, y, z) => new THREE.Vector3(x, y, z)

/** A branching tree: thick limbs, thin twigs, and where the blossoms go. */
function growTree(seed = 7) {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const limbs = []
  const twigs = []
  const blossoms = [] // { p, when } — when = how far along the tree (0..1)
  const branch = (p, dir, len, depth, along) => {
    const end = p.clone().addScaledVector(dir, len)
    const mid = p.clone().lerp(end, 0.5).add(V((rnd() - 0.5) * len * 0.25, (rnd() - 0.3) * len * 0.15, (rnd() - 0.5) * len * 0.25))
    const pts = new THREE.QuadraticBezierCurve3(p, mid, end).getPoints(depth > 3 ? 10 : 6)
    ;(depth >= 4 ? limbs : twigs).push(pts)
    const reach = along + len
    if (depth <= 2) for (let k = 0; k < 3 + depth; k++) blossoms.push({ p: pts[(pts.length * (0.4 + rnd() * 0.6)) | 0].clone().add(V((rnd() - 0.5) * 0.35, (rnd() - 0.4) * 0.25, (rnd() - 0.5) * 0.35)), along: reach })
    if (depth === 0) return
    const kids = depth > 4 ? 2 : 2 + (rnd() < 0.5 ? 1 : 0)
    for (let k = 0; k < kids; k++) {
      // spread outwards and a little up, like a cherry tree's wide crown
      const out = V(rnd() - 0.5, 0, rnd() - 0.5).normalize()
      const nd = dir.clone().multiplyScalar(0.55).add(out.multiplyScalar(0.75)).add(V(0, 0.18 + rnd() * 0.2, 0)).normalize()
      branch(end, nd, len * (0.7 + rnd() * 0.12), depth - 1, reach)
    }
  }
  branch(V(0, 0, 0), V(0.08, 1, 0.04).normalize(), 1.5, 6, 0)
  const far = Math.max(...blossoms.map((b) => b.along))
  blossoms.forEach((b) => (b.when = b.along / far))
  return { limbs, twigs, blossoms }
}

const PETALS = 700

export default function Sakura({ scene }) {
  const { clock } = useFilm()
  const { gl } = useThree()
  const buf = useMemo(() => new THREE.Vector2(), [])
  const next = TIMELINE[scene.index + 1]
  const growAt = scene.start + 1.5
  const tree = useMemo(() => growTree(11), [])
  const base = useMemo(() => {
    const a = THREE.MathUtils.degToRad(scene.sakura?.angle ?? -38)
    const d = scene.sakura?.dist ?? 5.5
    return V(Math.sin(a) * d, 0, -Math.cos(a) * d)
  }, [scene])
  const limbArt = useMemo(() => new LineArt(tree.limbs, { width: 0.06, color: '#ffd6e4', glow: 1.0 }), [tree])
  const twigArt = useMemo(() => new LineArt(tree.twigs, { width: 0.02, color: '#ffc4da', glow: 1.1 }), [tree])
  // its reflection in the mirror floor
  const refl = useMemo(
    () =>
      [limbArt, twigArt].map((art) => {
        const m = new THREE.Mesh(art.geometry, art.material.clone())
        m.scale.y = -1
        m.frustumCulled = false
        m.renderOrder = 39
        return m
      }),
    [limbArt, twigArt],
  )
  const bloomGeo = useMemo(() => glowGeometry(tree.blossoms.length), [tree])
  const bloomMat = useMemo(() => glowMaterial('#ff8fbd', '#ffe0ee', { soft: true }), [])
  useMemo(() => {
    const p = bloomGeo.attributes.position.array
    tree.blossoms.forEach((b, i) => p.set([b.p.x, b.p.y, b.p.z], i * 3))
    bloomGeo.attributes.aHue.array.forEach((_, i, arr) => (arr[i] = Math.random() * 0.5))
  }, [bloomGeo, tree])

  // falling petals: little curved blades, tumbling
  const petalGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.035, 0.024, 2, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.35) // cupped
    return g
  }, [])
  const petalMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffb3cf', side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }), [])
  const petalsRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const petals = useMemo(
    () =>
      Array.from({ length: PETALS }, () => ({
        p: V(0, -10, 0),
        v: V(0, 0, 0),
        spin: V(Math.random() * 3, Math.random() * 3, Math.random() * 3),
        rot: V(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        life: 0,
        storm: Math.random() < 0.65, // most join the swirl when she blows
        r: 0.8 + Math.random() * 2.6,
        h: 0.2 + Math.random() * 2.4,
        ang: Math.random() * Math.PI * 2,
      })),
    [],
  )
  const st = useRef({ placedStorm: false })

  useFrame((s, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = clock.time()
    const lt = t - scene.start
    const a = envelope(lt, scene.length, 1, next?.cut ? 1.3 : 3) * worldAlpha(t)
    const time = s.clock.elapsedTime
    const S = st.current
    const beat = clock.music.beat

    // the tree grows: limbs first, then the twigs reach out
    limbArt.position.copy(base)
    twigArt.position.copy(base)
    refl.forEach((m) => m.position.copy(base))
    limbArt.draw = outCubic(span(t, growAt, 3))
    twigArt.draw = outCubic(span(t, growAt + 1.6, 3.4))
    limbArt.alpha = twigArt.alpha = a
    limbArt.material.uniforms.uGlow.value = 1.0 + beat * 0.25
    limbArt.tick(dt)
    twigArt.tick(dt)
    refl.forEach((m, i) => {
      const src = i ? twigArt : limbArt
      m.visible = src.visible
      m.material.uniforms.uDraw.value = src.material.uniforms.uDraw.value
      m.material.uniforms.uAlpha.value = a * 0.25
      m.material.uniforms.uTime.value = src.material.uniforms.uTime.value
    })

    // blossoms open from the trunk out to the tips
    const bb = bloomGeo.attributes.aBright.array
    const bs = bloomGeo.attributes.aSize.array
    tree.blossoms.forEach((b, i) => {
      const k = outCubic(span(t, growAt + 3 + b.when * 4.5 + (i % 7) * 0.05, 1.2))
      bb[i] = k * a * (0.42 + 0.12 * Math.sin(time * 1.3 + i) + beat * 0.12)
      bs[i] = 0.07 + k * 0.1
    })
    bloomGeo.attributes.aBright.needsUpdate = true
    bloomGeo.attributes.aSize.needsUpdate = true
    bloomMat.uniforms.uScale.value = gl.getDrawingBufferSize(buf).y * 1.1
    bloomMat.uniforms.uAlpha.value = 1

    // petals
    const puff = director.puffAt ?? null // when she blew out her candles
    const storming = puff != null && t > puff && t < puff + 9
    const leap = span(lt, scene.length - 3.6, 2.5)
    const head = input.head
    if (!storming) S.placedStorm = false
    if (storming && !S.placedStorm) {
      // the gust: petals lift off all around her, as if blown from her breath
      S.placedStorm = true
      petals.forEach((p) => {
        if (!p.storm) return
        p.p.set(head.x + Math.cos(p.ang) * p.r * 0.3, 0.3 + Math.random() * 0.6, head.z + Math.sin(p.ang) * p.r * 0.3)
        p.life = 0.001
      })
    }
    const ready = t > growAt + 5
    petals.forEach((p, i) => {
      if (p.life <= 0 || p.p.y < 0 || p.life > 14) {
        // a new petal lets go from the blossoms
        if (!ready) {
          p.p.y = -10
          return
        }
        const b = tree.blossoms[(Math.random() * tree.blossoms.length) | 0]
        p.p.copy(b.p).add(base)
        p.v.set(0, 0, 0)
        p.life = 0.001
      }
      p.life += dt
      if (storming && p.storm) {
        // swirl round her, rising and falling, the swirl easing off over time
        const k = 1 - span(t, puff + 5, 4)
        p.ang += dt * (1.4 + 0.6 / p.r) * k
        const target = V(head.x + Math.cos(p.ang) * p.r, p.h + Math.sin(time * 1.3 + i) * 0.25, head.z + Math.sin(p.ang) * p.r)
        p.v.lerp(target.sub(p.p).multiplyScalar(2.2), 1 - Math.exp(-dt * 3 * k))
      } else {
        // drifting on a breeze towards her, fluttering down
        p.v.lerp(V(0.25 + Math.sin(time * 0.7 + i) * 0.15, -0.22 + Math.sin(time * 2 + i) * 0.08, 0.32), 1 - Math.exp(-dt * 1.5))
      }
      if (leap > 0) p.v.y += dt * 3 * leap // up and away with the candles
      p.p.addScaledVector(p.v, dt)
      p.rot.addScaledVector(p.spin, dt)
      dummy.position.copy(p.p)
      dummy.rotation.set(p.rot.x, p.rot.y, p.rot.z)
      dummy.scale.setScalar(p.p.y < -5 ? 0.0001 : 1)
      dummy.updateMatrix()
      petalsRef.current.setMatrixAt(i, dummy.matrix)
    })
    petalsRef.current.instanceMatrix.needsUpdate = true
    petalMat.opacity = 0.95 * a
  })

  return (
    <>
      <primitive object={limbArt} />
      <primitive object={twigArt} />
      {refl.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      <points geometry={bloomGeo} material={bloomMat} position={base} frustumCulled={false} renderOrder={44} />
      <instancedMesh ref={petalsRef} args={[petalGeo, petalMat, PETALS]} frustumCulled={false} renderOrder={46} />
    </>
  )
}
