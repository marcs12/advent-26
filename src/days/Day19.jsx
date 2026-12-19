import Recovered from '../components/restored/Recovered'
import FrostWipe from '../components/restored/FrostWipe'
import lake from '../xr/videos/calgary6.mp4'
import lakeP from '../assets/media/posters/calgary6.jpg'

// Sat Dec 19 — recovered: Lake Louise, frozen (April 29)
export default function Day19() {
  return (
    <Recovered label="Lake Louise, April 29">
      <h2 className="sheet__title" id="sheet-title">Our first time in Banff</h2>
      <p>This one came back a little frozen.</p>
      <FrostWipe src={lake} poster={lakeP} caption="Lake Louise · you in red, dancing on the ice" />
    </Recovered>
  )
}
