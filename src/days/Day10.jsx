import VideoReel from '../components/goodies/VideoReel'
import c1 from '../assets/media/clip-01.mp4'
import c1p from '../assets/media/clip-01-poster.jpg'
import c2 from '../assets/media/clip-02.mp4'
import c2p from '../assets/media/clip-02-poster.jpg'
import c3 from '../assets/media/clip-03.mp4'
import c3p from '../assets/media/clip-03-poster.jpg'
import c4 from '../assets/media/clip-04.mp4'
import c4p from '../assets/media/clip-04-poster.jpg'
import c5 from '../assets/media/clip-05.mp4'
import c5p from '../assets/media/clip-05-poster.jpg'

// Thu Dec 10 — our clips as a little movie
// TODO (Marc): add captions if you want ({ ..., caption: 'The time we…' }).
export default function Day10() {
  return (
    <VideoReel
      title="Tonight’s feature"
      film="Us (2026)"
      clips={[
        { src: c1, poster: c1p },
        { src: c2, poster: c2p },
        { src: c3, poster: c3p },
        { src: c4, poster: c4p },
        { src: c5, poster: c5p },
      ]}
    >
      Swipe for the next scene. Tap a clip for sound.
    </VideoReel>
  )
}
