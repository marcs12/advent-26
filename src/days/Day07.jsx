import Throwback from '../components/goodies/Throwback'
import p02 from '../assets/media/photo-02.jpg'
import p03 from '../assets/media/photo-03.jpg'

// Mon Dec 7 — throwback #1
// TODO (Marc): rewrite the captions — you know the stories behind these.
export default function Day07() {
  return (
    <Throwback
      title="Throwback #1"
      photos={[
        { src: p02, caption: 'Golden hour', date: 'Sep 13' },
        { src: p03, caption: 'Matcha break', date: 'Sep 15' },
      ]}
    >
      Two of my favourite photos of you. More throwbacks coming.
    </Throwback>
  )
}
