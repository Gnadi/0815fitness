import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router'
import { App } from './App'
import { VORSCHAU } from './config/betreiber'
import './plakat/schriften.css'
import './styles.css'

const Router = VORSCHAU ? MemoryRouter : BrowserRouter
createRoot(document.getElementById('root')!).render(<StrictMode><Router><App /></Router></StrictMode>)
