import { Suspense, lazy, useMemo } from 'react'
import { useFilm } from '../FilmContext'
import { TIMELINE } from '../timeline'
import { clip } from '../film'
import AnimatedText from './AnimatedText'
import Photo from './Photo'
// Spark (3D splats) is big, so it only loads if a scene actually has a splat
const Splat = lazy(() => import('./Splat'))

const BLUSH = '#f3d9c9'

export default function Scenes() {
  return TIMELINE.map((scene) => {
    const Scene = { opening: Opening, place: Place, december: December, finale: Finale }[scene.type]
    return Scene ? <Scene key={scene.index} scene={scene} /> : null
  })
}

/** Stars light up (DoorStars), then the title writes itself in. */
function Opening({ scene }) {
  const S = scene.start
  const E = scene.end
  return (
    <>
      <AnimatedText font="title" size={0.24} position={[0, 1.6, -3]} start={S + 12.5} end={E - 0.4} inDur={2.4} outDur={1.4}>
        {scene.title}
      </AnimatedText>
      <AnimatedText font="sans" size={0.06} color={BLUSH} position={[0, 1.38, -3]} start={S + 14.2} end={E - 0.6} inDur={1.4} spread={0.3}>
        {scene.subtitle}
      </AnimatedText>
      {scene.hint && (
        <AnimatedText font="italic" size={0.05} color={BLUSH} position={[0, 1.08, -2.2]} start={S + 16} end={E - 0.4} inDur={2} spread={0.6}>
          {scene.hint}
        </AnimatedText>
      )}
    </>
  )
}

/**
 * Where photos float: all around her, not lined up in front.
 * 'around' starts in front and fans out to the sides and behind;
 * 'behind' puts them all behind her (the guide lights make her turn).
 */
const ANGLES = {
  around: [0, -52, 52, -105, 105, 160, -160],
  behind: [180, 148, -148, 118, -118, 180],
  sides: [-68, 68, 180, -125, 125],
}
function layout(n, kind = 'around') {
  const angles = ANGLES[kind] ?? ANGLES.around
  return Array.from({ length: n }, (_, i) => ({
    angle: angles[i % angles.length] + (i >= angles.length ? 20 : 0),
    dist: i % 2 ? 2.9 : 2.35,
    y: i % 2 ? 1.55 : 1.36,
  }))
}

/**
 * A place. It opens behind the light veil: the name writes in, the guide
 * lights lead her eyes to each memory as it arrives around her, her small
 * moment happens (Moments.jsx), then your line.
 */
/** Photos, then videos (by file name; ones not added yet are skipped). */
function memories(scene) {
  const photos = (scene.photos ?? []).map((p) => (typeof p === 'string' ? { src: p } : p))
  const videos = (scene.videos ?? [])
    .map((v) => (typeof v === 'string' ? { video: v } : v))
    .map((v) => ({ ...v, video: clip(v.video) }))
    .filter((v) => v.video)
  return [...photos, ...videos]
}

function Place({ scene }) {
  const { clock } = useFilm()
  const S = scene.start
  const E = scene.end
  const L = scene.length
  const photos = useMemo(() => memories(scene), [scene])
  const spots = useMemo(() => layout(photos.length, scene.layout), [photos.length, scene.layout])

  const photosIn = 4.2
  const lineAt = Math.max(9, L * 0.45)
  const gap = photos.length ? Math.min(3, (lineAt - photosIn) / photos.length) : 0
  const sub = [scene.where, scene.when].filter(Boolean).join(' · ')

  return (
    <>
      <AnimatedText font="title" size={scene.place.length > 16 ? 0.15 : 0.19} position={[0, 1.58, -2.5]} start={S + 0.8} end={S + 7.4} inDur={1.8}>
        {scene.place}
      </AnimatedText>
      <AnimatedText font="sans" size={0.055} color={BLUSH} position={[0, 1.4, -2.5]} start={S + 1.7} end={S + 7.2} inDur={1.3} spread={0.35}>
        {sub}
      </AnimatedText>

      {scene.splat && (
        <Suspense fallback={null}>
          <Splat url={scene.splat} film={clock} start={S + 0.6} end={E} {...(scene.splatPose ?? {})} />
        </Suspense>
      )}

      {photos.map((item, i) => {
        return (
          <Photo
            key={(item.src ?? item.video) + i}
            {...item}
            tint={scene.mood?.[2]}
            seed={scene.index * 10 + i}
            {...spots[i]}
            height={item.src ? (i % 2 ? 1.1 : 0.9) : 1.15}
            film={clock}
            start={S + photosIn + i * gap}
            end={E - 0.15}
          />
        )
      })}

      {scene.hint && (
        <AnimatedText
          font="italic"
          size={0.05}
          color={BLUSH}
          position={[0, 0.98, -1.5]}
          start={S + (scene.hintAt ?? 7.6)}
          end={S + Math.min((scene.hintAt ?? 7.6) + 6, lineAt - 0.2)}
          inDur={1.8}
          spread={0.6}
        >
          {scene.hint}
        </AnimatedText>
      )}

      {scene.line && (
        <AnimatedText
          font="italic"
          size={0.085}
          maxWidth={1.8}
          position={[0, photos.length ? 0.74 : 1.35, photos.length ? -2.2 : -2.5]}
          start={S + lineAt}
          end={E - 0.3}
          inDur={2.6}
          spread={0.7}
        >
          {scene.line}
        </AnimatedText>
      )}
    </>
  )
}

/** The stars become a rose (DoorStars). Words, and the last photos. */
function December({ scene }) {
  const { clock } = useFilm()
  const S = scene.start
  const E = scene.end
  const photos = useMemo(() => memories(scene), [scene])
  // While you dance, your photos through the years appear one after another,
  // all around you (golden-angle spacing, so they never bunch up), each
  // staying a while, slowly circling with you, then drifting off.
  const windows = useMemo(() => {
    const n = photos.length
    const from = S + 9
    const avail = E - 1 - from
    let life = Math.min(9, avail)
    let gap = n > 1 ? Math.min(3, Math.max(0.9, (avail - life) / (n - 1))) : 0
    if (n > 1 && gap * (n - 1) + life > avail) life = Math.max(4, avail - gap * (n - 1))
    return photos.map((_, i) => {
      const angle = ((i * 137.5 + 40) % 360) - 180
      return {
        angle: Math.abs(angle) < 30 ? angle + Math.sign(angle || 1) * 45 : angle, // keep the space in front for you two
        dist: 2.5 + (i % 3) * 0.25,
        y: 1.3 + ((i * 0.37) % 1) * 0.45,
        start: from + i * gap,
        end: Math.min(E - 0.3, from + i * gap + life),
      }
    })
  }, [photos, S, E])
  const [first, second] = scene.lines
  return (
    <>
      <AnimatedText font="title" size={0.17} position={[0, 1.3, -2.4]} start={S + 1} end={S + 10} inDur={2}>
        {first}
      </AnimatedText>
      <AnimatedText font="italic" size={0.09} position={[0, 1.12, -2.4]} start={S + 2.6} end={S + 10} inDur={2.2}>
        {second}
      </AnimatedText>
      {scene.dance && (
        <AnimatedText font="title" size={0.11} color="#ffd1e0" position={[0, 1.62, -1.9]} start={S + 10.5} end={S + 22} inDur={2.6} spread={0.7}>
          {scene.dance}
        </AnimatedText>
      )}
      {photos.map((item, i) => (
        <Photo
          key={(item.src ?? item.video) + i}
          {...item}
          tint={scene.mood?.[2]}
          seed={90 + i}
          angle={windows[i].angle}
          dist={windows[i].dist}
          y={windows[i].y}
          height={item.src ? 0.85 : 1}
          orbit={2.2}
          guide={false}
          inDur={2.2}
          outDur={2}
          film={clock}
          start={windows[i].start}
          end={windows[i].end}
        />
      ))}
    </>
  )
}

/** The light comes down (DoorStars), the world dissolves (Sky), last words. */
function Finale({ scene }) {
  const S = scene.start
  const E = scene.end
  return (
    <>
      <AnimatedText font="serif" size={0.12} position={[0, 1.65, -2.8]} start={S + 1} end={S + 11} inDur={2.4} lineHeight={1.25}>
        {scene.lines.join('\n')}
      </AnimatedText>
      <AnimatedText font="title" size={0.13} position={[0, 1.6, -2.4]} start={S + 16} end={E - 0.2} inDur={2.6} outDur={2.2}>
        {scene.last}
      </AnimatedText>
    </>
  )
}
