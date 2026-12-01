import { FROM } from '../../config'
import './blocks.css'

/**
 * A note from you.
 *
 * <Letter title="Hi you.">
 *   <p>First paragraph</p>
 *   <p>Second paragraph</p>
 * </Letter>
 *
 * Pass signOff={false} to hide the "— Marc" line.
 */
export default function Letter({ title, signOff = true, children }) {
  return (
    <>
      <h2 className="sheet__title" id="sheet-title">{title}</h2>
      <div className="letter">{children}</div>
      {signOff && <p className="letter__sign">— {FROM}</p>}
    </>
  )
}
