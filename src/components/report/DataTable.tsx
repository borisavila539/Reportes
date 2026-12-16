import { isZero } from '../../export/table'
import { Highlight } from './Highlight'
import s from './report.module.css'

interface ColumnBase<K extends string> {
  key: K
  label: string
  /** Encabezado agrupado sobre columnas seguidas, p. ej. "Días vencidos" */
  group?: string
  /** El texto puede partirse en dos líneas */
  wrap?: boolean
  /** Cifra destacada (negrita) */
  strong?: boolean
}

export type TableColumn<R, K extends string> = ColumnBase<K> &
  (
    | { kind: 'text'; text: (row: R) => string }
    | {
        kind: 'number'
        value: (row: R) => number
        format: (n: number) => string
        /** Cómo se muestran los ceros, p. ej. "–" (atenuado) */
        zero?: string
      }
  )

export interface TableSort<K extends string> {
  key: K
  direction: 'asc' | 'desc'
}

interface DataTableProps<R extends { id: string }, K extends string> {
  columns: readonly TableColumn<R, K>[]
  /** Filas de la página visible */
  rows: readonly R[]
  /** Fila de totales ya en texto; null = sin totales */
  totals: readonly string[] | null
  sort: TableSort<K>
  onSort: (key: K) => void
  /** Palabras buscadas, para resaltarlas en las columnas de texto */
  terms: readonly string[]
  emptyText: string
  /** La tabla aún muestra el resultado anterior (búsqueda en curso) */
  stale?: boolean
}

/** Tabla de columnas fijas con orden por encabezado, encabezado agrupado opcional y fila de totales. */
export function DataTable<R extends { id: string }, K extends string>({
  columns,
  rows,
  totals,
  sort,
  onSort,
  terms,
  emptyText,
  stale = false,
}: DataTableProps<R, K>) {
  const groups = groupRuns(columns)
  const groupStarts = new Set(groups.filter((g) => g.label).map((g) => g.start))

  const cellClass = (c: TableColumn<R, K>, i: number, extra = '') =>
    [c.kind === 'number' ? s.num : '', c.wrap ? s.wrap : '', c.strong ? s.strong : '', groupStarts.has(i) ? s.sep : '', extra]
      .filter(Boolean)
      .join(' ') || undefined

  return (
    <div className={s.scroll}>
      <table className={`${s.table} ${s.fixed} ${stale ? s.stale : ''}`}>
        <thead>
          {groupStarts.size ? (
            <tr>
              {groups.map((g) =>
                g.label ? (
                  <th key={g.start} className={`${s.groupHead} ${s.sep}`} colSpan={g.span} scope="colgroup">
                    {g.label}
                  </th>
                ) : (
                  <th key={g.start} className={s.groupGap} colSpan={g.span} aria-hidden="true" />
                ),
              )}
            </tr>
          ) : null}
          <tr>
            {columns.map((c, i) => {
              const dir = sort.key === c.key ? sort.direction : null
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={cellClass(c, i)}
                  aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                >
                  <button type="button" className={s.sortButton} onClick={() => onSort(c.key)}>
                    {c.group ? <span className="visually-hidden">{c.group}: </span> : null}
                    {c.label}
                    <span className={s.sortArrow} aria-hidden="true">
                      {dir === 'asc' ? '▲' : dir === 'desc' ? '▼' : ''}
                    </span>
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row) => (
              <tr key={row.id}>
                {columns.map((c, i) => {
                  if (c.kind === 'text') {
                    return (
                      <td key={c.key} className={cellClass(c, i)}>
                        <Highlight text={c.text(row)} terms={terms} />
                      </td>
                    )
                  }
                  const v = c.value(row)
                  const dash = c.zero !== undefined && isZero(v)
                  return (
                    <td key={c.key} className={cellClass(c, i, dash ? s.zero : '')}>
                      {dash ? c.zero : c.format(v)}
                    </td>
                  )
                })}
              </tr>
            ))
          ) : (
            <tr>
              <td className={s.empty} colSpan={columns.length}>
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
        {totals && rows.length ? (
          <tfoot>
            <tr>
              {columns.map((c, i) => (
                <td key={c.key} className={cellClass(c, i)}>
                  {totals[i]}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}

/** Tramos de columnas seguidas con el mismo grupo (o sin grupo). */
function groupRuns<R, K extends string>(columns: readonly TableColumn<R, K>[]) {
  const runs: { label: string; start: number; span: number }[] = []
  columns.forEach((c, i) => {
    const label = c.group ?? ''
    const last = runs.at(-1)
    if (last && last.label === label) last.span++
    else runs.push({ label, start: i, span: 1 })
  })
  return runs
}
