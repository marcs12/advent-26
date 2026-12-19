import Recovered from '../components/restored/Recovered'
import MenuCard from '../components/restored/MenuCard'

// Sun Dec 20 — recovered: Winnipeg in August, as a dinner menu. Dessert is real.
// TODO (Marc): order her an Uber Eats dessert for tonight, and change the
// dessert line below if you pick a time or a place.
export default function Day20() {
  return (
    <Recovered label="Winnipeg, August">
      <h2 className="sheet__title" id="sheet-title">Summer with you, served in courses</h2>
      <MenuCard
        house="Le Petit Marc"
        place="Winnipeg · August 2026"
        courses={[
          ['To begin', 'A wedding', 'and a dance floor'],
          ['Entrée', 'Le Petit Chef', 'a tiny chef, cooking on our plates'],
          ['Main', 'The ship in the museum', 'and a day of painting, August 25'],
        ]}
        dessert={['Tonight, at your door', 'Keep your phone close this evening.']}
      />
      <p className="block-hint">The last course isn’t a memory. It’s on its way.</p>
    </Recovered>
  )
}
