import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons'
import s from './Dialog.module.css'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  /** 'center' = ventana al centro; 'side' = panel pegado a la derecha */
  placement?: 'center' | 'side'
  /** 'wide' = ventana al centro más ancha, para tablas */
  size?: 'normal' | 'wide'
  children: ReactNode
  footer?: ReactNode
}

/**
 * Diálogo modal con <dialog> nativo: atrapa el foco, cierra con Escape
 * y al tocar fuera. El contenido se monta solo mientras está abierto.
 */
export function Dialog({ open, onClose, title, placement = 'center', size = 'normal', children, footer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    else if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`${s.dialog} ${placement === 'side' ? s.side : ''} ${size === 'wide' ? s.wide : ''}`}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {open ? (
        <div className={s.inner}>
          <header className={s.head}>
            <h2>{title}</h2>
            <button type="button" className={s.close} onClick={onClose} aria-label="Cerrar">
              <CloseIcon />
            </button>
          </header>
          <div className={s.body}>{children}</div>
          {footer ? <footer className={s.foot}>{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  )
}
