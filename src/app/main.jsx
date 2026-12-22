import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { overlayScroll } from '../ui/overlay-scroll.js'
import { App } from './App.jsx'
import './app.css'
import './identity.css'

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
overlayScroll()
