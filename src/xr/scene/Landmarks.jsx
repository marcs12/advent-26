import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useFilm } from '../FilmContext'
import { TIMELINE, envelope, worldAlpha } from '../timeline'
import { outExpo, span } from '../ease'
import { LineArt } from './LineArt'
import { DRAWINGS } from './drawings'
import { director } from '../director'
import { inCubic } from '../ease'

/**
 * Each place drawn in glowing lines around her. The lines draw themselves
 * on as she arrives (fast, then easing out), layer by layer from far to
 * near, and fade when she leaves.
 */
export default function Landmarks() {
  return TIMELINE.filter((s) => s.draw).flatMap((s) =>
    [].concat(s.draw).map((name) => <Drawing key={s.index + name} scene={s} name={name} />),
  )
}

function Drawing({ scene, name }) {
  const { clock } = useFilm()
  const color = useMemo(() => {
    const acc = new THREE.Color(scene.mood?.[2] ?? '#ffe2c0')
    return acc.lerp(new THREE.Color('#ffffff'), 0.35)
  }, [scene])
  const arts = useMemo(
    () =>
      (DRAWINGS[name]?.() ?? []).map((layer) => {
        const art = new LineArt(layer.strokes, { width: layer.width, color })
        art.userData.delay = layer.delay ?? 0
        // Its reflection in the mirror floor: the same lines, upside down, faint
        const ref = new THREE.Mesh(art.geometry, art.material.clone())
        ref.scale.y = -1
        ref.frustumCulled = false
        ref.renderOrder = 39
        art.userData.ref = ref
        return art
      }),
    [name, color],
  )
  const next = TIMELINE[scene.index + 1]
  const holdInto = scene.drawHold ?? 0 // keep it into the next scene (seconds)
  // Let the transitions find these lines
  useMemo(() => {
    const list = (director.drawings[scene.index] ??= [])
    list.push(...arts)
  }, [arts, scene.index])

  useFrame((_, dt) => {
    const t = clock.time()
    const beat = clock.music.beat
    const lt = t - scene.start
    const L = scene.length + holdInto
    const flowsOut = next?.cut && !holdInto
    // In: the light arrives (Flow.jsx), then the lines draw on where it lands.
    // Out: the lines un-draw as their light streams away to the next place.
    const a = envelope(lt, L, scene.cut ? 0.9 : 2.5, flowsOut ? 1.3 : 2.5) * worldAlpha(t) * (1 - span(lt, (scene.clearAt ?? Infinity) + 2, 1))
    // clearAt: the drawing leaves early (December's gazebo, to make room for the rose)
    const clear = scene.clearAt != null ? inCubic(span(lt, scene.clearAt, 2.6)) : 0
    const undraw = Math.max(clear, flowsOut ? inCubic(span(lt, L - 1.5, 1.3)) : 0)
    for (const art of arts) {
      art.alpha = a
      if (a <= 0) continue
      const delay = scene.cut ? 0.55 + art.userData.delay * 0.6 : 0.4 + art.userData.delay
      art.draw = outExpo(span(lt, delay, 3)) * (1 - undraw)
      // the lines breathe with the song
      art.material.uniforms.uGlow.value = 1 + beat * 0.45
      art.tick(dt)
      const ru = art.userData.ref.material.uniforms
      ru.uDraw.value = art.draw
      ru.uAlpha.value = a * 0.28
      ru.uTime.value = art.material.uniforms.uTime.value
      ru.uGlow.value = 0.7
    }
    for (const art of arts) art.userData.ref.visible = art.visible
  })

  return arts.map((art, i) => (
    <group key={i}>
      <primitive object={art} />
      <primitive object={art.userData.ref} />
    </group>
  ))
}
