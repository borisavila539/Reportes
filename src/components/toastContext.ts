import { createContext, use } from 'react'

export interface ToastContextValue {
  notify: (message: string) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)

/** Muestra un aviso breve al pie de la pantalla. */
export function useToast() {
  const ctx = use(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return ctx.notify
}
