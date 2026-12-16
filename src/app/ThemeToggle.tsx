import { MoonIcon } from '../components/icons'
import { setTheme, useTheme } from './theme'
import s from './Sidebar.module.css'

/** Interruptor de modo oscuro en el menú lateral. */
export function ThemeToggle() {
  const dark = useTheme() === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className={s.themeToggle}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <MoonIcon className={s.icon} />
      <span className={s.label}>Modo oscuro</span>
      <span className={s.switchTrack} aria-hidden="true">
        <span className={s.switchKnob} />
      </span>
    </button>
  )
}
