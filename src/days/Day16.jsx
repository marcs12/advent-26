import Throwback from '../components/goodies/Throwback'
import p07 from '../assets/media/photo-07.jpg'
import p10 from '../assets/media/photo-10.jpg'

// Wed Dec 16 — throwback #3
// TODO (Marc): rewrite the captions — you know the stories behind these.
export default function Day16() {
  return (
    <Throwback
      title="Throwback #3"
      photos={[
        { src: p07, caption: 'Main character walk', date: 'Oct 19' },
        { src: p10, caption: 'Through the garden', date: 'Oct 19' },
      ]}
    >
      That day you made everywhere look like a photoshoot.
    </Throwback>
  )
}
