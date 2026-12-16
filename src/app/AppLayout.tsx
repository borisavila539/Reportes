import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { MenuIcon } from '../components/icons'
import { ToastProvider } from '../components/Toast'
import { Sidebar } from './Sidebar'
import s from './AppLayout.module.css'

/** Estructura común: menú lateral a la izquierda y el reporte elegido a la derecha. */
export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false)
  const { pathname } = useLocation()

  useEffect(() => {
    if (!navOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [navOpen])

  return (
    <ToastProvider>
      <a className={s.skip} href="#contenido">
        Saltar al contenido
      </a>
      <div className={s.app}>
        <Sidebar id="menu-lateral" open={navOpen} onNavigate={() => setNavOpen(false)} />
        {navOpen ? <div className={s.scrim} onClick={() => setNavOpen(false)} aria-hidden="true" /> : null}
        <main className={s.main} key={pathname} id="contenido" tabIndex={-1}>
          <div className={s.topbar}>
            <button
              type="button"
              className={s.menuButton}
              aria-label="Abrir menú"
              aria-controls="menu-lateral"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
            >
              <MenuIcon />
            </button>
            <b>Reportes</b>
          </div>
          <Suspense fallback={<p className={s.loading} role="status">Cargando reporte…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </ToastProvider>
  )
}
