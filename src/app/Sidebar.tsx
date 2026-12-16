import { NavLink } from 'react-router'
import { SOURCE_FILE } from '../data/workbook'
import { REPORTS } from './reports'
import s from './Sidebar.module.css'
import { ThemeToggle } from './ThemeToggle'

interface SidebarProps {
  id: string
  open: boolean
  onNavigate: () => void
}

/** Menú lateral para cambiar de reporte. */
export function Sidebar({ id, open, onNavigate }: SidebarProps) {
  return (
    <aside id={id} className={`${s.sidebar} ${open ? s.open : ''}`} aria-label="Menú de reportes">
      <div className={s.brand}>
        <span className={s.logo} aria-hidden="true">R</span>
        <div>
          <b>Reportes</b>
          <small>SuperTiendas Xtra</small>
        </div>
      </div>
      <h2 className={s.section}>Reportes</h2>
      <nav className={s.nav}>
        {REPORTS.map(({ path, label, icon: Icon, status }) => (
          <NavLink key={path} to={path} className={s.link} onClick={onNavigate}>
            <Icon className={s.icon} />
            <span className={s.label}>{label}</span>
            {status === 'pronto' ? <span className={s.pill}>Pronto</span> : null}
          </NavLink>
        ))}
      </nav>
      <div className={s.footer}>
        <ThemeToggle />
        <p className={s.source}>Fuente: {SOURCE_FILE}</p>
      </div>
    </aside>
  )
}
