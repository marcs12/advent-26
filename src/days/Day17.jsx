import Recovered from '../components/restored/Recovered'
import PressedBook from '../components/restored/PressedBook'
import blossoms from '../xr/photos/newvidphoto19.jpg'

// Thu Dec 17 — recovered: Garry Point, under the cherry blossoms (March 27)
export default function Day17() {
  return (
    <Recovered label="Garry Point, March 27">
      <h2 className="sheet__title" id="sheet-title">Pressed and kept</h2>
      <p>Some days you want to keep flat between the pages of a book.</p>
      <PressedBook cover="Our first spring" photo={blossoms} note="Under the cherry blossoms" date="March 27 · Richmond" />
    </Recovered>
  )
}
