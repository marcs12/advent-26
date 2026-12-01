import { LAND } from '../../config'
import { useNow } from '../../hooks/useNow'
import { formatCountdown } from '../../lib/time'
import './blocks.css'

/**
 * Live countdown box. Defaults to your landing time.
 *
 * <Countdown />
 * <Countdown label="Until movie night" to={Date.UTC(2026, 11, 18, 2)} />
 */
export default function Countdown({ label = 'Until I land', to = LAND }) {
  const now = useNow()
  return (
    <div className="countdown">
      <span>{label}</span>
      <b>{formatCountdown(to - now)}</b>
    </div>
  )
}
