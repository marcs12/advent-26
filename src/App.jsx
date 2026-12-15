import { useRef, useState } from 'react'
import Header from './components/Header'
import DoorGrid from './components/DoorGrid'
import Sheet from './components/Sheet'
import Toast from './components/Toast'
import GlowLayer from './components/GlowLayer'
import Glitch from './components/blocks/Glitch'
import { days } from './days'
import { DayContext } from './days/DayContext'
import { useNow } from './hooks/useNow'
import { usePreview } from './hooks/usePreview'
import { useOpened } from './hooks/useOpened'
import { calendarDay } from './lib/time'
import { LAND, SECRET_DOOR, SECRET_TAPS, UNLOCK_KEY } from './config'
import './App.css'

export default function App() {
  const now = useNow()
  const preview = usePreview()
  const today = calendarDay(new Date(now))
  const [opened, mark] = useOpened(preview)
  const glowRef = useRef(null)
  const glowBusy = useRef(false)

  const [activeDay, setActiveDay] = useState(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [secretOpen, setSecretOpen] = useState(() => readUnlock())
  const taps = useRef([])

  const landed = now >= LAND
  const isUnlocked = (n) => (n === SECRET_DOOR ? preview || secretOpen : preview || n <= today)

  // Secret: tap the big title 5 times quickly. Only does anything after you land
  // (or in preview, where it just confirms the gesture works).
  function handleSecretTap() {
    const t = Date.now()
    taps.current = [...taps.current.filter((x) => t - x < 2500), t]
    if (taps.current.length < SECRET_TAPS) return
    taps.current = []
    if (preview) {
      setToast({ id: t, message: 'Secret tap works ✦' })
    } else if (landed && !secretOpen) {
      try {
        localStorage.setItem(UNLOCK_KEY, '1')
      } catch {}
      setSecretOpen(true)
      setToast({ id: t, message: '✦' })
    }
  }

  function showDay(n) {
    setActiveDay(n)
    setSheetOpen(true)
  }

  function handleOpen(n, firstTime, doorEl) {
    if (!firstTime) {
      showDay(n)
      return
    }
    // Light show first, then the door's contents at the bright peak
    if (glowBusy.current) return
    glowBusy.current = true
    glowRef.current.play(doorEl, () => {
      glowBusy.current = false
      mark(n)
      showDay(n)
    })
  }

  function handleLocked(n) {
    const message =
      n === SECRET_DOOR && landed ? 'This one opens with me.' : `Door ${n} opens Dec ${n}. No peeking.`
    setToast({ id: Date.now(), message })
  }

  const DayContent = days[activeDay] ?? Glitch

  return (
    <>
      <main className="page">
        <Header now={now} today={today} preview={preview} onSecretTap={handleSecretTap} />

        <DoorGrid
          today={today}
          opened={opened}
          isUnlocked={isUnlocked}
          onOpen={handleOpen}
          onLocked={handleLocked}
        />

        <p className="page__foot">A new door opens every morning, Winnipeg time.</p>
      </main>

      <GlowLayer ref={glowRef} />

      <DayContext.Provider value={{ day: activeDay, opened, mark }}>
        <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
          {activeDay && (
            <div key={activeDay} className="sheet__content">
              <p className="sheet__kicker">
                Door {activeDay} · Dec {activeDay}
              </p>
              <DayContent />
            </div>
          )}
        </Sheet>
      </DayContext.Provider>

      <Toast toast={toast} />

      {preview && <div className="preview-badge">Preview mode</div>}
    </>
  )
}

function readUnlock() {
  try {
    return localStorage.getItem(UNLOCK_KEY) === '1'
  } catch {
    return false
  }
}
