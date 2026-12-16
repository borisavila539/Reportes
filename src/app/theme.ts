import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** Misma clave que lee el script de index.html para aplicar el tema antes de pintar. */
const STORAGE_KEY = 'reportes:tema'

const listeners = new Set<() => void>()
let darkQuery: MediaQueryList | undefined
let elegido = leerGuardado()

function leerGuardado(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function aplicar() {
  if (elegido) document.documentElement.dataset.theme = elegido
  else delete document.documentElement.dataset.theme
}

function avisar() {
  for (const listener of listeners) listener()
}

function onStorage(e: StorageEvent) {
  if (e.key !== STORAGE_KEY) return
  elegido = leerGuardado()
  aplicar()
  avisar()
}

function subscribe(listener: () => void) {
  darkQuery ??= matchMedia('(prefers-color-scheme: dark)')
  if (listeners.size === 0) {
    darkQuery.addEventListener('change', avisar)
    window.addEventListener('storage', onStorage)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    darkQuery?.removeEventListener('change', avisar)
    window.removeEventListener('storage', onStorage)
  }
}

/** Tema en uso: el que eligió la persona o, si no eligió, el del sistema. */
function getTheme(): Theme {
  darkQuery ??= matchMedia('(prefers-color-scheme: dark)')
  return elegido ?? (darkQuery.matches ? 'dark' : 'light')
}

/** Fija el tema, lo recuerda para la próxima visita y lo comparte con otras pestañas. */
export function setTheme(theme: Theme) {
  elegido = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Sin almacenamiento (modo privado estricto): el tema dura lo que dure la pestaña
  }
  aplicar()
  avisar()
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme)
}
