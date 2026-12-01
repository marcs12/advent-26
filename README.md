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
