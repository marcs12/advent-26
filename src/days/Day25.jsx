import './Day25.css'

// Fri Dec 25 — the VR finale
// Only unlocks with the secret tap after you land (see App.jsx), so she
// never sees this on her phone. Open the calendar on her Quest.
// The film itself lives in src/xr/ — edit src/xr/film.js.
export default function Day25() {
  const href = `${import.meta.env.BASE_URL}xr/`
  return (
    <>
      <h2 className="sheet__title" id="sheet-title">Put the headset on.</h2>
      <p>Sit somewhere comfy. Sound on. About four minutes.</p>
      <a className="day25__enter" href={href}>
        Start
      </a>
    </>
  )
}
