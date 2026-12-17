# Your videos

Drop clips here, then list them by file name in `film.js` under each place's `videos: []`:

```js
videos: ['forks-skating.mp4', { video: 'forks-laugh.mp4', sound: true }],
```

- A clip plays on its own glowing frame while it's around her, after that place's photos.
- `sound: true` plays its sound only while she's looking at it, and the song dips underneath.
  Leave it off for clips with wind or noise.
- A file listed but not here yet is simply skipped, so you can plan them in `film.js` first.

## Prep them first (small, Quest-friendly, no location data)

The site is public, so keep clips short (5–15 s) and small. One command per clip on your Mac
(`brew install ffmpeg` once):

```sh
ffmpeg -i IMG_1234.MOV -t 12 -vf "scale='min(1280,iw)':-2,fps=30" \
  -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p \
  -c:a aac -b:a 96k -movflags +faststart -map_metadata -1 \
  src/xr/videos/forks-skating.mp4
```

- `-t 12` keeps the first 12 seconds (add `-ss 5` before `-i` to start 5 s in).
- Add `-an` to drop the sound entirely.
- `-map_metadata -1` strips the GPS location and date from the phone.
- Aim for under ~8 MB each. GitHub refuses files over 100 MB.
