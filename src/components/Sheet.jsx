import { useEffect, useRef } from 'react'
import './Sheet.css'

/** Bottom sheet that slides up with a door's contents. */
export default function Sheet({ open, onClose, children }) {
  const sheetRef = useRef(null)
  const closeRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    sheetRef.current.scrollTop = 0
    closeRef.current.focus({ preventScroll: true })

    const onKey = (e) => e.key === 'Escape' && onCloseRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className={`sheet-layer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
      <div className="sheet-scrim" onClick={onClose} />
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
      >
        {/* Sticky bar: the close button stays put while the content scrolls */}
        <div className="sheet__bar">
          <button ref={closeRef} type="button" className="sheet__close" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
