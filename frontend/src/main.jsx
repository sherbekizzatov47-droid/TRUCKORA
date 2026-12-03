import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles/app.css'
import { App } from './app/App'

document.documentElement.dataset.theme=localStorage.getItem('truckora.theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')
createRoot(document.getElementById('root')).render(<StrictMode><App/></StrictMode>)
import './styles/workspace.css'
