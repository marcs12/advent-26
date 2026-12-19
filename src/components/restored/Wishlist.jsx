import { useState } from 'react'
import './Wishlist.css'

/** Lines she fills in herself. Saved on her phone, for Marc to read when he gets there. */
const KEY = 'advent-our-week'
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? []
  } catch {
    return []
  }
}

export default function Wishlist({ lines = 6, placeholders = [] }) {
  const [items, setItems] = useState(() => {
    const saved = load()
    return Array.from({ length: lines }, (_, i) => saved[i] ?? '')
  })
  function set(i, v) {
    const next = items.map((x, k) => (k === i ? v : x))
    setItems(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {}
  }
  return (
    <ol className="wish">
      {items.map((v, i) => (
        <li key={i}>
          <input value={v} onChange={(e) => set(i, e.target.value)} placeholder={placeholders[i] ?? ''} maxLength={80} enterKeyHint="next" />
        </li>
      ))}
    </ol>
  )
}
