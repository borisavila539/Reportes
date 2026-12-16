import { MultiSelect } from '../../../components/MultiSelect'
import { formatMonthLong } from '../../../lib/format'
import { defaultFilters, periodoDe, rangoDeMes } from '../comisiones'
import { useComisiones } from '../comisionesContext'
import s from '../../../components/report/report.module.css'

const seleccionados = (n: number) => `${n} seleccionados`

export function ComisionesFiltersBar() {
  const {
    state: { filters },
    derived: { catalogos },
    actions: { updateFilters, resetFilters },
  } = useComisiones()
  const periodo = periodoDe(filters)

  return (
    <form className={s.filters} aria-label="Filtros de comisiones" onSubmit={(e) => e.preventDefault()}>
      <label className="field">
        <span className="field-label">Período de pago</span>
        <select
          className="control"
          value={periodo}
          onChange={(e) => {
            if (e.target.value !== 'personalizado') updateFilters(rangoDeMes(e.target.value))
          }}
        >
          {catalogos.meses.map((m) => (
            <option key={m} value={m}>
              {formatMonthLong(m)}
            </option>
          ))}
          <option value="personalizado">Personalizado</option>
        </select>
      </label>
      <label className="field">
        <span className="field-label">Pagadas desde</span>
        <input
          type="date"
          className="control"
          value={filters.desde}
          max={filters.hasta}
          onChange={(e) => updateFilters({ desde: e.target.value || defaultFilters().desde })}
        />
      </label>
      <label className="field">
        <span className="field-label">Pagadas hasta</span>
        <input
          type="date"
          className="control"
          value={filters.hasta}
          min={filters.desde}
          onChange={(e) => updateFilters({ hasta: e.target.value || defaultFilters().hasta })}
        />
      </label>
      <MultiSelect
        label="Vendedor"
        options={catalogos.vendedores}
        value={filters.vendedores}
        onChange={(vendedores) => updateFilters({ vendedores })}
        allLabel="Todos"
        manyLabel={seleccionados}
      />
      <label className="field">
        <span className="field-label">Condición</span>
        <select className="control" value={filters.condicion} onChange={(e) => updateFilters({ condicion: e.target.value })}>
          <option value="">Crédito y contado</option>
          {catalogos.condiciones.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <button type="button" className={`btn-link ${s.reset}`} onClick={resetFilters}>
        Limpiar filtros
      </button>
    </form>
  )
}
