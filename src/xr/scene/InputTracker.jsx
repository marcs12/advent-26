import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { input, measureHeldOut } from '../input'

/** Fills `input` every frame from the headset's hands/controllers, or the mouse on the Mac. */
export default function InputTracker() {
  const { gl, camera } = useThree()
  const mouse = useRef({ x: 0, y: 0, down: false, inside: false })
  const ray = useRef(new THREE.Raycaster())

  useEffect(() => {
    const m = mouse.current
    const move = (e) => {
      m.x = (e.clientX / innerWidth) * 2 - 1
      m.y = -(e.clientY / innerHeight) * 2 + 1
      m.inside = true
    }
    const leave = () => (m.inside = false)
    const down = (e) => {
      if (e.target.closest?.('.xr-hud')) return
      m.down = true
    }
    const up = () => (m.down = false)
    addEventListener('pointermove', move)
    addEventListener('pointerdown', down)
    addEventListener('pointerup', up)
    document.addEventListener('pointerleave', leave)
    return () => {
      document.removeEventListener('pointerleave', leave)
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', down)
      removeEventListener('pointerup', up)
    }
  }, [])

  useFrame((_, dt, frame) => {
    camera.getWorldPosition(input.head)
    camera.getWorldDirection(input.dir)
    input.xr = !!(frame && gl.xr.isPresenting)
    const [L, R] = input.hands

    for (const h of input.hands) {
      h._prev.copy(h.tip)
      h.justPinched = false
      h.active = false
    }

    if (input.xr) {
      const ref = gl.xr.getReferenceSpace()
      for (const src of frame.session.inputSources) {
        const h = src.handedness === 'left' ? L : R
        if (src.hand) {
          const tip = frame.getJointPose?.(src.hand.get('index-finger-tip'), ref)
          const thumb = frame.getJointPose?.(src.hand.get('thumb-tip'), ref)
          const palm = frame.getJointPose?.(src.hand.get('middle-finger-metacarpal'), ref)
          if (!tip || !palm) continue
          h.tip.copy(tip.transform.position)
          h.palm.copy(palm.transform.position)
          const d = thumb ? h.tip.distanceTo(thumb.transform.position) : 1
          setPinch(h, 1 - Math.min(1, Math.max(0, (d - 0.012) / 0.03)))
          h.active = true
        } else if (src.gripSpace) {
          const grip = frame.getPose(src.gripSpace, ref)
          if (!grip) continue
          h.palm.copy(grip.transform.position)
          // a little in front of the controller, like a fingertip
          const q = grip.transform.orientation
          h.tip.set(0, 0, -0.06).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)).add(h.palm)
          setPinch(h, src.gamepad?.buttons?.[0]?.value ?? 0)
          h.active = true
        }
      }
    } else if (input.preview) {
      // Mac preview: the mouse is her right hand, 55 cm out along the cursor
      const m = mouse.current
      if (m.inside) {
        ray.current.setFromCamera({ x: m.x, y: m.y }, camera)
        R.tip.copy(ray.current.ray.origin).addScaledVector(ray.current.ray.direction, 0.55)
        R.palm.copy(R.tip)
        setPinch(R, m.down ? 1 : 0)
        R.active = true
      }
    }

    for (const h of input.hands) {
      if (!h.active) continue
      h.vel.subVectors(h.tip, h._prev).divideScalar(Math.max(dt, 1e-3))
      if (h.vel.length() > 8) h.vel.set(0, 0, 0) // first frame after appearing
    }
    for (const h of input.hands) measureHeldOut(h, Math.min(dt, 0.1))
  })

  return null
}

function setPinch(h, v) {
  const was = h.pinching
  h.pinch = v
  h.pinching = v > 0.7 ? true : v < 0.4 ? false : was
  h.justPinched = h.pinching && !was
}
