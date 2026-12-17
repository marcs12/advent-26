import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { input, nearestHand } from '../input'

const DEFAULT = new THREE.Vector3()
const fwd = new THREE.Vector3()

/**
 * Where the falling light should land: just above her palm if a hand is
 * tracked (the one nearest the light), otherwise in front of her chest.
 * Smoothed so hand jitter never jerks the light.
 */
export function useHandTarget(near) {
  const target = useRef(new THREE.Vector3(0, 1.1, -0.45))
  const seen = useRef(false)

  useFrame((_, dt) => {
    fwd.copy(input.dir)
    fwd.y = 0
    fwd.normalize()
    DEFAULT.copy(input.head).addScaledVector(fwd, 0.42)
    DEFAULT.y -= 0.28
    const n = nearestHand(near ? near() : DEFAULT)
    const goal = n ? n.hand.palm.clone().setY(n.hand.palm.y + 0.07) : DEFAULT
    seen.current = !!n
    target.current.lerp(goal, Math.min(1, dt * 4))
  })

  return { target, handSeen: seen }
}
