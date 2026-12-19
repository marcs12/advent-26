import Recovered from '../components/restored/Recovered'
import CakeOff from '../components/restored/CakeOff'
import cakes from '../xr/photos/newvidphoto17.jpg'

// Mon Dec 14 — recovered: Valentine's, and the great cake debate
export default function Day14() {
  return (
    <Recovered label="Valentine’s, Winnipeg">
      <h2 className="sheet__title" id="sheet-title">The great cake debate</h2>
      <p>Recovered from February 14. Some things need a final ruling.</p>
      <CakeOff photo={cakes} caption="Valentine’s 2026" />
    </Recovered>
  )
}
