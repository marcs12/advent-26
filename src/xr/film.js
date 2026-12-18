// ─────────────────────────────────────────────
//  THE FILM: "Poems for Jo"
//
//  One song, one straight story, in a dreamy world drawn in light.
//  Every scene starts at a timestamp IN THE SONG ("m:ss.s"); it lasts until
//  the next one starts. Nothing waits for her, but almost everything
//  responds to her: where she looks, and what her hands do.
//
//  Scene types:
//    'opening'  stars appear one by one, then the title
//    'place'    the place draws itself in light, your photos arrive around her
//    'december' the gazebo returns: the dance; then it lifts away and the stars become a rose
//    'finale'   a light drifts into her hand, the world dissolves → you
//
//  For each place:
//    mood       [sky top, horizon, accent] colours for the dream world
//    draw       line drawings of the place: 'forks' | 'alberta' | 'vancouver-july'
//               | 'vancouver-september' | 'gazebo' | 'sapa'  (or a list)
//    moment     her interactive moments (one or a list): 'comet' | 'snow' | 'cake' | 'sakura' | 'candles' | 'garden' | 'hall'
//               | 'canopy' | 'fireflies' | 'lanterns'. Each plays out on its own
//               if she doesn't interact.
//    hint       a small line inviting her to interact; hintAt = seconds in
//    gate       a light gate before the next place: 'heart' | 'note' | 'infinity' | 'star'.
//               "touch here": when she touches the light it draws the shape, then ignites into the next place.
//    layout     'around' (photos fan out around her) | 'behind' (she has to turn)
//    photos     image imports, or { src, video } — the clip plays while she looks
//    videos     your clips, by file name in src/xr/videos/ (see the README there):
//               'forks-1.mp4', or { video: 'forks-1.mp4', sound: true } to hear it
//               while she looks (the song dips under it). Missing files are skipped,
//               so you can list them before they exist.
//    aurora     true (or 0–1): northern lights in the sky
//    fog        0–1: how much low fog drifts over the floor (mist scenes default to 1)
//    chef       { at: seconds in }: Le Petit Chef cooks her a little glowing heart
//    train      { at: seconds in }: a train drawn in light rolls past in front of her
//    clearAt    seconds in: the drawing and canopy lights leave early (December)
//    roseAt     seconds in: when the stars start gliding into the rose (December)
//    cut        the warm light sweeps in and this place opens behind it
//    scenery    extra particles: mist / fireflies / petals / snow: true
//    splat      optional 3D memory (.splat/.ply), splatPose: { position, rotation, scale }
// ─────────────────────────────────────────────

import p01 from '../assets/media/photo-01.jpg'
import p02 from '../assets/media/photo-02.jpg'
import p03 from '../assets/media/photo-03.jpg'
import p04 from '../assets/media/photo-04.jpg'
import p05 from '../assets/media/photo-05.jpg'
import p06 from '../assets/media/photo-06.jpg'
import p07 from '../assets/media/photo-07.jpg'
import p08 from '../assets/media/photo-08.jpg'
import p09 from '../assets/media/photo-09.jpg'
import p10 from '../assets/media/photo-10.jpg'
import p11 from '../assets/media/photo-11.jpg'

// The song file is NOT in the repo (it's public). Put it at
// src/xr/music/coming-up-roses.mp3 on your Mac. Without it the film plays silently.
const music = import.meta.glob('./music/*.mp3', { eager: true, query: '?url', import: 'default' })

// Your video clips: drop them in src/xr/videos/ and list them by name below.
const clips = import.meta.glob('./videos/*.{mp4,webm,mov,m4v}', { eager: true, query: '?url', import: 'default' })
export function clip(name) {
  const url = clips['./videos/' + name]
  if (!url && import.meta.env.DEV) console.info(`[film] video not added yet: src/xr/videos/${name}`)
  return url ?? null
}

export const SONG = {
  src: music['./music/coming-up-roses.mp3'] ?? null,
  start: '0:37.3', // skips the warm-up; the film begins here
  end: '4:31.4', // last note
}

export const SCENES = [
  {
    from: '0:37.3',
    type: 'opening',
    mood: ['#04051a', '#17143c', '#8c7dff'],
    title: 'Poems for Jo',
    subtitle: 'from Marc',
    hint: 'Look around. Reach out. Everything here is for you.',
    moment: 'comet', // "look up": a comet crosses the sky, splits, and a piece falls to the horizon before the title
    comet: { at: 4.5 }, // seconds in
  },
  {
    from: '0:57.2',
    type: 'place',
    place: 'The Forks',
    where: 'Winnipeg',
    when: 'Valentine’s, 2026',
    cut: true,
    mood: ['#030d1d', '#13355a', '#8fd3ff'],
    draw: 'forks',
    aurora: true, // northern lights over Winnipeg
    scenery: { mist: true },
    moment: ['snow', 'cake'], // Valentine's: hold out your hand → the cake you made together builds itself on her palm; a bite bursts it into hearts
    hint: 'hold out your hand',
    hintAt: 6, // the cake gets the whole scene (no light gate here, so it isn't rushed)
    photos: [], // TODO (Marc): Forks photos
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
    line: 'TODO: one line about the Forks',
  },
  {
    from: '1:19.3',
    type: 'place',
    place: 'Calgary · Banff · Edmonton',
    where: 'Alberta',
    when: 'April 30, your birthday',
    cut: true,
    mood: ['#110a24', '#55294f', '#ffb38a'],
    draw: 'alberta',
    aurora: true, // and over the Rockies
    scenery: { mist: true },
    // her birthday: the candles gather into a ring; one puff blows them out and they dance round her.
    // A cherry tree of light blooms beside the lake, and her puff sends its petals swirling round her.
    moment: ['candles', 'sakura'],
    sakura: { angle: -38, dist: 5.5 }, // where the tree grows (degrees from straight ahead, metres)
    hint: 'make a wish, then blow out your candles',
    hintAt: 8, // the candles gather into a ring in front of her as this appears
    photos: [],
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
    line: 'TODO: one line about Alberta / her birthday',
  },
  {
    // Lands right after the song's first break, like her surprise visit
    from: '1:49.4',
    type: 'place',
    place: 'Vancouver',
    where: 'British Columbia',
    when: 'July: you surprised me',
    cut: true,
    mood: ['#170a22', '#6e2f4c', '#ff9a6b'],
    draw: 'vancouver-july',
    scenery: { fireflies: true },
    layout: 'behind', // she surprised me, so the memories appear behind her
    moment: 'garden', // "look down": flowers of light bloom from her feet out to the horizon
    gardenAt: 10, // when "look down" appears (seconds in)
    gate: 'note', // before the wedding: "touch here" draws a music note
    hint: 'turn around',
    hintAt: 4,
    photos: [p11, p05], // TODO (Marc): July photos (placeholders for now)
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
    line: 'TODO: one line about her surprise visit',
  },
  {
    from: '2:19.0',
    type: 'place',
    place: 'Winnipeg',
    where: 'a wedding, and Le Petit Chef',
    when: 'August',
    cut: true,
    mood: ['#0c0814', '#3d2516', '#ffd38a'],
    draw: 'gazebo',
    moment: 'canopy', // fairy-light strings overhead, petals she can sweep with her hand
    chef: { at: 5.5 }, // Le Petit Chef: a tiny chef cooks for her on a glowing plate (seconds in)
    photos: [],
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
    line: 'TODO: one line about the wedding',
  },
  {
    from: '2:40.0',
    type: 'place',
    place: 'Vancouver',
    where: 'just us',
    when: 'September, my birthday',
    cut: true,
    mood: ['#0d0a22', '#45315f', '#d9a6ff'],
    draw: 'vancouver-september',
    moment: 'fireflies', // they gather in her open hand (or into a heart on their own)
    gate: 'infinity', // before Vietnam: "touch here" draws infinity
    hint: 'hold out your hand',
    hintAt: 5.5,
    photos: [p02, p03], // Golden hour, Matcha break
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
    line: 'TODO: one line about your birthday',
  },
  {
    // The orchestra takes over here: the most romantic part of the song
    from: '3:02.6',
    type: 'place',
    place: 'Sa Pa · Hà Nội',
    where: 'Vietnam',
    when: 'October',
    cut: true,
    mood: ['#03110f', '#1b4640', '#9fffe0'],
    draw: 'sapa',
    scenery: { mist: true },
    moment: 'lanterns', // the lantern forms, she holds it, tosses it up, lets go — a sky of lanterns follows
    train: { at: 15 }, // Hà Nội: a train of light rolls past her (seconds in)
    layout: 'sides', // photos to her sides, so the lantern has the space in front
    photos: [p06, p04, p07, p10, p08, p09],
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
    line: 'TODO: the smile on top of Vietnam',
  },
  {
    // The strings swell: the gazebo returns, the stars become a rose, you dance
    from: '3:29.8',
    type: 'december',
    mood: ['#06030f', '#2a0f2e', '#ff8fb3'],
    moodFade: 8,
    draw: 'gazebo',
    aurora: 0.5, // faint, it's Winnipeg in winter
    moment: 'hall', // "dance with me": the gazebo's lights fly up into a chandelier and a concert hall draws itself around you
    hall: { at: 6.5, until: 20 }, // when the hall appears, and when it un-draws (seconds in)…
    clearAt: 7.5, // (the gazebo leaves as the hall rises)
    roseAt: 21, // …then the stars glide into the rose, with nothing in the way
    lines: ['And December.', 'Christmas with you.'],
    dance: 'dance with me', // you take her hands here
    // TODO (Marc): your photos through the years. Add as many as you like (8–14 is lovely):
    // while you dance they appear one after another, all around you, in this order.
    photos: [p01, p05, p11],
    videos: [], // TODO (Marc): your clips for this place, e.g. 'name.mp4'
  },
  {
    // The song's last break: the light comes down
    from: '4:00.6',
    type: 'finale',
    mood: ['#06030f', '#2a0f2e', '#ff8fb3'],
    lines: ['25 doors.', 'All of them led here.'],
    last: 'Take the headset off.',
  },
]
