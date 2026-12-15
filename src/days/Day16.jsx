import Throwback from '../components/goodies/Throwback'
import p08 from '../assets/media/photo-08.jpg'
import p09 from '../assets/media/photo-09.jpg'

// Wed Dec 16 — throwback #4 (last working door before the "glitch")
// TODO (Marc): rewrite the captions — you know the stories behind these.
export default function Day16() {
  return (
    <Throwback
      title="Throwback #4"
      photos={[
        { src: p08, caption: 'Through the arch', date: 'Oct 19' },
        { src: p09, caption: 'Garden path', date: 'Oct 19' },
      ]}
    >
      Last throwback before I see you in person.
    </Throwback>
  )
}
