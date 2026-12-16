import s from './report.module.css'

export interface BarItem {
  key: string
  label: string
  value: number
  /** Valor como se muestra junto a la barra */
  text: string
}

interface BarListProps {
  bars: readonly BarItem[]
  /** Si se da, cada barra es un botón que agrega o quita su elemento del filtro */
  onToggle?: (key: string) => void
  /** Elementos marcados en el filtro; el resto se atenúa */
  selected?: ReadonlySet<string>
}

/** Barras horizontales de un solo color, con el valor escrito al lado. */
export function BarList({ bars, onToggle, selected }: BarListProps) {
  const max = Math.max(1, ...bars.map((b) => b.value))
  // La barra más larga deja espacio para la cifra más larga, así ninguna se sale en pantallas angostas
  const reserve = `${(Math.max(0, ...bars.map((b) => b.text.length)) * 0.55).toFixed(1)}em`

  return (
    <ul className={s.bars}>
      {bars.map((b) => {
        const ratio = (Math.max(0, b.value) / max).toFixed(4)
        const content = (
          <>
            <span className={s.barName}>{b.label}</span>
            <span className={s.barTrack}>
              <span className={s.barFill} style={{ width: `calc((100% - ${reserve} - 8px) * ${ratio})` }} />
              <span className={s.barValue}>{b.text}</span>
            </span>
          </>
        )
        const pressed = selected?.has(b.key) ?? false
        const off = !!selected?.size && !pressed
        return (
          <li key={b.key}>
            {onToggle ? (
              <button
                type="button"
                className={`${s.bar} ${off ? s.barOff : ''}`}
                aria-pressed={pressed}
                title={`${b.label}: ${b.text}`}
                onClick={() => onToggle(b.key)}
              >
                {content}
              </button>
            ) : (
              <div className={`${s.bar} ${s.barStatic}`} title={`${b.label}: ${b.text}`}>
                {content}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
