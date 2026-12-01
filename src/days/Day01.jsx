import Letter from '../components/blocks/Letter'
import Countdown from '../components/blocks/Countdown'
import TerminalTree from '../ascii/TerminalTree'

// Tue Dec 1 — welcome: a tree made of letters grows while its code types itself
export default function Day01() {
  return (
    <>
      <TerminalTree message="JO MERRY CHRISTMAS I LOVE YOU SEE YOU SOON " />
      <Letter title="Hi Jo. Welcome to your calendar.">
        <p>This is your countdown to me. Every day until I land in Winnipeg, a new door opens here.</p>
        <p>
          Some are silly, some are sweet, and a few of them you’ll be able to hold. One door a day,
          no skipping ahead (I’ll know).
        </p>
        <p>That tree up there is made of 5,000 letters. Look closely, they all say the same thing.</p>
        <Countdown />
      </Letter>
    </>
  )
}
