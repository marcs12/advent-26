import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark'
import { outExpo, inExpo, span } from '../ease'

/**
 * A 3D memory (Gaussian splat) — e.g. one of your photos turned 3D with
 * Apple SHARP (scripts/sharp-photos.sh). She can lean and look around it.
 */
let spark = null
function useSpark() {
  const { gl, scene } = useThree()
  useEffect(() => {
    if (!spark) {
      spark = new SparkRenderer({ renderer: gl })
      scene.add(spark)
    }
  }, [gl, scene])
}

export default function Splat({ url, position = [0, 1.4, -2.4], rotation = [0, 0, 0], scale = 1, film, start, end, inDur = 2.5, outDur = 1.6 }) {
  useSpark()
  const mesh = useMemo(() => new SplatMesh({ url }), [url])
  const ref = useRef()
  useEffect(() => () => mesh.dispose?.(), [mesh])

  useFrame(() => {
    const t = film.time()
    const a = outExpo(span(t, start, inDur))
    const out = end != null ? inExpo(span(t, end - outDur, outDur)) : 0
    mesh.visible = a > 0.001 && out < 1
    mesh.opacity = a * (1 - out)
    const s = scale * (0.92 + 0.08 * a)
    mesh.scale.setScalar(s)
  })

  return <primitive ref={ref} object={mesh} position={position} rotation={rotation} />
}
