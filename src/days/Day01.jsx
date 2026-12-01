import Letter from '../components/blocks/Letter'
import Countdown from '../components/blocks/Countdown'

// Tue Dec 1 — welcome note
export default function Day01() {
  return (
    <Letter title="Hi you.">
      <p>This is your countdown to me. Every day until I land in Winnipeg, a new door opens here.</p>
      <p>
        Some are silly, some are sweet, and a few of them you’ll be able to hold. One door a day,
        no skipping ahead (I’ll know).
      </p>
      <p>See you at the bottom of the calendar.</p>
      <Countdown />
    </Letter>
  )
}
