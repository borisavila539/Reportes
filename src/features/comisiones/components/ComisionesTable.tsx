import { useMemo } from 'react'
import { DataTable, type TableColumn } from '../../../components/report/DataTable'
import { Pagination } from '../../../components/report/Pagination'
import { SearchBox } from '../../../components/report/SearchBox'
import { formatNumber, type NumberFormat } from '../../../lib/format'
import { searchTerms } from '../../../lib/text'
import { rowCountText, totalTexts, VISTAS, type ComisionRow, type Vista } from '../comisiones'
import { useComisiones } from '../comisionesContext'
import r from '../../../components/report/report.module.css'
import s from './comisiones.module.css'

export function ComisionesTable() {
  const { state, derived, actions } = useComisiones()
  const { columns, rows } = derived.report

  const tableColumns = useMemo(
    () =>
      columns.map(
        (c): TableColumn<ComisionRow, string> =>
          c.value
            ? {
                key: c.key,
                label: c.label,
                kind: 'number',
                group: c.group,
                strong: c.strong,
                value: c.value,
                format: (n) => formatNumber(c.type as NumberFormat, n),
                zero: c.zero,
              }
            : { key: c.key, label: c.label, kind: 'text', group: c.group, wrap: c.wrap, text: c.text! },
      ),
    [columns],
  )
  const totals = useMemo(() => totalTexts(rows, columns), [rows, columns])

  return (
    <section className={r.tableCard} aria-label="Detalle de comisiones">
      <div className={r.toolbar}>
        <SearchBox
          label="Buscar en la tabla de comisiones"
          placeholder="Buscar vendedor, factura, cliente o producto…"
          value={state.query}
          onChange={actions.setQuery}
        />
        <label className={s.viewSelect}>
          Ver
          <select className="control" value={state.vista} onChange={(e) => actions.setVista(e.target.value as Vista)}>
            {VISTAS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <span className={r.count} aria-live="polite">
          {rowCountText(rows.length)}
        </span>
      </div>

      <DataTable
        columns={tableColumns}
        rows={derived.pageRows}
        totals={totals}
        sort={state.sort}
        onSort={actions.toggleSort}
        terms={searchTerms(state.query)}
        emptyText={
          state.query
            ? `No hay resultados para “${state.query}” con estos filtros.`
            : 'Ninguna factura pagada en este período con estos filtros.'
        }
        stale={derived.isStale}
      />

      <Pagination
        total={rows.length}
        page={state.page}
        pageCount={derived.pageCount}
        pageSize={state.pageSize}
        onPage={actions.setPage}
        onPageSize={actions.setPageSize}
      />
    </section>
  )
}
