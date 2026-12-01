import { useRef, useState } from 'react'
import Header from './components/Header'
import DoorGrid from './components/DoorGrid'
import Sheet from './components/Sheet'
import Toast from './components/Toast'
import GlowLayer from './components/GlowLayer'
import Soon from './components/blocks/Soon'
import { days } from './days'
import { DayContext } from './days/DayContext'
import { useNow } from './hooks/useNow'
import { usePreview } from './hooks/usePreview'
import { useOpened } from './hooks/useOpened'
import { calendarDay } from './lib/time'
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

  const isUnlocked = (n) => preview || n <= today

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
    setToast({ id: Date.now(), message: `Door ${n} opens Dec ${n}. No peeking.` })
  }

  const DayContent = days[activeDay] ?? Soon

  return (
    <>
      <main className="page">
        <Header now={now} today={today} preview={preview} />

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
