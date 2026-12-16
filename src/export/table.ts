import { formatDate, formatNumber } from '../lib/format'
import type { ExportColumn, ExportTable, ExportValue } from './types'

/** Lo que tiene toda tabla exportable: la principal o una sección. */
export type TableData = Pick<ExportTable, 'columns' | 'rows' | 'totals'>

/** Cero a efectos de mostrarlo: menos de medio centavo, por el ruido de las sumas. */
export const isZero = (n: number) => Math.abs(n) < 0.005

/** Texto de una celda tal como se ve en pantalla. */
export function cellAsText(col: ExportColumn, value: ExportValue): string {
  if (value === '' || value == null) return ''
  if (col.type === 'text') return String(value)
  if (col.type === 'date') return formatDate(String(value))
  if (typeof value !== 'number') return String(value)
  return col.zero !== undefined && isZero(value) ? col.zero : formatNumber(col.type, value)
}

/** La tabla completa en texto: encabezado, filas y (si hay) totales. */
export function tableAsText(t: TableData): string[][] {
  const text = (row: ExportValue[]) => row.map((v, i) => cellAsText(t.columns[i], v))
  return [t.columns.map((c) => c.label), ...t.rows.map(text), ...(t.totals ? [text(t.totals)] : [])]
}

/** Tramos de columnas seguidas que comparten grupo (o no tienen), para el encabezado agrupado. */
export function columnGroups(columns: readonly ExportColumn[]): { label: string; start: number; span: number }[] {
  const runs: { label: string; start: number; span: number }[] = []
  columns.forEach((c, i) => {
    const label = c.group ?? ''
    const last = runs.at(-1)
    if (last && last.label === label) last.span++
    else runs.push({ label, start: i, span: 1 })
  })
  return runs
}

export const hasGroups = (columns: readonly ExportColumn[]) => columns.some((c) => c.group)

export const isNumeric = (c: ExportColumn) => c.type !== 'text' && c.type !== 'date'
