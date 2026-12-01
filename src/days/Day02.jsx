import Coupon from '../components/blocks/Coupon'

// Wed Dec 2 — movie pick pass
export default function Day02() {
  return (
    <Coupon
      title="A little power, just for you"
      label="Movie night pass"
      headline="You pick the movie"
      valid="any night before Dec 23"
    >
      Our next movie night, your choice. No veto, no complaining. Yes, even if it’s a musical.
    </Coupon>
  )
}
