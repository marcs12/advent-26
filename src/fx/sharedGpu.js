// One WebGPU device shared by the always-on UI effects (door glow, LED lights).
// Rejects when the phone has no WebGPU — every effect has a CSS fallback.
import { init } from 'vgpu'

let gpuPromise = null

export function sharedGpu() {
  if (!gpuPromise) {
    gpuPromise = (async () => {
      if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
        throw new Error('WebGPU not available')
      }
      return init()
    })()
  }
  return gpuPromise
}
