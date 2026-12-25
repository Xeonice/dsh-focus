import { createRoot } from 'react-dom/client'
import Application from './Application'
import './root.css'

const mode = matchMedia('(prefers-color-scheme: dark)')
function sync() {
  document.documentElement.setAttribute('data-theme', mode.matches ? 'dark' : 'light')
}
sync()
mode.addEventListener('change', sync)
createRoot(document.getElementById('root')!).render(<Application />)
