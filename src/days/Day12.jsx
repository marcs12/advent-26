import Recovered from '../components/restored/Recovered'
import PhotoStrip from '../components/restored/PhotoStrip'
import a from '../xr/photos/newvidphoto7.jpg'
import b from '../xr/photos/newvidphoto13.jpg'
import c from '../xr/photos/newvidphoto14.jpg'
import d from '../xr/photos/newvidphoto16.jpg'

// Sat Dec 12 — recovered: the photo booth
export default function Day12() {
  return (
    <Recovered label="Photo booth">
      <h2 className="sheet__title" id="sheet-title">Four frames, no retakes.</h2>
      <p>The first thing the signal brought back. Tap the strip to print it again.</p>
      <PhotoStrip photos={[a, b, c, d]} footer="Jo & Marc ♡" />
    </Recovered>
  )
}
