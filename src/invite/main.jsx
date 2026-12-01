import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import Invite from './Invite'
import './invite.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Invite />
  </StrictMode>,
)
