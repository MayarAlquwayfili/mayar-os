import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './tailwind.css'
import App from './App.jsx'
import { installImageFallback } from './utils/imageFallback'
import { primeSfxOnFirstGesture } from './utils/sfx'

// No React Router — the shell is a single-page app only; PDF and other static files
// under `public/` are emitted beside `index.html` at deploy time and must not be routed as SPA HTML.

installImageFallback()
primeSfxOnFirstGesture()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
