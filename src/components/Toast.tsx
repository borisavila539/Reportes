import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ToastContext } from './toastContext'
import s from './Toast.module.css'

/** Avisos breves al pie de la pantalla (p. ej. "Se descargó el archivo"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const notify = useCallback((message: string) => setToast({ id: Date.now(), message }), [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  const value = useMemo(() => ({ notify }), [notify])
  return (
    <ToastContext value={value}>
      {children}
      <div className={s.region} role="status" aria-live="polite">
        {toast ? <div className={s.toast} key={toast.id}>{toast.message}</div> : null}
      </div>
    </ToastContext>
  )
}
