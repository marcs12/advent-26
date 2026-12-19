# Your videos

The clips here are the small, prepared ones the film plays (720p, a few MB each).
**Don't put original phone/camera files here** — anything in this folder gets copied into the website.

## Adding more clips

1. Put the originals (any size, MOV or MP4, Apple Log, D-Log M or normal) in **`videos-raw/`**
   at the top of the project. That folder is ignored by git and never goes online.
2. Run, from the project folder:

   ```sh
   python3 scripts/prep-videos.py --skip-done
   ```

   For each clip it takes the **middle 8 seconds** (`--len 10` for 10), fixes the colour
   (Apple Log is decoded with Apple's own curve; DJI D-Log M and other flat footage is
   auto-graded; normal footage is left alone), gives the sound a **soft, dreamy echo**,
   shrinks it to 720p and strips the GPS/date metadata. It writes `src/xr/videos/<name>.mp4`
   and a preview frame in `videos-raw/_previews/`. Needs `ffmpeg` and Python with numpy
   (`brew install ffmpeg`, `pip3 install numpy`).
3. Give it to a place in `src/xr/film.js` as that place's `memory`:

   ```js
   memory: { video: 'calgary6.mp4', at: 7.6, until: 16 }, // seconds into the place
   ```

   Each place has one clip, and it surfaces inside the world near the end of the place,
   silently: in a frame of petals (Garry Point), on the court (Calgary), in the ice
   (Lake Louise), on the tablecloth (Winnipeg), in the train's windows (Train Street),
   in a gold portrait frame (December). Swap the file name to show a different clip.

## Spare clips

`spare/` holds prepared clips that aren't in the film yet (they're left out of the website).
To use one, move it up into this folder and put its name in a place's `memory` in `film.js`.
