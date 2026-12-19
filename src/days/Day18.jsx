import Recovered from '../components/restored/Recovered'
import VideoReel from '../components/goodies/VideoReel'
import ready from '../xr/videos/calgary-gettingready.mp4'
import readyP from '../assets/media/posters/calgary-gettingready.jpg'
import downtown from '../xr/videos/calgary0.mp4'
import downtownP from '../assets/media/posters/calgary0.jpg'
import bridge from '../xr/videos/calgary1.mp4'
import bridgeP from '../assets/media/posters/calgary1.jpg'
import court from '../xr/videos/calgary4.mp4'
import courtP from '../assets/media/posters/calgary4.jpg'
import scooters from '../xr/videos/calgary9.mp4'
import scootersP from '../assets/media/posters/calgary9.jpg'

// Fri Dec 18 — recovered: Calgary, April 28 → her birthday
// (the times come from the clips themselves)
export default function Day18() {
  return (
    <Recovered label="Calgary, April 28–30">
      <VideoReel
        title="The first time we celebrated your birthday"
        film="Calgary (2026)"
        clips={[
          { src: ready, poster: readyP, caption: 'Apr 28, 10:43 am · getting ready' },
          { src: downtown, poster: downtownP, caption: 'Downtown, drink in hand' },
          { src: bridge, poster: bridgeP, caption: 'The Peace Bridge' },
          { src: court, poster: courtP, caption: '10 pm · the night court' },
          { src: scooters, poster: scootersP, caption: '12:12 am · Apr 30, your birthday' },
        ]}
      >
        Five scenes, recovered. Swipe for the next one. Tap a clip for sound.
      </VideoReel>
    </Recovered>
  )
}
