import { useMemo } from 'react'
import { BarList } from '../../../components/report/BarList'
import { KpiTiles } from '../../../components/report/KpiTiles'
import { formatCurrency, formatDate, formatInteger, formatPercent } from '../../../lib/format'
import { CHART_FILTER, useSaldos, type ChartBy } from '../saldosContext'
import r from '../../../components/report/report.module.css'
import s from './saldos.module.css'

const TABS: [ChartBy, string][] = [
  ['antiguedad', 'Antigüedad'],
  ['empresa', 'Empresa'],
  ['ruta', 'Ruta'],
  ['vendedor', 'Vendedor'],
]

const plural = (n: number, one: string, many: string) => `${formatInteger(n)} ${n === 1 ? one : many}`

/** Cifras clave y gráfica del saldo por antigüedad, empresa, ruta o vendedor. */
export function SaldosOverview() {
  const { state, derived, actions } = useSaldos()
  const { resumen } = derived
  const corte = formatDate(state.filters.corte)
  const porVencer = resumen.saldo - resumen.vencido
  const filter = CHART_FILTER[state.chartBy]

  const bars = useMemo(
    () => derived.bars.map((b) => ({ ...b, text: formatCurrency(b.value) })),
    [derived.bars],
  )
  const selected = useMemo(() => new Set(filter ? state.filters[filter] : []), [filter, state.filters])

  return (
    <div className={r.overview}>
      <KpiTiles
        tiles={[
          {
            label: 'Saldo total',
            value: formatCurrency(resumen.saldo),
            note: `${plural(resumen.facturas, 'factura', 'facturas')} de ${plural(resumen.clientes, 'cliente', 'clientes')}`,
          },
          {
            label: 'Saldo vencido',
            value: formatCurrency(resumen.vencido),
            note: `${formatPercent(resumen.saldo ? resumen.vencido / resumen.saldo : 0)} del saldo · venció antes del ${corte}`,
          },
          {
            label: 'Saldo por vencer',
            value: formatCurrency(porVencer),
            note: `vence del ${corte} en adelante`,
          },
          {
            label: 'Clientes con saldo vencido',
            value: `${formatInteger(resumen.clientesVencidos)} de ${formatInteger(resumen.clientes)}`,
            note: resumen.diasAtraso ? `atraso máximo: ${plural(resumen.diasAtraso, 'día', 'días')}` : 'nadie tiene atraso',
          },
        ]}
      />
      <section className={r.card} aria-labelledby="saldo-por">
        <div className={s.chartHead}>
          <h2 id="saldo-por">Saldo por</h2>
          <div className={s.tabs} role="tablist" aria-label="Repartir el saldo por">
            {TABS.map(([by, label]) => (
              <button
                key={by}
                type="button"
                role="tab"
                aria-selected={state.chartBy === by}
                className={s.tab}
                onClick={() => actions.setChartBy(by)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className={r.hint}>
          {filter
            ? 'Toca una barra para filtrar.'
            : `Vencido: venció antes del ${corte}. Los tramos cuentan los días que faltan para vencer.`}
        </p>
        {bars.some((b) => b.value) ? (
          <BarList bars={bars} onToggle={filter ? (key) => actions.toggleFilter(filter, key) : undefined} selected={selected} />
        ) : (
          <p className={r.hint}>No hay saldo con estos filtros.</p>
        )}
      </section>
    </div>
  )
}
