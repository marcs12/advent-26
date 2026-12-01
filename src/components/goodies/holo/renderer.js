// WebGPU foil renderer, powered by vgpu.
// Loaded lazily by HoloCard — if WebGPU isn't available this throws
// and the card falls back to the CSS foil.
import { init, surface, effect, frameLoop } from 'vgpu'
import foil from './foil.wgsl'

/**
 * @param canvas  the <canvas> inside the card
 * @param state   ref whose .current = { lx, ly, tx, ty, hover }, updated by HoloCard
 */
export async function createFoilRenderer(canvas, state, { overlay = false } = {}) {
  if (!('gpu' in navigator)) throw new Error('WebGPU not available')

  const gpu = await init()
  try {
    const output = surface(gpu, canvas, { dpr: [1, 2] })
    const shader = effect(gpu, foil, {
      label: 'holo-foil',
      set: {
        params: { resolution: output.size, pointer: [0, 0], tilt: [0, 0], hover: 0.4, time: 0, overlay: overlay ? 1 : 0 },
      },
    })
    await shader.compile({ colors: [output.format] })

    const stopResize = output.onResize(() => {
      shader.set({ params: { resolution: output.size } })
    })

    const start = performance.now()
    frameLoop(
      gpu,
      (frame) => {
        const s = state.current
        shader.set({
          params: {
            pointer: [s.lx, s.ly],
            tilt: [s.tx, s.ty],
            hover: s.hover,
            time: (performance.now() - start) / 1000,
          },
        })
        frame.pass(output, shader)
      },
      { fps: 60 },
    )

    return {
      dispose() {
        stopResize()
        gpu.dispose()
      },
    }
  } catch (error) {
    gpu.dispose()
    throw error
  }
}
