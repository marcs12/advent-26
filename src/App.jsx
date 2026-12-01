import { useState } from 'react'
import Header from './components/Header'
import DoorGrid from './components/DoorGrid'
import Sheet from './components/Sheet'
import Toast from './components/Toast'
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

  const [activeDay, setActiveDay] = useState(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const isUnlocked = (n) => preview || n <= today

  function handleOpen(n, firstTime) {
    if (firstTime) mark(n)
    setActiveDay(n)
    setSheetOpen(true)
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

      <DayContext.Provider value={{ day: activeDay, opened, mark }}>
        <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
          {activeDay && (
            <div key={activeDay}>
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
