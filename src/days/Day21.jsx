import Recovered from '../components/restored/Recovered'
import Postcards from '../components/restored/Postcards'
import bench from '../xr/photos/newvidphoto21.jpg'
import p06 from '../assets/media/photo-06.jpg'
import p07 from '../assets/media/photo-07.jpg'
import p08 from '../assets/media/photo-08.jpg'
import p10 from '../assets/media/photo-10.jpg'

// Mon Dec 21 — recovered: Vietnam, as postcards
// TODO (Marc): rewrite the backs if you like — you know the stories.
export default function Day21() {
  return (
    <Recovered label="Vietnam, October">
      <h2 className="sheet__title" id="sheet-title">Postcards from across the world</h2>
      <p>Swipe through. Tap one to turn it over.</p>
      <Postcards
        cards={[
          { src: bench, place: 'Sa Pa', postmark: 'Sa Pa · Oct', text: 'Above the clouds, and you still found the best seat.' },
          { src: p06, place: 'Sa Pa', postmark: 'Sa Pa · Oct 19', text: 'Wish you were here. (You were.)' },
          { src: p07, place: 'Sa Pa', postmark: 'Sa Pa · Oct 19', text: 'Main character, every single step.' },
          { src: p08, place: 'Sa Pa', postmark: 'Sa Pa · Oct 19', text: 'Through the arch, and straight into my camera roll.' },
          { src: p10, place: 'Sa Pa', postmark: 'Sa Pa · Oct 19', text: 'Every street, every bite, every photo. I’d go back tomorrow.' },
        ]}
      />
    </Recovered>
  )
}
