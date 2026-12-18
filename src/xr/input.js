import * as THREE from 'three'

/**
 * Everything she's doing right now, updated once per frame by <InputTracker/>.
 *  head / dir   where she is and where she's looking
 *  hands[0|1]   left / right: fingertip, palm, pinch (0..1), velocity
 * On the Mac preview the mouse is a hand (click = pinch).
 */
function makeHand() {
  return {
    active: false,
    tip: new THREE.Vector3(),
    palm: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    pinch: 0,
    pinching: false,
    justPinched: false,
    grabbing: null, // the thing she's holding (so pinching it doesn't also paint)
    out: 0, // 0..1: how much this hand is "held out" in front of her
    outFor: 0, // seconds it's been held out
    _prev: new THREE.Vector3(),
  }
}

export const input = {
  head: new THREE.Vector3(0, 1.4, 0),
  dir: new THREE.Vector3(0, 0, -1),
  hands: [makeHand(), makeHand()],
  xr: false,
  preview: false, // the Mac preview is running (mouse = hand, arrow keys = head)
}

const tmp = new THREE.Vector3()
if (typeof window !== 'undefined') window.__input = input // handy for checking in the console

/**
 * A hand held out in front of her (palm or controller): forward of her body,
 * below her eyes, and fairly still. Works the same with hands or controllers.
 */
export function measureHeldOut(h, dt) {
  if (!h.active) {
    h.out = 0
    h.outFor = 0
    return
  }
  const dx = h.palm.x - input.head.x
  const dz = h.palm.z - input.head.z
  const fwd = dx * input.dir.x + dz * input.dir.z // how far in front of her
  const below = input.head.y - h.palm.y
  const still = 1 - smooth(0.35, 0.9, h.vel.length())
  const v = smooth(0.15, 0.3, fwd) * smooth(0.0, 0.12, below) * (1 - smooth(0.75, 0.95, below)) * still
  h.out += (v - h.out) * Math.min(1, dt * 8)
  h.outFor = h.out > 0.5 ? h.outFor + dt : 0
}

/** The hand she's holding out (held for at least `secs`), or null. */
export function heldOutHand(secs = 0.3) {
  let best = null
  for (const h of input.hands) if (h.active && h.outFor >= secs && (!best || h.out > best.out)) best = h
  return best
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** How directly she's looking at a point: 1 = dead centre, 0 = outside `deg`. */
export function gaze(pos, deg = 14) {
  tmp.subVectors(pos, input.head).normalize()
  const angle = THREE.MathUtils.radToDeg(Math.acos(Math.max(-1, Math.min(1, tmp.dot(input.dir)))))
  return 1 - smooth(deg * 0.35, deg, angle)
}

/** Closest active hand to a point (fingertip), or null. */
export function nearestHand(pos, maxDist = Infinity) {
  let best = null
  let bestD = maxDist
  for (const h of input.hands) {
    if (!h.active) continue
    const d = h.tip.distanceTo(pos)
    if (d < bestD) {
      bestD = d
      best = h
    }
  }
  return best ? { hand: best, dist: bestD } : null
}

/** Unit direction (on the floor plane) for an angle in degrees: 0 = in front, 90 = to her right, 180 = behind. */
export function around(deg, dist, y = 1.4) {
  const a = THREE.MathUtils.degToRad(deg)
  return new THREE.Vector3(Math.sin(a) * dist, y, -Math.cos(a) * dist)
}
