import * as THREE from 'three'
import { TIMELINE } from './timeline'
import { inCubic, outCubic, span } from './ease'

/**
 * Shared choreography. Scenes add "guides" (where the lights should lead her
 * eyes next); the fairy lights and the transition veil read from here.
 */
export const director = {
  guides: [], // { pos: Vector3, start, end }
  drawings: {}, // scene index → LineArt[] (so transitions can turn lines into flowing light)
  ripples: [], // film times when a ripple should run across the floor (e.g. a gate igniting)
}

/** 0→1→0 around each place change (the moment the light flows between places). */
export function flowAt(t, width = 0.9) {
  let v = 0
  for (const s of TIMELINE) {
    if (!s.cut) continue
    const d = (t - s.start) / width
    if (Math.abs(d) < 3) v = Math.max(v, Math.exp(-d * d))
  }
  return v
}

export function addGuide(pos, start, end) {
  const g = { pos: pos.clone(), start, end }
  director.guides.push(g)
  return () => {
    const i = director.guides.indexOf(g)
    if (i >= 0) director.guides.splice(i, 1)
  }
}

export function activeGuide(t) {
  let best = null
  for (const g of director.guides) if (t >= g.start && t <= g.end && (!best || g.start > best.start)) best = g
  return best
}

/**
 * (Kept for the fairy lights: how strongly they gather around her at a
 * place change. Builds slowly, peaks at the change, releases.)
 */
const IN = 0.9
const HOLD = 0.15
const OUT = 1.0
export function veilAt(t) {
  let v = 0
  for (const s of TIMELINE) {
    if (!s.cut) continue
    const d = t - s.start
    if (d < -IN || d > HOLD + OUT) continue
    const x = d < 0 ? inCubic(span(d, -IN, IN)) : d < HOLD ? 1 : 1 - outCubic(span(d, HOLD, OUT))
    v = Math.max(v, x)
  }
  return v
}

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z)
