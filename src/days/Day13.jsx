import Throwback from '../components/goodies/Throwback'
import p04 from '../assets/media/photo-04.jpg'
import p06 from '../assets/media/photo-06.jpg'

// Sun Dec 13 — throwback #2
// TODO (Marc): rewrite the captions — you know the stories behind these.
export default function Day13() {
  return (
    <Throwback
      title="Throwback #2"
      photos={[
        { src: p04, caption: 'Salon day', date: 'Oct 18' },
        { src: p06, caption: 'Exploring', date: 'Oct 19' },
      ]}
    >
      Another round from the camera roll.
    </Throwback>
  )
}
