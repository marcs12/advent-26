import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import XRApp from './XRApp'

// Text in the film is drawn into textures, so wait for the fonts first
const fonts = ['800 100px Fraunces', '600 100px Fraunces', '500 40px Figtree']
Promise.race([
  Promise.all(fonts.map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 3000)),
])
  .catch(() => {})
  .then(() => {
    createRoot(document.getElementById('root')).render(
      <StrictMode>
        <XRApp />
      </StrictMode>,
    )
  })
