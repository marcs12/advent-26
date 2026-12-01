import { useCallback, useState } from 'react'
import { STORAGE_KEY } from '../config'

function load() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'))
  } catch {
    return new Set()
  }
}

function persist(set) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]))
  } catch {
    /* private browsing or storage blocked — the calendar still works */
  }
}

/**
 * Remembers what she has opened, in her browser.
 * Holds door numbers (1, 2, …) and other flags like scratched cards ('s3').
 * When `dontSave` is true (preview mode) changes stay in memory only.
 */
export function useOpened(dontSave) {
  const [opened, setOpened] = useState(load)

  const mark = useCallback(
    (id) =>
      setOpened((prev) => {
        if (prev.has(id)) return prev
        const next = new Set(prev).add(id)
        if (!dontSave) persist(next)
        return next
      }),
    [dontSave],
  )

  return [opened, mark]
}
