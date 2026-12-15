// ─────────────────────────────────────────────
//  One file per day. To add a day:
//    1. Copy Day01.jsx → Day12.jsx (or any free day) and change the content
//    2. Import it below and add it to `days`
//  Any door not listed here shows the "Signal lost" glitch screen.
//  Door 25 is the VR finale — it only unlocks with the secret tap (see App.jsx).
// ─────────────────────────────────────────────
import Day01 from './Day01'
import Day02 from './Day02'
import Day03 from './Day03'
import Day04 from './Day04'
import Day05 from './Day05'
import Day06 from './Day06'
import Day07 from './Day07'
import Day08 from './Day08'
import Day09 from './Day09'
import Day10 from './Day10'
import Day11 from './Day11'
import Day13 from './Day13'
import Day15 from './Day15'
import Day16 from './Day16'
import Day25 from './Day25'

export const days = {
  1: Day01,
  2: Day02,
  3: Day03,
  4: Day04,
  5: Day05,
  6: Day06,
  7: Day07,
  8: Day08,
  9: Day09,
  10: Day10,
  11: Day11,
  13: Day13,
  15: Day15,
  16: Day16,
  25: Day25,
}
