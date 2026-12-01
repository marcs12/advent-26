// WebGPU string lights. Throws if WebGPU isn't available (CSS fallback takes over).
import { effect, frame, surface } from 'vgpu'
import { sharedGpu } from './sharedGpu'
import ledWgsl from './led-string.wgsl'
import { LED_GEOMETRY } from './ledGeometry'


export async function createLedString(canvas) {
  const gpu = await sharedGpu()
  const output = surface(gpu, canvas, { dpr: [1, 2] })
  const fx = effect(gpu, ledWgsl, { label: 'led-string' })
  await fx.compile({ colors: [output.format] })

  let raf = 0
  let running = false
  let last = 0
  const start = performance.now()

  const draw = (now) => {
    raf = requestAnimationFrame(draw)
    if (now - last < 33 || document.hidden) return // ~30 fps is plenty for lights
    last = now
    const dpr = output.size[0] / Math.max(1, canvas.clientWidth)
    const t = (now - start) / 1000
    fx.set({
      lights: {
        resolution: output.size,
        time: t,
        count: Math.max(4, Math.round(canvas.clientWidth / LED_GEOMETRY.spacing)),
        sag: LED_GEOMETRY.sag * dpr,
        top: LED_GEOMETRY.top * dpr,
        swags: LED_GEOMETRY.swags,
        power: Math.min(1, t / 1.2),
      },
    })
    frame(gpu, (f) => f.pass({ target: output, clear: [0, 0, 0, 1] }, (enc) => enc.draw(fx)))
  }

  return {
    start() {
      if (running) return
      running = true
      raf = requestAnimationFrame(draw)
    },
    stop() {
      running = false
      cancelAnimationFrame(raf)
    },
    dispose() {
      this.stop()
    },
  }
}
