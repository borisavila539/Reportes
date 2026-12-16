import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ColumnsIcon } from '../../../components/icons'
import { Highlight } from '../../../components/report/Highlight'
import { Pagination } from '../../../components/report/Pagination'
import { SearchBox } from '../../../components/report/SearchBox'
import { isZero } from '../../../export/table'
import { searchTerms } from '../../../lib/text'
import { presetOf, PRESETS, type ColumnDef, type ColumnKey } from '../columns'
import { cellText, effectiveSortKey, rowCountText, totalRowTexts, type ReportRow, type SortDirection } from '../saldos'
import { useSaldos } from '../saldosContext'
import { columnAnnouncements } from './dndAnnouncements'
import r from '../../../components/report/report.module.css'
import s from './saldos.module.css'

// Los encabezados se reordenan con mouse o tacto; con teclado se usa el panel de columnas
const HEADER_A11Y = { announcements: columnAnnouncements, screenReaderInstructions: { draggable: '' } }

const groupOf = (c: ColumnDef) => (c.kind === 'measure' ? (c.group ?? '') : '')

/** Tramos de columnas seguidas con el mismo grupo, para la fila de encabezado agrupado. */
function groupRuns(columns: readonly ColumnDef[]) {
  const runs: { label: string; start: number; span: number }[] = []
  columns.forEach((c, i) => {
    const label = groupOf(c)
    const last = runs.at(-1)
    if (last && last.label === label) last.span++
    else runs.push({ label, start: i, span: 1 })
  })
  return runs
}

/** Tabla de saldos con buscador, vistas listas, columnas reordenables y paginación. */
export function SaldosTable({ onOpenColumns }: { onOpenColumns: () => void }) {
  const { state, derived, actions } = useSaldos()
  const { columns, rows, totales } = derived.report
  const sortKey = effectiveSortKey(state.vista.sort, state.vista.columns)
  const terms = searchTerms(state.query)
  const preset = presetOf(state.vista.columns)

  const runs = groupRuns(columns)
  const groupStarts = new Set(runs.filter((g) => g.label).map((g) => g.start))
  const cellClass = (c: ColumnDef, i: number, zero = false) =>
    [
      c.kind === 'measure' ? r.num : '',
      c.kind === 'dimension' && c.wrap ? r.wrap : '',
      groupStarts.has(i) ? r.sep : '',
      zero ? r.zero : '',
    ]
      .filter(Boolean)
      .join(' ') || undefined

  // Arrastrar con el mouse a partir de 6 px; en pantallas táctiles, mantener presionado
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }),
  )
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const keys = state.vista.columns
    actions.moveColumn(keys.indexOf(active.id as ColumnKey), keys.indexOf(over.id as ColumnKey))
  }

  const renderCell = (row: ReportRow, c: ColumnDef, i: number) => {
    const zero = c.kind === 'measure' && c.zero !== undefined && isZero(c.value(row.totales))
    const text = <Highlight text={cellText(row, c)} terms={terms} />
    // El nombre del cliente abre su estado de cuenta cuando la fila es de un solo cliente
    const [clienteId] = row.clienteIds
    const link = c.key === 'cliente' && row.clienteIds.size === 1
    return (
      <td key={c.key} className={cellClass(c, i, zero)}>
        {link ? (
          <button type="button" className={s.cellLink} onClick={() => actions.openEstado(clienteId)}>
            {text}
          </button>
        ) : (
          text
        )}
      </td>
    )
  }

  return (
    <section className={r.tableCard} aria-label="Saldos de clientes">
      <div className={r.toolbar}>
        <SearchBox
          label="Buscar en la tabla"
          placeholder="Buscar en cualquier columna…"
          value={state.query}
          onChange={actions.setQuery}
        />
        <label className={s.preset}>
          Vista
          <select className="control" value={preset?.id ?? ''} onChange={(e) => actions.applyPreset(e.target.value)}>
            {preset ? null : <option value="">Personalizada</option>}
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={onOpenColumns}>
          <ColumnsIcon />
          Columnas
        </button>
        <span className={r.count} aria-live="polite">
          {rowCountText(rows.length)}
        </span>
      </div>
      <p className={r.note}>
        Las filas se agrupan por las columnas de texto visibles y los montos se suman.
        {columns.some((c) => c.key === 'cliente') ? ' Toca un cliente para ver su estado de cuenta.' : ''} Arrastra los
        encabezados para reordenar; toca uno para ordenar.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={HEADER_A11Y}
      >
        <div className={r.scroll}>
          <table className={`${r.table} ${s.compact} ${derived.isStale ? r.stale : ''}`}>
            <thead>
              {groupStarts.size ? (
                <tr>
                  {runs.map((g) =>
                    g.label ? (
                      <th key={g.start} className={`${r.groupHead} ${r.sep}`} colSpan={g.span} scope="colgroup">
                        {g.label}
                      </th>
                    ) : (
                      <th key={g.start} className={r.groupGap} colSpan={g.span} aria-hidden="true" />
                    ),
                  )}
                </tr>
              ) : null}
              <SortableContext items={state.vista.columns} strategy={horizontalListSortingStrategy}>
                <tr>
                  {columns.map((c, i) => (
                    <SortableHeader
                      key={c.key}
                      column={c}
                      separated={groupStarts.has(i)}
                      sort={c.key === sortKey ? state.vista.sort.direction : null}
                      onSort={() => actions.toggleSort(c.key)}
                    />
                  ))}
                </tr>
              </SortableContext>
            </thead>
            <tbody>
              {derived.pageRows.length ? (
                derived.pageRows.map((row) => <tr key={row.id}>{columns.map((c, i) => renderCell(row, c, i))}</tr>)
              ) : (
                <tr>
                  <td className={r.empty} colSpan={columns.length}>
                    {state.query
                      ? `No hay resultados para “${state.query}” con estos filtros.`
                      : 'No hay saldos con estos filtros.'}
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length ? (
              <tfoot>
                <tr>
                  {totalRowTexts(totales, columns).map((text, i) => (
                    <td key={columns[i].key} className={cellClass(columns[i], i)}>
                      {text}
                    </td>
                  ))}
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </DndContext>

      <Pagination
        total={rows.length}
        page={state.page}
        pageCount={derived.pageCount}
        pageSize={state.vista.pageSize}
        onPage={actions.setPage}
        onPageSize={actions.setPageSize}
      />
    </section>
  )
}

interface SortableHeaderProps {
  column: ColumnDef
  separated: boolean
  sort: SortDirection | null
  onSort: () => void
}

function SortableHeader({ column, separated, sort, onSort }: SortableHeaderProps) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: column.key })
  const ariaSort = sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : undefined
  const group = groupOf(column)

  return (
    <th
      ref={setNodeRef}
      {...listeners}
      scope="col"
      aria-sort={ariaSort}
      className={[column.kind === 'measure' ? r.num : '', separated ? r.sep : '', isDragging ? r.dragging : '']
        .filter(Boolean)
        .join(' ')}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        position: 'relative',
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <button type="button" className={r.sortButton} onClick={onSort} aria-label={group ? `${column.label} ${group.toLowerCase()}` : undefined}>
        {column.label}
        <span className={r.sortArrow} aria-hidden="true">
          {sort === 'asc' ? '▲' : sort === 'desc' ? '▼' : ''}
        </span>
      </button>
    </th>
  )
}
