import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './app/router'
import { preloadDatos } from './data/workbook'
import './styles/global.css'

// El Excel empieza a descargarse mientras se arma la pantalla
preloadDatos()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
