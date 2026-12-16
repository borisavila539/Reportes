import type { ExportColumn, ExportOptions, ExportSection, ExportTable, ExportValue } from '../../export/types'
import {
  buildComisiones,
  DEFAULT_SORT,
  defaultFilters,
  describeFilters,
  MOTIVO_TEXTO,
  periodoTexto,
  rawValue,
  REPORT_TITLE,
  totalValues,
  VISTAS,
  type ComisionColumn,
  type ComisionesFilters,
  type ComisionesSort,
  type ComisionRow,
  type FacturaCalc,
  type Vista,
} from './comisiones'

/** Qué se exporta: la vista de la pantalla o el reporte completo (vendedor, factura, producto y las que no comisionan). */
export type ComisionesContent = 'vista' | 'completo'

export interface ComisionesExportSource {
  facturas: readonly FacturaCalc[]
  tasas: readonly number[]
  filters: ComisionesFilters
  vista: Vista
  query: string
  sort: ComisionesSort
  source: string
}

type Opciones = Pick<ExportOptions, 'applyFilters' | 'includeTotals'> & { content: ComisionesContent }

const exportColumn = (c: ComisionColumn): ExportColumn => ({ label: c.label, type: c.type, group: c.group, zero: c.zero })

const tableOf = (columns: ComisionColumn[], rows: ComisionRow[], includeTotals: boolean) => ({
  columns: columns.map(exportColumn),
  rows: rows.map((r) => columns.map((c): ExportValue => rawValue(r, c))),
  totals: includeTotals && rows.length ? totalValues(rows, columns) : null,
})

const vistaLabel = (v: Vista) => VISTAS.find((x) => x.id === v)!.label

export function comisionesExportTable(src: ComisionesExportSource, opts: Opciones): ExportTable {
  const filters = opts.applyFilters ? src.filters : defaultFilters()
  const query = opts.applyFilters ? src.query.trim() : ''
  const filtros = describeFilters(filters)
  const run = (vista: Vista, sort: ComisionesSort, q: string) =>
    buildComisiones({ facturas: src.facturas, filters, vista, tasas: src.tasas, query: q, sort })
  const base = {
    title: REPORT_TITLE,
    subtitle: periodoTexto(filters),
    summary: filtros
      .filter(([k]) => k !== 'Pagadas desde' && k !== 'Pagadas hasta')
      .map(([k, v]) => `${k}: ${v}`)
      .join('  ·  '),
    filtros,
    query,
    source: src.source,
    fileName: `comisiones-de-vendedor_${filters.desde}_${filters.hasta}`,
  }

  if (opts.content === 'vista') {
    const { columns, rows } = run(src.vista, src.sort, query)
    return {
      ...base,
      subtitle: `${base.subtitle} · ${vistaLabel(src.vista)}`,
      sheet: vistaLabel(src.vista),
      ...tableOf(columns, rows, opts.includeTotals),
    }
  }

  // Completo: por vendedor y, en hojas o páginas aparte, por factura, por producto y las que no comisionan
  const vendedor = run('vendedor', DEFAULT_SORT, query)
  const factura = run('factura', { key: 'factura', direction: 'asc' }, query)
  const producto = run('producto', DEFAULT_SORT, query)
  const fuera = vendedor.facturas.filter((f) => f.motivo !== 'comisiona')
  const sections: ExportSection[] = [
    { title: 'Por factura', sheet: 'Por factura', newPage: true, ...tableOf(factura.columns, factura.rows, opts.includeTotals) },
    { title: 'Por producto', sheet: 'Por producto', newPage: true, ...tableOf(producto.columns, producto.rows, opts.includeTotals) },
  ]
  if (fuera.length) {
    sections.push({
      title: 'Facturas que no comisionan',
      subtitle: 'Regla 2: solo facturas pagadas (crédito y contado) dentro del período.',
      sheet: 'No comisionan',
      newPage: true,
      columns: [
        { label: 'Factura', type: 'text' },
        { label: 'Cliente', type: 'text' },
        { label: 'Vendedor', type: 'text' },
        { label: 'Condición', type: 'text' },
        { label: 'Elaborada', type: 'date' },
        { label: 'Motivo', type: 'text' },
        { label: 'Venta sin ISV', type: 'currency' },
      ],
      rows: fuera.map((f) => [`#${f.numero}`, f.cliente, f.vendedor, f.condicion, f.elaboracion, MOTIVO_TEXTO[f.motivo], f.baseCts / 100]),
      totals: opts.includeTotals ? ['Total', '', '', '', '', '', fuera.reduce((a, f) => a + f.baseCts, 0) / 100] : null,
    })
  }
  return {
    ...base,
    sheet: 'Por vendedor',
    ...tableOf(vendedor.columns, vendedor.rows, opts.includeTotals),
    sections,
  }
}
