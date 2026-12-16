import { useEffect, useId, useRef, useState } from 'react'
import { ChevronIcon } from './icons'
import s from './MultiSelect.module.css'

interface MultiSelectProps {
  label: string
  options: readonly string[]
  /** Vacío = todas las opciones */
  value: readonly string[]
  onChange: (value: string[]) => void
  /** Texto cuando no hay nada marcado, p. ej. "Todas" */
  allLabel: string
  /** Texto cuando hay varias marcadas, p. ej. n => `${n} seleccionadas` */
  manyLabel: (n: number) => string
}

/** Lista desplegable con casillas para elegir varias opciones de un filtro. */
export function MultiSelect({ label, options, value, onChange, allLabel, manyLabel }: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const selected = new Set(value)
  const summary = !value.length ? allLabel : value.length === 1 ? value[0] : manyLabel(value.length)
  const toggle = (option: string) =>
    onChange(selected.has(option) ? value.filter((v) => v !== option) : [...value, option])

  return (
    <div className={`field ${s.root}`} ref={rootRef}>
      <span className="field-label" id={`${id}-label`}>{label}</span>
      <button
        ref={buttonRef}
        type="button"
        className={`control ${s.button}`}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={`${id}-pop`}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => setOpen((o) => !o)}
      >
        <span id={`${id}-value`} className={s.value}>{summary}</span>
        <ChevronIcon className={s.chevron} />
      </button>
      {open ? (
        <div className={s.pop} id={`${id}-pop`} role="group" aria-labelledby={`${id}-label`}>
          <label className="check">
            <input type="checkbox" checked={!value.length} onChange={() => onChange([])} />
            {allLabel}
          </label>
          <hr className={s.sep} />
          {options.map((o) => (
            <label className="check" key={o}>
              <input type="checkbox" checked={selected.has(o)} onChange={() => toggle(o)} />
              {o}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  )
}
