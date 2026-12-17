import { createContext, useContext } from 'react'

export const FilmContext = createContext(null)
export const useFilm = () => useContext(FilmContext)
