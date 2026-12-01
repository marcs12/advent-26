import { createContext, useContext } from 'react'

/** Gives blocks inside a day access to the day number and saved state. */
export const DayContext = createContext({
  day: 0,
  opened: new Set(),
  mark: () => {},
})

export const useDay = () => useContext(DayContext)
