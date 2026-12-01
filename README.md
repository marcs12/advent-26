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

## Deploy

Pushing to `main` builds and deploys automatically (`.github/workflows/deploy.yml`).
One-time setup: **Settings → Pages → Source: GitHub Actions**.

## Notes

- Doors unlock at midnight **Winnipeg** time.
- Opened doors are remembered in her browser (`localStorage`). Preview mode never saves.
- The repo is public — don't put surprise spoilers in day files before you're ready.
