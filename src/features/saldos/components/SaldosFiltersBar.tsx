import { useMemo } from 'react'
import { MultiSelect } from '../../../components/MultiSelect'
import { todayIso } from '../../../lib/dates'
import { compareText } from '../../../lib/text'
import { CORTE_INICIAL, type EstadoFiltro } from '../saldos'
import { useSaldos } from '../saldosContext'
import s from '../../../components/report/report.module.css'

const seleccionadas = (n: number) => `${n} seleccionadas`
const seleccionados = (n: number) => `${n} seleccionados`

/** Opciones que corresponden a los otros filtros, más las ya marcadas para poder desmarcarlas. */
const opciones = (values: Iterable<string>, marcadas: readonly string[]) =>
  [...new Set([...values, ...marcadas])].sort(compareText)

export function SaldosFiltersBar() {
  const {
    state: { filters },
    derived: { catalogos },
    actions: { updateFilters, resetFilters },
    meta: { facturas },
  } = useSaldos()

  // Listas dependientes: Empresa -> Ruta -> Vendedor -> Cliente
  const { rutas, vendedores, clientes } = useMemo(() => {
    const emp = new Set(filters.empresas)
    const rut = new Set(filters.rutas)
    const ven = new Set(filters.vendedores)
    const enEmpresa = facturas.filter((f) => !emp.size || emp.has(f.empresa))
    const enRuta = enEmpresa.filter((f) => !rut.size || rut.has(f.ruta))
    const enVendedor = enRuta.filter((f) => !ven.size || ven.has(f.vendedor))
    return {
      rutas: opciones(
        enEmpresa.map((f) => f.ruta),
        filters.rutas,
      ),
      vendedores: opciones(
        enRuta.map((f) => f.vendedor),
        filters.vendedores,
      ),
      clientes: opciones(
        enVendedor.map((f) => f.cliente),
        filters.clientes,
      ),
    }
  }, [facturas, filters.empresas, filters.rutas, filters.vendedores, filters.clientes])

  return (
    <form className={s.filters} aria-label="Filtros de saldos" onSubmit={(e) => e.preventDefault()}>
      <label className="field">
        <span className="field-label">Saldo a la fecha</span>
        <input
          type="date"
          className="control"
          value={filters.corte}
          min={catalogos.primeraElaboracion}
          onChange={(e) => updateFilters({ corte: e.target.value || CORTE_INICIAL })}
        />
      </label>
      <button type="button" className={`btn ${s.today}`} onClick={() => updateFilters({ corte: todayIso() })}>
        Hoy
      </button>
      <MultiSelect
        label="Empresa"
        options={catalogos.empresas}
        value={filters.empresas}
        onChange={(empresas) => updateFilters({ empresas })}
        allLabel="Todas"
        manyLabel={seleccionadas}
      />
      <MultiSelect
        label="Ruta"
        options={rutas}
        value={filters.rutas}
        onChange={(rutas) => updateFilters({ rutas })}
        allLabel="Todas"
        manyLabel={seleccionadas}
      />
      <MultiSelect
        label="Vendedor"
        options={vendedores}
        value={filters.vendedores}
        onChange={(vendedores) => updateFilters({ vendedores })}
        allLabel="Todos"
        manyLabel={seleccionados}
      />
      <MultiSelect
        label="Cliente"
        options={clientes}
        value={filters.clientes}
        onChange={(clientes) => updateFilters({ clientes })}
        allLabel="Todos"
        manyLabel={seleccionados}
      />
      <label className="field">
        <span className="field-label">Saldo</span>
        <select
          className="control"
          value={filters.estado}
          onChange={(e) => updateFilters({ estado: e.target.value as EstadoFiltro })}
        >
          <option value="">Todo el saldo</option>
          <option value="vencido">Solo vencido</option>
          <option value="porVencer">Solo por vencer</option>
        </select>
      </label>
      <button type="button" className={`btn-link ${s.reset}`} onClick={resetFilters}>
        Limpiar filtros
      </button>
    </form>
  )
}
