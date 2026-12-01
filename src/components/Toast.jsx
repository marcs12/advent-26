import { useEffect, useState } from 'react'
import './Toast.css'

/** Little pill at the top, e.g. "Door 7 opens Dec 7. No peeking." */
export default function Toast({ toast }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!toast) return
    setVisible(true)
    const id = setTimeout(() => setVisible(false), 2200)
    return () => clearTimeout(id)
  }, [toast])

  return (
    <div className={`toast ${visible ? 'is-visible' : ''}`} role="status">
      {toast?.message}
    </div>
  )
}
