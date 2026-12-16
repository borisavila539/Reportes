import type { ExportColumn, ExportFigure, ExportOptions, ExportSection, ExportTable, ExportValue } from '../../export/types'
import { formatDate } from '../../lib/format'
import { compareText } from '../../lib/text'
import { columnsFor, POR_VENCER, type ColumnDef, type ColumnKey, type FacturaCorte, type Totales } from './columns'
import {
  buildReport,
  clientesDeFilas,
  defaultFilters,
  describeFilters,
  estadoDeCuenta,
  type EstadoCuenta,
  type ReportRow,
  type SaldosFilters,
} from './saldos'
import type { Vista } from './useVistaGuardada'

export const REPORT_TITLE = 'Saldo de clientes'
export const ESTADOS_TITLE = 'Estados de cuenta consolidados'

/** Qué se exporta: la tabla de la vista actual o los estados de cuenta de sus clientes. */
export type SaldosContent = 'tabla' | 'estados'

export interface SaldosExportSource {
  /** Facturas a la fecha de corte de la pantalla */
  alCorte: readonly FacturaCorte[]
  /** Facturas a la fecha de corte inicial, para exportar sin filtros */
  alCorteInicial: readonly FacturaCorte[]
  filters: SaldosFilters
  vista: Vista
  query: string
  source: string
}

type Opciones = Pick<ExportOptions, 'applyFilters' | 'includeTotals'> & { content: SaldosContent }

const exportColumn = (c: ColumnDef): ExportColumn =>
  c.kind === 'measure'
    ? { label: c.label, type: c.format, group: c.group, zero: c.zero }
    : { label: c.label, type: c.date ? 'date' : 'text' }

function exportValue(row: ReportRow, c: ColumnDef): ExportValue {
  if (c.kind === 'measure') return c.value(row.totales)
  const v = row.dims[c.key] ?? ''
  // Las fechas van crudas ("YYYY-MM-DD") para que Excel las guarde como fecha
  return c.date || !c.format ? v : c.format(v)
}

/** Cifras de antigüedad de un cliente o grupo. */
export const agingFigures = (t: Totales): ExportFigure[] => [
  { label: 'Saldo vencido', value: t.vencido, type: 'currency' },
  { label: `${POR_VENCER} 0–30`, value: t.d30, type: 'currency' },
  { label: '31–60', value: t.d60, type: 'currency' },
  { label: '61–90', value: t.d90, type: 'currency' },
  { label: 'Más de 90', value: t.d91, type: 'currency' },
  { label: 'Saldo total', value: t.saldo, type: 'currency' },
]

/** Columnas del detalle de un estado de cuenta. */
export const ESTADO_COLUMNS: ExportColumn[] = [
  { label: 'Factura', type: 'text' },
  { label: 'Elaboración', type: 'date' },
  { label: 'Vencimiento', type: 'date' },
  { label: 'Estado', type: 'text' },
  { label: 'Días de atraso', type: 'integer', zero: '–' },
  { label: 'Días para vencer', type: 'integer', zero: '–' },
  { label: 'Saldo', type: 'currency' },
  { label: 'Saldo acumulado', type: 'currency' },
]

const estadoRows = (e: EstadoCuenta): ExportValue[][] =>
  e.lineas.map((l) => [l.factura, l.elaboracion, l.vencimiento, l.estado, l.diasAtraso, l.diasPorVencer, l.saldo, l.acumulado])

const estadoTotals = (e: EstadoCuenta): ExportValue[] => ['Total', '', '', '', '', '', e.totales.saldo, '']

export const estadoSubtitle = (e: EstadoCuenta) =>
  `Código ${e.codCliente} · ${e.empresa} · Vendedor: ${e.vendedor} · Ruta: ${e.ruta}`

/** Estado de cuenta de un solo cliente, para descargarlo desde su ventana. */
export function estadoExportTable(e: EstadoCuenta, source: string, includeTotals: boolean): ExportTable {
  return {
    title: `Estado de cuenta · ${e.cliente}`,
    subtitle: `Saldo al ${formatDate(e.corte)}`,
    summary: estadoSubtitle(e),
    filtros: [
      ['Cliente', `${e.cliente} (código ${e.codCliente})`],
      ['Empresa', e.empresa],
      ['Fecha de corte', formatDate(e.corte)],
    ],
    query: '',
    fileName: `estado-de-cuenta_${e.cliente.replace(/\W+/g, '-').toLowerCase()}_al_${e.corte}`,
    sheet: 'Estado de cuenta',
    source,
    columns: ESTADO_COLUMNS,
    rows: estadoRows(e),
    totals: includeTotals ? estadoTotals(e) : null,
    figures: agingFigures(e.totales),
    unit: ['factura', 'facturas'],
  }
}

/** Arma la tabla de saldos (o los estados de cuenta) para Excel o PDF. */
export function saldosExportTable(src: SaldosExportSource, opts: Opciones): ExportTable {
  const filters = opts.applyFilters ? src.filters : defaultFilters()
  const alCorte = opts.applyFilters ? src.alCorte : src.alCorteInicial
  const query = opts.applyFilters ? src.query.trim() : ''
  const filtros = describeFilters(filters)
  const base = {
    subtitle: `Saldo al ${formatDate(filters.corte)}`,
    summary: filtros
      .filter(([k]) => k !== 'Fecha de corte')
      .map(([k, v]) => `${k}: ${v}`)
      .join('  ·  '),
    filtros,
    query,
    source: src.source,
  }

  if (opts.content === 'estados') return estadosExportTable(src, alCorte, filters, query, opts.includeTotals, base)

  const { columns, rows, totales } = buildReport({
    alCorte,
    filters,
    columns: src.vista.columns,
    sort: src.vista.sort,
    query,
  })
  const labelAt = columns.findIndex((c) => c.kind === 'dimension')
  return {
    ...base,
    title: REPORT_TITLE,
    fileName: `saldo-de-clientes_al_${filters.corte}`,
    columns: columns.map(exportColumn),
    rows: rows.map((r) => columns.map((c) => exportValue(r, c))),
    totals:
      opts.includeTotals && rows.length
        ? columns.map((c, i) => (c.kind === 'measure' ? c.value(totales) : i === labelAt ? 'Total' : ''))
        : null,
  }
}

/** Resumen por cliente y, detrás, el estado de cuenta de cada uno en su propia página. */
function estadosExportTable(
  src: SaldosExportSource,
  alCorte: readonly FacturaCorte[],
  filters: SaldosFilters,
  query: string,
  includeTotals: boolean,
  base: Pick<ExportTable, 'subtitle' | 'summary' | 'filtros' | 'query' | 'source'>,
): ExportTable {
  // Los clientes son los de la tabla en pantalla (con sus filtros y búsqueda)
  const { rows } = buildReport({ alCorte, filters, columns: src.vista.columns, sort: src.vista.sort, query })
  const estados = clientesDeFilas(rows)
    .map((id) => estadoDeCuenta(alCorte, id, filters.corte))
    .filter((e): e is EstadoCuenta => e !== null)
    .sort((a, b) => compareText(a.cliente, b.cliente))

  const resumenKeys: ColumnKey[] = ['cliente', 'codCliente', 'empresa', 'vendedor', 'facturas', 'saldo', 'vencido', 'd30', 'd60', 'd90', 'd91']
  const resumen = buildReport({
    alCorte: alCorte.filter((f) => estados.some((e) => e.clienteId === f.clienteId)),
    filters: { ...defaultFilters(), corte: filters.corte },
    columns: resumenKeys,
    sort: { key: 'cliente', direction: 'asc' },
    query: '',
  })
  const columns = columnsFor(resumenKeys)

  const sections: ExportSection[] = estados.map((e) => ({
    title: `${e.cliente}`,
    subtitle: estadoSubtitle(e),
    columns: ESTADO_COLUMNS,
    rows: estadoRows(e),
    totals: includeTotals ? estadoTotals(e) : null,
    figures: agingFigures(e.totales),
    newPage: true,
  }))

  return {
    ...base,
    title: ESTADOS_TITLE,
    fileName: `estados-de-cuenta_al_${filters.corte}`,
    sheet: 'Estados de cuenta',
    columns: columns.map(exportColumn),
    rows: resumen.rows.map((r) => columns.map((c) => exportValue(r, c))),
    totals: includeTotals && resumen.rows.length ? columns.map((c, i) => (c.kind === 'measure' ? c.value(resumen.totales) : i === 0 ? 'Total' : '')) : null,
    sections,
    unit: ['cliente', 'clientes'],
  }
}
