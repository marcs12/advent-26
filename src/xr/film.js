// ─────────────────────────────────────────────
//  THE FILM: "Poems for Jo"
//
//  One song, one straight story, in a dreamy world drawn in light.
//  Every scene starts at a timestamp IN THE SONG ("m:ss.s"); it lasts until
//  the next one starts. Nothing waits for her, but almost everything
//  responds to her: where she looks, and what her hands do.
//
//  The places follow your footage (its dates and GPS): she lives each place
//  first, and only then does its one clip surface, inside the world (the
//  petals, the court, the ice, the tablecloth, the train's windows), silent,
//  and fades away again.
//
//  Scene types:
//    'opening'  stars appear one by one, then the title
//    'place'    the place draws itself in light around her
//    'december' the gazebo, then the winter palace, the clouds, the open sky; the stars become a rose
//    'finale'   a light drifts into her hand, the world dissolves → you
//
//  For each place:
//    mood       [sky top, horizon, accent] colours for the dream world
//    draw       line drawings of the place (scene/drawings.js), one or a list
//    moment     her interactive moments (scene/Moments.jsx), one or a list. Each
//               plays out on its own if she doesn't interact.
//    hint       a small line inviting her to interact; hintAt = seconds in
//    gate       a light gate before the next place: 'heart' | 'note' | 'infinity' | 'star'.
//               "touch here": when she touches the light it draws the shape, then ignites into the next place.
//    memory     the place's one clip: { video: 'file.mp4', at, until } (seconds in).
//               Files live in src/xr/videos/ (prepared by scripts/prep-videos.py; spares in videos/spare/).
//               Missing files are skipped.
//    photos     image imports that float around her (places without a memory)
//    line       your line for the place (lineAt = seconds in)
//    aurora     true (or 0–1): northern lights in the sky; auroraAt = when they pour in
//    fog        0–1: how much low fog drifts over the floor (mist scenes default to 1)
//    chef       { at: seconds in }: Le Petit Chef cooks her a little glowing heart
//    cut        the warm light sweeps in and this place opens behind it
//    scenery    extra particles: mist / fireflies / petals / snow: true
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
// …and your photos for the film (newvidphoto…): src/xr/photos/
// (the calendar's photos in src/assets/media/ can be used by name too, e.g. 'photo-06.jpg')
const pics = {
  ...import.meta.glob('../assets/media/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }),
  ...import.meta.glob('./photos/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }),
}
const byName = Object.fromEntries(Object.entries(pics).map(([k, v]) => [k.split('/').pop(), v]))
export const isPhoto = (name) => /\.(jpe?g|png|webp)$/i.test(name ?? '')
export function clip(name) {
  if (isPhoto(name)) return byName[name] ?? null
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
    title: 'Merry Christmas Jo',
    subtitle: 'from your Mahku Mahku',
    hint: 'Look around. Reach out. Everything here is for you.',
    moment: 'comet', // "look up": a comet crosses the sky, splits, and a piece falls to the horizon before the title
    comet: { at: 4.5 }, // seconds in
  },
  {
    from: '0:57.2',
    type: 'place',
    place: 'Valentine’s',
    where: 'Winnipeg',
    when: 'February 14',
    cut: true,
    mood: ['#12061a', '#3d1736', '#ff9cc4'],
    draw: 'valentine', // a heart rising like a moon, hearts drifting, a garland, snow
    aurora: 0.6,
    scenery: { mist: true },
    moment: ['snow', 'cake'], // hold out your hand → the cake you made together builds itself on her palm; a bite bursts it into hearts
    hint: 'hold out your hand',
    hintAt: 6,
    // your photo of the cakes, after she's had her bite
    memory: { video: 'newvidphoto17.jpg', front: true, at: 15.4, until: 21.6, angle: 0, dist: 1.9, y: 1.55, height: 0.95 },
    line: 'I loved the cakes we made on Valentine’s though mine was best',
    lineAt: 16,
    linePos: [0, 0.98, -1.95],
  },
  {
    // Garry Point Park, Richmond, March 27 (from the clips): an avenue of cherry
    // trees, the river mouth and its ships. Flowers spiral out from her feet,
    // the big tree blooms (Your Lie in April), her hand sends the petals
    // swirling, and they gather into a frame around the day itself.
    from: '1:19.3',
    type: 'place',
    place: 'Garry Point',
    where: 'Richmond',
    when: 'March 27, under the cherry blossoms',
    caption: 'Our first spring under the Cherry Blossoms',
    cut: true,
    mood: ['#140a20', '#5a2c4a', '#ffb0cf'],
    draw: 'garrypoint',
    scenery: { mist: true },
    moment: ['garden', 'sakura'],
    gardenAt: 4.5, // "look down": the flowers spiral out from her feet
    sakura: { angle: -30, dist: 5.2, avenue: true, stormAt: 9.8, stormBy: 12.8 }, // "sweep your hand through the petals"
    memory: { video: 'sakuratree8.mp4', at: 13.4, until: 19.4, then: 'newvidphoto19.jpg', thenAt: 16.4, angle: 6, dist: 2.3, y: 1.52, height: 0.78 }, // the petals frame it: the clip, then her in her blossom dress
    gate: 'note', // her piece ends on a note: "touch here" draws it
    line: 'You looked so cute beneath the cherry blossoms as spring took hold',
    lineAt: 14.2, // under the frame of petals
    linePos: [0.25, 0.98, -2.2],
  },
  {
    // Calgary, April 28–30: inside the Peace Bridge, then the night court
    // under its string lights, two scooters streaking past… and midnight:
    // her birthday. The candles.
    from: '1:49.4',
    type: 'place',
    place: 'Calgary',
    where: 'Alberta',
    when: 'April 28, almost midnight',
    caption: 'The first time we celebrated your birthday',
    cut: true,
    mood: ['#0a0a22', '#3a2350', '#ffb38a'],
    draw: 'calgary',
    moment: ['court', 'candles'],
    court: { at: 5.5, midnight: 9.2 }, // the bridge becomes the court; the clock strikes twelve
    candles: { light: 9.6, gather: 11.4, ready: 13.4, breeze: 18.6 }, // seconds in
    hint: 'make a wish, then blow out your candles',
    hintAt: 11.2,
    memory: { video: 'calgary4.mp4', at: 21.2, until: 29.2 }, // the court remembers
    line: 'Calgary’s never felt so bright. With you, each step was blessed',
    lineAt: 24,
  },
  {
    // Lake Louise, April 29: the frozen lake, her red coat dancing on the ice.
    // At night the aurora pours over it, like the lake in Can This Love Be Translated?
    from: '2:19.0',
    type: 'place',
    place: 'Lake Louise',
    where: 'Banff',
    when: 'April 29',
    caption: 'Our first time in Banff',
    cut: true,
    mood: ['#06101f', '#1c3550', '#a8e4ff'],
    draw: 'lakelouise',
    aurora: 1,
    auroraAt: 10.5, // the northern lights pour in as the fireflies' heart rises into the sky
    scenery: { snow: true },
    fog: 0.35,
    moment: ['lake', 'fireflies'],
    hint: 'hold out your hand',
    hintAt: 4.2,
    memory: { video: 'calgary6.mp4', at: 7.6, until: 17, then: 'newvidphoto8.jpg', thenAt: 12.6 }, // the red ribbon settles on the ice: her, dancing; then the two of you on Banff Avenue
    words: { at: 12.4 }, // love in other languages, translated into one
  },
  {
    // Winnipeg, August: the wedding, and Le Petit Chef
    from: '2:40.0',
    type: 'place',
    place: 'Winnipeg',
    where: 'a wedding, and Le Petit Chef',
    when: 'August',
    caption: 'Summer with you',
    cut: true,
    mood: ['#0c0814', '#3d2516', '#ffd38a'],
    draw: 'winnipeg',
    moment: ['canopy', 'table'],
    chef: { at: 3.2 }, // a tiny chef cooks for her on a glowing plate (seconds in)
    memory: { video: 'petitchef-jovisible.mp4', at: 14.6, until: 22.2 }, // projected on the tablecloth, like the real dinner
    line: 'The summer of the wedding, your sweet surprise outshone the rest',
    lineAt: 8.5,
    linePos: [0, 1.62, -2.5],
  },
  {
    // The orchestra takes over here: Train Street, Hà Nội, October
    from: '3:02.6',
    type: 'place',
    place: 'Train Street',
    where: 'Hà Nội',
    when: 'October',
    caption: 'Across the world with you',
    cut: true,
    mood: ['#0d0614', '#3a1830', '#ffb066'],
    draw: 'trainstreet',
    fog: 0.25,
    moment: ['trainstreet', 'lanterns'],
    // It starts dark and quiet: just her lantern. When she lets it go, the alley
    // lights up (neon, lanterns overhead), and then the train comes.
    trainstreet: {
      lightsBy: 15, // (if she still hasn't let it go, the alley lights up anyway)
      trainAt: 13.2, // its light appears down the alley…
      passAt: 18.6, // …and it reaches her
      // a memory in each of its windows, carriage after carriage (photos or clips, repeating)
      windows: ['vietnam0.mp4', 'newvidphoto21.jpg', 'photo-06.jpg', 'photo-07.jpg', 'vietnam5.mp4', 'photo-08.jpg', 'photo-05.jpg', 'photo-09.jpg', 'photo-10.jpg'],
    },
    lanternAt: 5, // the lantern forms in front of her, once the title has gone (seconds in)
    line: 'And food we shared across Hanoi, I’ll cherish more than gold.',
    lineAt: 22.5,
  },
  {
    // The strings swell: the gazebo, then the winter palace, then the sky
    from: '3:29.8',
    type: 'december',
    mood: ['#06030f', '#2a0f2e', '#ff8fb3'],
    moodFade: 8,
    draw: 'gazebo',
    aurora: 0.5,
    moment: ['snow', 'palace'],
    fog: 0.15,
    // "dance with me": the gazebo's lights fly up into a chandelier, a winter palace of ice draws
    // itself around you, your photos hang along it in gold frames. Then the floor drifts up above
    // a sea of clouds, the ceiling opens to the stars, and the stars become a rose.
    palace: { at: 6.5, clouds: 15.2, open: 18.4 },
    clearAt: 7.5, // (the gazebo leaves as the palace rises)
    roseAt: 21,
    lines: ['Our 2nd December', 'Christmas with you.'],
    dance: 'dance with me',
    // the two of you: photos and clips (they move) in gold frames, one in each window
    // of the palace (up to 12), in this order: in front of you first, then all around
    portraits: [
      'newvidphoto7.jpg',
      'newvidphoto22.mp4',
      'newvidphoto15.jpg',
      'newvidphoto20.jpg',
      'newvidphoto11.jpg',
      'newvidphoto14.jpg',
      'newvidphoto23.mp4',
      'newvidphoto9.jpg',
      'newvidphoto13.jpg',
      'newvidphoto12.jpg',
      'newvidphoto6.jpg',
      'newvidphoto10.jpg',
    ],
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
