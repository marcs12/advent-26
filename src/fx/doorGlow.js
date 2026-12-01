// Door-opening glow: a 2D global-illumination pass (radiance cascades) that
// lights up the tapped door, ripples light across every door, then floods the
// screen before the door's contents slide in.
// Pipeline adapted from vgpu's Agent Radiance Cascades example (MIT).
import { effect, frame, sampler, surface, target } from 'vgpu'
import { sharedGpu } from './sharedGpu'
import doorEmittersWgsl from './rc/door-emitters.wgsl'
import jfaInitWgsl from './rc/jfa-init.wgsl'
import jfaPassWgsl from './rc/jfa-pass.wgsl'
import sdfFinalizeWgsl from './rc/sdf-finalize.wgsl'
import radianceCascadeWgsl from './rc/radiance-cascade.wgsl'
import presentWgsl from './rc/present.wgsl'

const HDR = 'rgba16float'
const SEED = 'rgba32float'
const RC_INTERVAL0 = 2
const DIRECTION_BASE = 2 // 4 rays at cascade 0 — light enough for phones
const MAX_SCENE_EDGE = 560
const MAX_DOORS = 25

// Timeline (seconds after the tap)
export const GLOW_TIMING = {
  reveal: 1.05, // when the sheet should open
  flood: [0.85, 1.3], // whole screen brightens
  end: 1.6,
}

function smoother(x) {
  const t = Math.min(1, Math.max(0, x))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function sceneSize(width, height) {
  const scale = Math.min(1, MAX_SCENE_EDGE / Math.max(width, height, 1))
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}

function createScene(gpu, size) {
  const [width, height] = size
  const cascadeCount = Math.min(
    6,
    Math.max(5, Math.ceil(Math.log(1 + (3 * Math.hypot(width, height)) / RC_INTERVAL0) / Math.log(4))),
  )
  const coarsest = 2 ** (cascadeCount - 1)
  const atlas = [
    Math.ceil(width / coarsest) * coarsest * DIRECTION_BASE,
    Math.ceil(height / coarsest) * coarsest * DIRECTION_BASE,
  ]
  const jumpCount = Math.ceil(Math.log2(Math.max(width, height, 2)))
  const jumps = [...Array.from({ length: jumpCount }, (_, i) => Math.max(1, 2 ** (jumpCount - i - 1))), 1, 1]

  const targets = {
    emitter: target(gpu, { size, format: HDR }),
    jfa: [target(gpu, { size, format: SEED }), target(gpu, { size, format: SEED })],
    sdf: target(gpu, { size, format: HDR }),
    cascades: [target(gpu, { size: atlas, format: HDR }), target(gpu, { size: atlas, format: HDR })],
  }

  return {
    size,
    cascadeCount,
    jumps,
    ...targets,
    effects: {
      doors: effect(gpu, doorEmittersWgsl),
      jfaInit: effect(gpu, jfaInitWgsl),
      jfaSteps: jumps.map(() => effect(gpu, jfaPassWgsl)),
      sdfFinalize: effect(gpu, sdfFinalizeWgsl),
      cascade: Array.from({ length: cascadeCount }, () => effect(gpu, radianceCascadeWgsl)),
      present: effect(gpu, presentWgsl),
    },
    sampler: sampler(gpu, {
      minFilter: 'linear',
      magFilter: 'linear',
      addressModeU: 'clamp-to-edge',
      addressModeV: 'clamp-to-edge',
    }),
  }
}

async function compileScene(scene, outputFormat) {
  const e = scene.effects
  await Promise.all([
    e.doors.compile({ colors: [HDR] }),
    e.jfaInit.compile({ colors: [SEED] }),
    ...e.jfaSteps.map((s) => s.compile({ colors: [SEED] })),
    e.sdfFinalize.compile({ colors: [HDR] }),
    ...e.cascade.map((s) => s.compile({ colors: [HDR] })),
    e.present.compile({ colors: [outputFormat] }),
  ])
}

function destroyScene(scene) {
  for (const t of [scene.emitter, ...scene.jfa, scene.sdf, ...scene.cascades]) {
    try { t.destroy?.() } catch { /* ignore */ }
  }
}

function renderLighting(gpu, scene, time, layout) {
  const { effects } = scene
  const passes = []

  effects.doors.set({
    doors: {
      size: scene.size,
      time,
      count: layout.rects.length,
      selected: layout.selected,
      rects: layout.padded,
    },
  })
  passes.push({ target: scene.emitter, effect: effects.doors })

  effects.jfaInit.set({ emitter: scene.emitter })
  passes.push({ target: scene.jfa[0], effect: effects.jfaInit })
  let read = scene.jfa[0]
  let write = scene.jfa[1]
  scene.jumps.forEach((jump, i) => {
    const s = effects.jfaSteps[i]
    s.set({ jfa: { jump: [jump, 0, 0, 0] }, seeds: read })
    passes.push({ target: write, effect: s })
    ;[read, write] = [write, read]
  })
  scene.jfa = [read, write]

  effects.sdfFinalize.set({ seeds: read })
  passes.push({ target: scene.sdf, effect: effects.sdfFinalize })

  let atlasWrite = scene.cascades[0]
  let atlasRead = scene.cascades[1]
  for (let c = scene.cascadeCount - 1; c >= 0; c--) {
    const s = effects.cascade[c]
    s.set({
      rc: { state: [c, c < scene.cascadeCount - 1 ? 1 : 0, DIRECTION_BASE, 0] },
      sdf_tex: scene.sdf,
      sdf_samp: scene.sampler,
      emitter_tex: scene.emitter,
      emitter_samp: scene.sampler,
      upper_tex: atlasRead,
    })
    passes.push({ target: atlasWrite, effect: s })
    ;[atlasRead, atlasWrite] = [atlasWrite, atlasRead]
  }
  scene.cascades = [atlasRead, atlasWrite]

  frame(gpu, (f) => {
    for (const p of passes) {
      f.pass({ target: p.target, clear: [0, 0, 0, 0] }, (enc) => enc.draw(p.effect))
    }
  })
}

function presentScene(gpu, scene, output, flood) {
  scene.effects.present.set({
    present: { display: [0.92 * (1 + flood * 5), 0, 48, DIRECTION_BASE], lighting: [0.45, 0.004 + flood * 0.9, 0, 0] },
    cascade_tex: scene.cascades[0],
    emitter_tex: scene.emitter,
    sdf_tex: scene.sdf,
    jfa_tex: scene.jfa[0],
    emitter_samp: scene.sampler,
  })
  frame(gpu, (f) => {
    f.pass({ target: output, clear: [0, 0, 0, 1] }, (enc) => enc.draw(scene.effects.present))
  })
}

/** Measures door rects in scene pixels. */
function measureLayout(doorEls, selectedEl, viewport, size) {
  const sx = size[0] / viewport[0]
  const sy = size[1] / viewport[1]
  const toRect = (el) => {
    const r = el.getBoundingClientRect()
    return [r.left * sx, r.top * sy, r.width * sx, r.height * sy]
  }
  const rects = doorEls.slice(0, MAX_DOORS).map(toRect)
  const padded = [...rects]
  while (padded.length < MAX_DOORS) padded.push([0, 0, 0, 0])
  return { rects, padded, selected: toRect(selectedEl) }
}

/**
 * Creates the glow renderer on a full-screen canvas.
 * Throws (rejects) if WebGPU isn't available — callers fall back to CSS.
 */
export async function createDoorGlow(canvas) {
  const gpu = await sharedGpu()
  const output = surface(gpu, canvas, { dpr: 1 })
  let scene = null
  let sceneKey = ''
  let raf = 0

  async function ensureScene() {
    const viewport = [window.innerWidth, window.innerHeight]
    const size = sceneSize(viewport[0], viewport[1])
    const key = size.join('x')
    if (scene && sceneKey === key) return { viewport, size }
    if (scene) destroyScene(scene)
    scene = createScene(gpu, size)
    sceneKey = key
    await compileScene(scene, output.format)
    return { viewport, size }
  }

  // Compile up front so the first tap is instant
  await ensureScene()

  return {
    /**
     * Plays the glow. `onReveal` fires at the bright peak — open the sheet then.
     * Resolves when the light has faded out.
     */
    async play(doorEls, selectedEl, onReveal) {
      cancelAnimationFrame(raf)
      const { viewport, size } = await ensureScene()
      const layout = measureLayout(doorEls, selectedEl, viewport, size)
      const start = performance.now()
      let revealed = false
      let lastChain = -Infinity

      return new Promise((resolve) => {
        const tick = (now) => {
          const t = (now - start) / 1000
          // Lighting chain at ~30 fps, present every frame
          if (now - lastChain > 33) {
            renderLighting(gpu, scene, t, layout)
            lastChain = now
          }
          const flood = smoother((t - GLOW_TIMING.flood[0]) / (GLOW_TIMING.flood[1] - GLOW_TIMING.flood[0]))
          presentScene(gpu, scene, output, flood)

          if (!revealed && t >= GLOW_TIMING.reveal) {
            revealed = true
            onReveal?.()
          }
          if (t < GLOW_TIMING.end) {
            raf = requestAnimationFrame(tick)
          } else {
            resolve()
          }
        }
        raf = requestAnimationFrame(tick)
      })
    },
    dispose() {
      cancelAnimationFrame(raf)
      if (scene) destroyScene(scene)
    },
  }
}
