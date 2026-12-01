import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

navigator.storage?.persist?.() // ask Chrome not to evict saved workouts

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
