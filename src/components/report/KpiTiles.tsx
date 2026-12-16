import s from './report.module.css'

export interface Kpi {
  label: string
  value: string
  note: string
}

interface KpiTilesProps {
  tiles: readonly Kpi[]
  /** 'grid' = 2 × 2 junto a una gráfica; 'row' = una fila a todo el ancho */
  layout?: 'grid' | 'row'
}

/** Cifras clave del reporte. */
export function KpiTiles({ tiles, layout = 'grid' }: KpiTilesProps) {
  return (
    <dl className={`${s.kpis} ${layout === 'row' ? s.kpisRow : ''}`}>
      {tiles.map((t) => (
        <div className={s.kpi} key={t.label}>
          <dt>{t.label}</dt>
          <dd>
            <span className={s.kpiValue}>{t.value}</span>
            <span className={s.kpiNote}>{t.note}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
