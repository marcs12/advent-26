import './MenuCard.css'

/** An elegant little menu: each course is a memory; the last one is real. */
export default function MenuCard({ house, place, courses = [], dessert }) {
  return (
    <div className="menu">
      <p className="menu__house">{house}</p>
      <p className="menu__place">{place}</p>
      <span className="menu__rule" />
      {courses.map(([course, dish, note]) => (
        <div className="menu__course" key={course}>
          <small>{course}</small>
          <b>{dish}</b>
          {note && <span>{note}</span>}
        </div>
      ))}
      {dessert && (
        <div className="menu__course is-dessert">
          <small>Dessert</small>
          <b>{dessert[0]}</b>
          {dessert[1] && <span>{dessert[1]}</span>}
        </div>
      )}
    </div>
  )
}
