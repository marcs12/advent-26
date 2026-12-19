import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { XR, createXRStore, useXR } from '@react-three/xr'
import { FilmContext, useFilm } from './FilmContext'
import { createFilmClock } from './clock'
import { input } from './input'
import { TIMELINE, RUNTIME, SONG_START, sceneAt, formatTime } from './timeline'
import World from './scene/World'
import Landmarks from './scene/Landmarks'
import Scenes from './scene/Scenes'
import Scenery from './scene/Scenery'
import DoorStars from './scene/DoorStars'
import Flow from './scene/Flow'
import Gates from './scene/Gates'
import Trains from './scene/Train'
import FairyLights from './scene/FairyLights'
import InputTracker from './scene/InputTracker'
import Moments from './scene/Moments'
import Prelude from './scene/Prelude'
import { beginPrelude, skipPrelude } from './prelude'
import { micPermission, openMic, closeMic } from './mic'
import { initSfx } from './sfx'
import Atmosphere from './scene/Atmosphere'
import Chefs from './scene/Chef'
import './xr.css'

// immersive-ar = a fully virtual world we draw ourselves, with her real room
// hidden behind it, so the ending can dissolve back into reality.
const store = createXRStore({
  hand: false,
  controller: false,
  emulate: false,
  offerSession: false,
  frameRate: 'high',
  foveation: 0.5,
  // Only ask for hands. Room scanning features would pop up a permission
  // prompt on the Quest and break the moment.
  handTracking: true,
  meshDetection: false,
  planeDetection: false,
  anchors: false,
  hitTest: false,
  domOverlay: false,
  layers: false,
})

// When she blows the light away, the song swells in over this long
const SONG_FADE_IN = 5

export default function XRApp() {
  const clock = useMemo(() => createFilmClock(), [])
  const [mode, setMode] = useState('menu') // 'menu' | 'xr' | 'preview'
  const [support, setSupport] = useState({ ar: false, vr: false })
  const [loading, setLoading] = useState(false)
  const [micState, setMicState] = useState('unknown')

  useEffect(() => {
    const xr = navigator.xr
    if (!xr) return
    Promise.all([xr.isSessionSupported('immersive-ar'), xr.isSessionSupported('immersive-vr')])
      .then(([ar, vr]) => setSupport({ ar, vr }))
      .catch(() => {})
  }, [])
  useEffect(() => {
    micPermission().then(setMicState)
  }, [])

  useEffect(
    () =>
      store.onSessionEnd(() => {
        clock.stop()
        skipPrelude()
        closeMic()
        setMode('menu')
      }),
    [clock],
  )

  async function enter() {
    setLoading(true)
    try {
      await clock.unlockAudio() // must happen inside the tap
      initSfx(clock.context)
      // The mic was allowed before: open it quietly (no prompt), for the light she blows on
      if (micState === 'granted') openMic(clock.context)
      const session = support.ar ? await store.enterAR() : await store.enterVR()
      if (!session) throw new Error('no session')
      clock.stop()
      setMode('xr')
      beginPrelude(() => clock.start(0, { fadeIn: SONG_FADE_IN }))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  async function preview() {
    await clock.unlockAudio()
    initSfx(clock.context)
    const q = new URLSearchParams(location.search)
    const t = Number(q.get('t')) || 0
    input.preview = true
    setMode('preview')
    if (!t && !q.has('noprelude')) {
      // From the top: the light to blow on first (hold Space, or blow into the Mac's mic)
      clock.stop()
      if ((await micPermission()) === 'granted') openMic(clock.context)
      beginPrelude(() => clock.start(0, { fadeIn: SONG_FADE_IN }))
      return
    }
    skipPrelude()
    clock.start(t)
    // ?t=12.8&pause freezes on that exact frame (handy for checking a moment)
    if (q.has('pause')) clock.pause()
  }

  const canXR = support.ar || support.vr

  // Asking for the mic inside the headset would interrupt the moment, so it's asked here, once.
  async function allowMic() {
    await clock.unlockAudio()
    initSfx(clock.context)
    const ok = await openMic(clock.context)
    closeMic()
    setMicState(ok ? 'granted' : 'denied')
  }

  return (
    <FilmContext.Provider value={{ clock }}>
      <Canvas
        className={`xr-canvas ${mode === 'preview' ? 'is-preview' : ''}`}
        gl={{ alpha: true, antialias: true }}
        camera={{ position: [0, 1.4, 0], fov: 70, near: 0.05, far: 200 }}
        dpr={[1, 2]}
      >
        <XR store={store}>
          <Suspense fallback={null}>
            <InputTracker />
            <FilmTicker />
            <Prelude />
            <World />
            <Landmarks />
            <Scenery />
            <DoorStars />
            <Scenes />
            <Moments />
            <FairyLights />
            <Gates />
            <Trains />
            <Atmosphere />
            <Chefs />
            <Flow />
            <PreviewCamera />
          </Suspense>
        </XR>
      </Canvas>

      {mode === 'menu' && (
        <main className="xr-menu">
          <p className="xr-menu__kicker">Door 25</p>
          <h1 className="xr-menu__title">Put the headset on.</h1>
          {canXR ? (
            <button className="xr-menu__enter" onClick={enter} disabled={loading}>
              {loading ? 'Loading…' : 'Enter'}
            </button>
          ) : (
            <p className="xr-menu__note">Open this page in the Quest browser.</p>
          )}
          {canXR && micState === 'prompt' && (
            <button className="xr-menu__mic" onClick={allowMic}>
              First, allow the microphone <span>(for one little moment)</span>
            </button>
          )}
          <button className="xr-menu__preview" onClick={preview}>
            Watch a preview here
          </button>
        </main>
      )}

      {mode === 'preview' && <PreviewHud clock={clock} onExit={() => (clock.stop(), skipPrelude(), closeMic(), (input.preview = false), setMode('menu'))} />}
    </FilmContext.Provider>
  )
}

/** Drives the music cues every frame. */
function FilmTicker() {
  const { clock } = useFilm()
  const scene = useThree((s) => s.scene)
  useEffect(() => void (window.__scene = scene), [scene]) // handy for checking in the console
  useFrame((_, dt) => clock.tick(dt))
  return null
}

/**
 * Mac preview: arrow keys / WASD turn your head (she can look all around),
 * the mouse is her hand (click = pinch). `?look=180` starts facing behind,
 * `?pitch=30` looking up.
 */
function PreviewCamera() {
  const inXR = useXR((s) => s.session != null)
  const { camera } = useThree()
  const view = useRef({ yaw: 0, pitch: 0, keys: new Set() })

  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const look = Number(q.get('look'))
    const pitch = Number(q.get('pitch'))
    if (look) view.current.yaw = -THREE.MathUtils.degToRad(look)
    if (pitch) view.current.pitch = THREE.MathUtils.degToRad(pitch)
    const k = view.current.keys
    const down = (e) => k.add(e.key.toLowerCase())
    const up = (e) => k.delete(e.key.toLowerCase())
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('keyup', up)
    }
  }, [])

  useFrame((_, dt) => {
    if (inXR || !input.preview) return
    const v = view.current
    const k = v.keys
    const turn = 1.6 * dt
    if (k.has('arrowleft') || k.has('a')) v.yaw += turn
    if (k.has('arrowright') || k.has('d')) v.yaw -= turn
    if (k.has('arrowup') || k.has('w')) v.pitch = Math.min(1.2, v.pitch + turn)
    if (k.has('arrowdown') || k.has('s')) v.pitch = Math.max(-1.0, v.pitch - turn)
    camera.position.set(0, 1.4, 0)
    camera.rotation.set(v.pitch, v.yaw, 0, 'YXZ')
  })
  return null
}

function PreviewHud({ clock, onExit }) {
  const [, force] = useState(0)
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [])
  const t = clock.time()
  const current = sceneAt(t)
  return (
    <div className="xr-hud">
      <div className="xr-hud__row">
        <b>{formatTime(t)}</b> / {formatTime(RUNTIME)}
        <span title="Position in the song file">♪ {formatTime(t + SONG_START)}</span>
        {!clock.hasSong && <span className="xr-hud__warn">no song file</span>}
        <span className="xr-hud__scene">
          {current.index + 1}/{TIMELINE.length} · {current.place ?? current.title ?? current.type}
        </span>
        <button onClick={() => (skipPrelude(), clock.running ? clock.pause() : clock.resume())}>
          {clock.running ? 'Pause' : 'Play'}
        </button>
        <button onClick={onExit}>Exit</button>
      </div>
      <div className="xr-hud__scenes">
        {TIMELINE.map((s) => (
          <button
            key={s.index}
            className={s.index === current.index ? 'is-current' : ''}
            style={{ flexGrow: s.length }}
            onClick={() => (skipPrelude(), clock.seek(s.start))}
            title={`${s.place ?? s.title ?? s.type} · ${s.from} · ${s.length.toFixed(1)}s`}
          >
            {s.index + 1}
          </button>
        ))}
      </div>
    </div>
  )
}
