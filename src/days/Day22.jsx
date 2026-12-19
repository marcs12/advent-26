import Recovered from '../components/restored/Recovered'
import LivePhotos from '../components/restored/LivePhotos'
import v22 from '../xr/videos/newvidphoto22.mp4'
import v22p from '../assets/media/posters/newvidphoto22.jpg'
import v23 from '../xr/videos/newvidphoto23.mp4'
import v23p from '../assets/media/posters/newvidphoto23.jpg'
import mirror from '../xr/photos/newvidphoto20.jpg'
import halls from '../xr/photos/newvidphoto9.jpg'
import golf from '../xr/photos/newvidphoto10.jpg'
import view from '../xr/photos/newvidphoto11.jpg'
import art from '../xr/photos/newvidphoto12.jpg'
import plush from '../xr/photos/newvidphoto18.jpg'

// Tue Dec 22 — recovered: our camera roll
export default function Day22() {
  return (
    <Recovered label="Camera roll">
      <h2 className="sheet__title" id="sheet-title">Our camera roll, unlocked</h2>
      <p>Press and hold the Live ones.</p>
      <LivePhotos
        items={[
          { video: v23, poster: v23p },
          { src: mirror },
          { src: view },
          { video: v22, poster: v22p },
          { src: art },
          { src: halls },
          { src: plush },
          { src: golf },
        ]}
      />
    </Recovered>
  )
}
