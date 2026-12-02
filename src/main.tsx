import { createRoot } from 'react-dom/client'
import '@fontsource/anton'
import '@fontsource/sedgwick-ave-display'
import '@fontsource/jetbrains-mono'
import '@fontsource-variable/space-grotesk'
import './app.css'
import App from './App'
import { ctx } from './audio/engine'
import { LOOPS, getLoop } from './audio/loops'
import { SHOTS, getShot } from './audio/oneshots'
import { scan } from './audio/scan'
import { beat } from './beat/store'
if (import.meta.env.DEV) Object.assign(window, { __t: { ctx, LOOPS, SHOTS, getLoop, getShot, scan, beat } })
createRoot(document.getElementById('root')!).render(<App />)
