import Recovered from '../components/restored/Recovered'
import Countdown from '../components/blocks/Countdown'
import Wishlist from '../components/restored/Wishlist'

// Wed Dec 23 — almost there: she writes the plan for our week
export default function Day23() {
  return (
    <Recovered label="Almost there">
      <h2 className="sheet__title" id="sheet-title">96%. The last 4% is me.</h2>
      <p>I’m on my way. Before I get there, write down everything you want us to do this week. It saves on your phone, and I’ll read it when I walk in.</p>
      <Wishlist placeholders={['Movie night, your pick', 'Something to eat', 'Somewhere to go', 'Something to make together', '', '']} />
      <Countdown />
    </Recovered>
  )
}
