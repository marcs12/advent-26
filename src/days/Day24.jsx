import Recovered from '../components/restored/Recovered'
import Arrival from '../components/restored/Arrival'
import us from '../xr/photos/newvidphoto15.jpg'

// Thu Dec 24 — signal restored: he's there
export default function Day24() {
  return (
    <Recovered label="Winnipeg, right now">
      <Arrival title="Look up. I’m here." photo={us}>
        <p>The signal was never really lost. It was just on a plane.</p>
        <p>One door left. It opens with me.</p>
      </Arrival>
    </Recovered>
  )
}
