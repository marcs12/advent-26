import './Arrival.css'

/** Door 24: the signal is whole, because he's there. */
export default function Arrival({ photo, title, children }) {
  return (
    <div className="arrival">
      <div className="arrival__glow" aria-hidden="true" />
      <h2 className="arrival__title" id="sheet-title">{title}</h2>
      {photo && <img className="arrival__photo" src={photo} alt="" />}
      <div className="arrival__text">{children}</div>
    </div>
  )
}
