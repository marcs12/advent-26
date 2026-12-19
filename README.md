# Advent 26

A 25-door advent calendar, live at **https://marcs12.github.io/advent-26/**

## Run it locally

```bash
npm install
npm run dev
```

Open the URL it prints and add `#marc-preview` to unlock every door.

## Where things live

```
src/
  config.js            ← dates, timezone, door order, preview keyword
  days/
    index.js           ← list of days that have content
    Day01.jsx …        ← one file per door — edit these
  components/
    blocks/            ← building blocks you use inside a day
      Letter.jsx         note with "— Marc" sign-off
      Countdown.jsx      live countdown box
      Coupon.jsx         redeemable ticket
      ScratchCard.jsx    scratch-off reveal
      Media.jsx          Photo, VoiceNote, Video
      Soon.jsx           placeholder for empty doors
      blocks.css
    goodies/           ← the fancy interactive gifts
      HoloCard.jsx/.css  holographic trading card, optional `photo` (WebGPU + CSS fallback)
      holo/foil.wgsl     the foil shader — tweak colours/patterns here
      Bouquet.jsx/.css   animated bouquet, each flower hides a note
      Galaxy.jsx/.css    stars flowing into a heart + star certificate
      galaxy/            vgpu Spiral Galaxy port (heart strokes in field.ts)
      Throwback.jsx/.css swipeable polaroid photos
      VideoReel.jsx/.css "Now showing" reel of clips
    GlowLayer.jsx      door-opening light show (radiance cascades)
    LedString.jsx      string lights across the top
  fx/                  ← WebGPU effects for the UI (all lazy-loaded, all with CSS fallbacks)
    doorGlow.js + rc/  radiance cascades: tapped door ignites, light ripples, screen floods
    led-string.wgsl    string-light shader
    sharedGpu.js       one WebGPU device for the UI effects
  assets/media/        photos + clips (resized, location data stripped)
    Header.jsx / .css  ← countdown at the top
    Door.jsx / .css    ← a single door + swing animation
    DoorGrid.jsx / .css
    Sheet.jsx / .css   ← pop-up that shows a door's content
    Toast.jsx / .css   ← "No peeking" message
  styles/global.css    ← colours, fonts, page background
```

## Add a day

1. Copy `src/days/Day01.jsx` to `src/days/Day05.jsx`.
2. Mix any blocks you like — they stack top to bottom:

   ```jsx
   import Letter from '../components/blocks/Letter'
   import { Photo, VoiceNote } from '../components/blocks/Media'
   import pic from '../assets/day05.jpg'
   import voice from '../assets/day05.m4a'

   export default function Day05() {
     return (
       <Letter title="Throwback">
         <Photo src={pic} alt="Us" caption="First call screenshot" />
         <VoiceNote src={voice} />
       </Letter>
     )
   }
   ```

3. Register it in `src/days/index.js`.

A day is just a React component, so you can also write fully custom JSX
(a mini game, a quiz…) without using the blocks at all.

## Goodies

```jsx
<HoloCard
  title="You pulled a legendary."
  rarity="Legendary · 1 of 1" edition="Winter ’26"
  type="Girlfriend" name="Player 2"
  stats={[['Cuteness', '99'], ['Hug strength', '∞']]}
  flavor="Found in Winnipeg. Cannot be traded."
/>

<Bouquet title="Flowers that never wilt" notes={['…', '…']} finale="Shown when all are found." />
```

The holo card uses WebGPU when her phone supports it (iOS 26+ Safari) and a CSS foil
otherwise, so it always works. Phone tilt asks for motion permission on tap.

## The invite page

`/advent-26/invite/` — the link to text her. A tree made of letters grows from the snow;
tapping it turns it into a QR code to the calendar (and back). Words live in
`src/invite/inviteConfig.js`, the tree in `src/ascii/asciiTree.js` (also used by Day 1).
`public/invite-og.png` is the preview image iMessage shows.

## Adding photos & videos

Resize before adding — phone originals are huge. Photos: ~1600px long edge.
Videos: 720p H.264, e.g.

```bash
ffmpeg -i in.mov -vf "scale=720:1280:force_original_aspect_ratio=decrease,fps=30" \
  -c:v libx264 -crf 27 -preset veryfast -c:a aac -b:a 96k -map_metadata -1 -movflags +faststart out.mp4
```

`-map_metadata -1` strips location data. Then `import pic from '../assets/media/…'` in a day file.

## Credits

WebGPU effects adapted from the vgpu examples (github.com/vercel-labs/vgpu, MIT):
Holographic Card, Agent Radiance Cascades, Spiral Galaxy, Triangle LED Hero.

## Install on her phone

Safari → Share → Add to Home Screen. It opens full-screen with its own icon
(`public/manifest.webmanifest`, `public/*.png`).

## Deploy

Pushing to `main` builds and deploys automatically (`.github/workflows/deploy.yml`).
One-time setup: **Settings → Pages → Source: GitHub Actions**.

## Notes

- Doors unlock at midnight **Winnipeg** time.
- Opened doors are remembered in her browser (`localStorage`). Preview mode never saves.
- The repo is public — don't put surprise spoilers in day files before you're ready.

## Door 25: the VR film (`/xr/`)

Door 25 only unlocks with the secret tap (tap the big title 5× quickly, any time after you land).
Its **Start** button opens `/advent-26/xr/`: *Poems for Jo*, a 3:54 film for the Quest, timed to
*Coming Up Roses*.

- **It begins in the dark** with a dandelion of light in front of her: "swipe the light away".
  A sweep of her hand through it scatters its seeds (after ~40 s a breeze takes it anyway); the
  sparks fly out to become the stars and the song swells in.
- **Her birthday candles** (Alberta) light in an arc, then glide in close to form a ring, like a cake.
  One real puff (headset mic) is enough: the ring whirls, and the flames fly out one after another as
  they come round to her, each rising to become a star. Then they relight as party candles ("happy birthday, Jo"),
  leave the ring and dance round her in a little line so she turns to follow them, and leap up into
  the sky just before the next place.
- **"Hold out your hand"** works with hands or controllers: at the Forks a cake builds itself on her
  palm; in September the fireflies stream into her hand, become a beating heart, and it lifts away. Leaning in close or a hand
  through a flame works too, and a breeze takes the rest if needed. **The mic:** tap "First, allow the
  microphone" on the menu once on *her* Quest beforehand, so she never sees the question.
- **Edit the film:** `src/xr/film.js`. Each scene starts at a timestamp **in the song**.
- **The song:** `src/xr/music/coming-up-roses.mp3`. It's git-ignored (the repo is public), so it
  only exists on your Mac. Without it the film plays silently.
- **Preview on your Mac:** `npm run dev`, open `/advent-26/xr/`, "Watch a preview here".
  **Arrow keys / WASD** turn her head (memories appear all around her). **The mouse is her hand**
  (click = pinch): click a photo to pick it up, trace the light gates with the mouse,
  touch the candles, take the lantern and flick upward to let it go.
  From the top it starts with the light: drag the mouse through it, or press **Space**.
  At the candles, **hold Space** to blow (or blow into the Mac's mic once allowed).
  `?t=60` starts at 1:00 · `&noprelude` skips the light · `&pause` freezes that frame · `&look=180` faces behind · `&pitch=30` looks up.
- **Test on your Quest:** `npm run dev:quest`, open the `Network:` https address + `xr/` in the Quest
  browser (same Wi-Fi). Accept the certificate warning once. Edits hot-reload.

### How it's built (`src/xr/`)
| File | What it does |
|---|---|
| `film.js` | The script: scenes, song timestamps, moods, drawings, moments, photos, lines |
| `scene/Prelude.jsx` + `prelude.js` | The opening in the dark: the dandelion of light she swipes away, the sparks that become the stars |
| `mic.js` | Her breath, for blowing out the birthday candles |
| `scene/Train.jsx` | Hà Nội: a train drawn in light rolls past, windows glowing, wheels sparking |
| `scene/Chef.jsx` | Le Petit Chef at the wedding: a tiny chef cooks her a glowing heart on a plate of light |
| `scene/Atmosphere.jsx` | Shooting stars now and then, and fine dust of light drifting past her |
| `sfx.js` | The small sounds, made live with Web Audio and placed where things happen (no audio files) |
| `scene/World.jsx` | The dream world: real stars (NASA), nebula, northern lights, horizon glow, low drifting fog, mirror floor with beat ripples |
| `scene/LineArt.js` + `drawings.js` | Glowing line drawings that draw themselves on; the places drawn in light |
| `scene/Landmarks.jsx` | Shows each place's drawings around her |
| `scene/Flow.jsx` | Between places: the old lines stream as light around her into the next place's lines |
| `scene/Photo.jsx` | Living memories (photos or videos) in glowing frames: fly in, orbit, come closer when looked at, ripple, can be picked up |
| `scene/Moments.jsx` | Snow, birthday candles (a spinning ring she blows out), wedding canopy, fireflies, the lantern (forms → she holds it → "now let it go" → 120 more lanterns rise with hers) |
| `scene/Gates.jsx` | Light gates before July→wedding and September→Vietnam: a little light says "touch here"; when she touches it, it ripples, a ribbon of light draws a music note / infinity, beats twice and ignites into the next place |
| `scene/Cake.jsx` | Valentine's at the Forks: hold out your hand and the cake you made builds itself on her palm; a bite bursts it into hearts |
| `scene/Garden.jsx` | Vancouver, July: "look down" and a sea of flowers spirals out from her feet: bushes of 3D flowers, a carpet of tiny blossoms, and a wall of blooms to the horizon |
| `scene/Comet.jsx` | The opening: "look up", a comet crosses the sky, splits, and a piece falls to the horizon in a bloom of light before the title |
| `scene/Sakura.jsx` | Alberta: a cherry tree of light grows and blossoms beside the lake; her puff sends its petals swirling round her |
| `scene/Hall.jsx` | December, "dance with me": the gazebo's lights fly up into a chandelier and a concert hall of light (columns, balconies, arches, dome) draws itself around you |
| `videos/` | Your prepared clips, listed by name in `film.js` (originals live in `videos-raw/`; `scripts/prep-videos.py` cuts the middle, fixes Apple Log / D-Log M colour, adds the dreamy echo; see `videos/README.md`) |
| `scene/FairyLights.jsx` | A few lights circling her with the song, swirling round her hands, guiding her eyes |
| `scene/AnimatedText.jsx` | Text that writes itself in letter by letter, with speed ramps |
| `scene/DoorStars.jsx` | The 25 stars → the rose → the light that lands in her hand |
| `scene/Scenes.jsx` | Titles, photos per place, and the dance: your photos through the years appear one by one all around you |
| `scene/InputTracker.jsx` + `input.js` | Her hands, fingertips, pinches and gaze (mouse on the Mac) |
| `ease.js` | The speed-ramp curves everything uses |

### Skies and 3D memories
- **Stars:** `src/xr/skies/stars.jpg` comes from NASA's star map via `scripts/make-skies.py`.
- **3D photos:** put one photo per place in `photos/film/3d/`, run `bash scripts/sharp-photos.sh`
  (Apple SHARP on your M3), then `python3 scripts/slim-splat.py in.ply public/splats/name.splat`
  and add `splat: '/advent-26/splats/name.splat'` to that place in `film.js`.

### Credits
- Star map: NASA's Scientific Visualization Studio, *Deep Star Maps 2020*.
- Fonts: Fraunces and Figtree (SIL Open Font License), via Fontsource.
- Text: troika-three-text (MIT). Splats: Spark by World Labs (MIT). 3D photos: Apple SHARP
  (Apple research licence; private, non-commercial use).
