import type { FacturaSaldo } from '../../data/types'
import { daysBetween } from '../../lib/dates'
import { formatDate, formatInteger, formatNumber } from '../../lib/format'
import { compareText, normalize, searchTerms } from '../../lib/text'
import { isZero } from '../../export/table'
import {
  columnsFor,
  TRAMOS,
  type ColumnDef,
  type ColumnKey,
  type DimensionColumn,
  type DimensionKey,
  type FacturaCorte,
  type TramoKey,
  type Totales,
} from './columns'

/** Fecha de corte que pide el ejercicio. */
export const CORTE_INICIAL = '2026-12-31'

/* ---------- Saldo a la fecha de corte ---------- */

/**
 * Tramo según los días de la fecha de corte en adelante hasta el vencimiento.
 * Lo que venció antes de la fecha de corte ya es saldo vencido.
 */
export function tramoDe(dias: number): TramoKey {
  if (dias < 0) return 'vencido'
  if (dias <= 30) return 'd30'
  if (dias <= 60) return 'd60'
  if (dias <= 90) return 'd90'
  return 'd91'
}

export const clienteIdDe = (f: Pick<FacturaSaldo, 'empresa' | 'codCliente'>) => `${f.empresa}|${f.codCliente}`

/** Facturas que existen a la fecha de corte (elaboradas hasta ese día), con su tramo. */
export function facturasAlCorte(facturas: readonly FacturaSaldo[], corte: string): FacturaCorte[] {
  return facturas
    .filter((f) => f.elaboracion <= corte)
    .map((f) => {
      const dias = daysBetween(corte, f.vencimiento)
      return { ...f, clienteId: clienteIdDe(f), saldoCts: Math.round(f.monto * 100), dias, tramo: tramoDe(dias) }
    })
}

/* ---------- Filtros ---------- */

export type EstadoFiltro = '' | 'vencido' | 'porVencer'

export interface SaldosFilters {
  /** "YYYY-MM-DD" */
  corte: string
  empresas: string[]
  rutas: string[]
  vendedores: string[]
  clientes: string[]
  estado: EstadoFiltro
}

export interface Catalogos {
  empresas: string[]
  rutas: string[]
  vendedores: string[]
  clientes: string[]
  primeraElaboracion: string
}

const uniqueSorted = (values: Iterable<string>) => [...new Set(values)].sort(compareText)

export function buildCatalogos(facturas: readonly FacturaSaldo[]): Catalogos {
  return {
    empresas: uniqueSorted(facturas.map((f) => f.empresa)),
    rutas: uniqueSorted(facturas.map((f) => f.ruta)),
    vendedores: uniqueSorted(facturas.map((f) => f.vendedor)),
    clientes: uniqueSorted(facturas.map((f) => f.cliente)),
    primeraElaboracion: facturas.reduce((min, f) => (f.elaboracion < min ? f.elaboracion : min), facturas[0]?.elaboracion ?? ''),
  }
}

export const defaultFilters = (): SaldosFilters => ({
  corte: CORTE_INICIAL,
  empresas: [],
  rutas: [],
  vendedores: [],
  clientes: [],
  estado: '',
})

export function filterFacturas(facturas: readonly FacturaCorte[], f: Omit<SaldosFilters, 'corte'>): FacturaCorte[] {
  const emp = new Set(f.empresas)
  const rut = new Set(f.rutas)
  const ven = new Set(f.vendedores)
  const cli = new Set(f.clientes)
  return facturas.filter(
    (x) =>
      (!emp.size || emp.has(x.empresa)) &&
      (!rut.size || rut.has(x.ruta)) &&
      (!ven.size || ven.has(x.vendedor)) &&
      (!cli.size || cli.has(x.cliente)) &&
      (!f.estado || (f.estado === 'vencido') === (x.tramo === 'vencido')),
  )
}

const ESTADO_TEXTO: Record<EstadoFiltro, string> = { '': 'Todos', vencido: 'Solo vencido', porVencer: 'Solo por vencer' }

/** Filtros en texto, para el subtítulo y los archivos exportados. */
export function describeFilters(f: SaldosFilters): [string, string][] {
  const list = (values: string[], all: string) => (values.length ? values.join(', ') : all)
  return [
    ['Fecha de corte', formatDate(f.corte)],
    ['Empresa', list(f.empresas, 'Todas')],
    ['Ruta', list(f.rutas, 'Todas')],
    ['Vendedor', list(f.vendedores, 'Todos')],
    ['Cliente', list(f.clientes, 'Todos')],
    ['Saldo', ESTADO_TEXTO[f.estado]],
  ]
}

/* ---------- Agrupación ---------- */

export interface ReportRow {
  /** Valores de las columnas de texto unidos: identifica el grupo. */
  id: string
  dims: Partial<Record<DimensionKey, string>>
  totales: Totales
  facturaIds: ReadonlySet<string>
  clienteIds: ReadonlySet<string>
}

interface Acumulado {
  id: string
  dims: Partial<Record<DimensionKey, string>>
  /** Montos en centavos por tramo */
  cts: Record<TramoKey, number>
  diasAtraso: number
  facturaIds: Set<string>
  clienteIds: Set<string>
}

const nuevoAcumulado = (id: string, dims: Acumulado['dims']): Acumulado => ({
  id,
  dims,
  cts: { vencido: 0, d30: 0, d60: 0, d90: 0, d91: 0 },
  diasAtraso: 0,
  facturaIds: new Set(),
  clienteIds: new Set(),
})

function toRow(a: Acumulado): ReportRow {
  const { vencido, d30, d60, d90, d91 } = a.cts
  return {
    id: a.id,
    dims: a.dims,
    facturaIds: a.facturaIds,
    clienteIds: a.clienteIds,
    totales: {
      saldo: (vencido + d30 + d60 + d90 + d91) / 100,
      vencido: vencido / 100,
      d30: d30 / 100,
      d60: d60 / 100,
      d90: d90 / 100,
      d91: d91 / 100,
      facturas: a.facturaIds.size,
      clientes: a.clienteIds.size,
      diasAtraso: a.diasAtraso,
    },
  }
}

/** Agrupa las facturas por las columnas de texto indicadas; sin ellas, una sola fila con el total. */
export function aggregate(facturas: readonly FacturaCorte[], dimensions: readonly DimensionColumn[]): ReportRow[] {
  const groups = new Map<string, Acumulado>()
  for (const f of facturas) {
    const values = dimensions.map((d) => d.value(f))
    const id = values.join('\u0001')
    let g = groups.get(id)
    if (!g) {
      g = nuevoAcumulado(id, Object.fromEntries(dimensions.map((d, i) => [d.key, values[i]])))
      groups.set(id, g)
    }
    g.cts[f.tramo] += f.saldoCts
    g.diasAtraso = Math.max(g.diasAtraso, -f.dias)
    g.facturaIds.add(`${f.empresa}|${f.factura}`)
    g.clienteIds.add(f.clienteId)
  }
  return [...groups.values()].map(toRow)
}

/** Totales de varias filas (facturas y clientes se cuentan una vez aunque estén en varias filas). */
export function sumRows(rows: readonly ReportRow[]): Totales {
  const t = nuevoAcumulado('', {})
  for (const r of rows) {
    for (const k of TRAMOS) t.cts[k.key] += Math.round(r.totales[k.key] * 100)
    t.diasAtraso = Math.max(t.diasAtraso, r.totales.diasAtraso)
    for (const f of r.facturaIds) t.facturaIds.add(f)
    for (const c of r.clienteIds) t.clienteIds.add(c)
  }
  return toRow(t).totales
}

/* ---------- Valores de celda ---------- */

export const cellValue = (row: ReportRow, col: ColumnDef): string | number =>
  col.kind === 'dimension' ? (row.dims[col.key] ?? '') : col.value(row.totales)

export function numberText(col: ColumnDef & { kind: 'measure' }, n: number) {
  return col.zero !== undefined && isZero(n) ? col.zero : formatNumber(col.format, n)
}

export function cellText(row: ReportRow, col: ColumnDef): string {
  if (col.kind === 'measure') return numberText(col, col.value(row.totales))
  const v = row.dims[col.key] ?? ''
  return col.format ? col.format(v) : v
}

/** Textos de la fila de totales: sumas en las numéricas y "Total" en la primera de texto. */
export function totalRowTexts(totales: Totales, columns: readonly ColumnDef[]): string[] {
  const labelAt = columns.findIndex((c) => c.kind === 'dimension')
  return columns.map((c, i) => (c.kind === 'measure' ? numberText(c, c.value(totales)) : i === labelAt ? 'Total' : ''))
}

/* ---------- Búsqueda y orden ---------- */

/** Filas que contienen todas las palabras buscadas en alguna de las columnas visibles. */
export function searchRows(rows: readonly ReportRow[], columns: readonly ColumnDef[], query: string): ReportRow[] {
  const terms = searchTerms(query)
  if (!terms.length) return [...rows]
  return rows.filter((row) => {
    const parts: string[] = []
    for (const c of columns) {
      parts.push(cellText(row, c))
      if (c.kind === 'measure') parts.push(String(Math.round(c.value(row.totales) * 100) / 100))
    }
    const haystack = normalize(parts.join(' '))
    return terms.every((t) => haystack.includes(t))
  })
}

export type SortDirection = 'asc' | 'desc'
export interface SortState {
  key: ColumnKey
  direction: SortDirection
}

/** Ordena por la columna indicada; los empates van por saldo, de mayor a menor. */
export function sortRows(rows: readonly ReportRow[], columns: readonly ColumnDef[], sort: SortState): ReportRow[] {
  const col = columns.find((c) => c.key === sort.key) ?? columns[0]
  if (!col) return [...rows]
  const dir = sort.direction === 'asc' ? 1 : -1
  return rows.toSorted((a, b) => {
    const va = cellValue(a, col)
    const vb = cellValue(b, col)
    const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : compareText(String(va), String(vb))
    return cmp * dir || b.totales.saldo - a.totales.saldo
  })
}

/** Columna por la que se ordena de verdad (la elegida si está visible, si no la primera). */
export const effectiveSortKey = (sort: SortState, keys: readonly ColumnKey[]) =>
  keys.includes(sort.key) ? sort.key : keys[0]

/* ---------- Reporte completo ---------- */

export interface ReportInput {
  /** Facturas a la fecha de corte */
  alCorte: readonly FacturaCorte[]
  filters: SaldosFilters
  columns: readonly ColumnKey[]
  query: string
  sort: SortState
}

export interface ReportResult {
  columns: ColumnDef[]
  /** Facturas que pasan los filtros (antes de la búsqueda) */
  facturas: FacturaCorte[]
  rows: ReportRow[]
  totales: Totales
}

/** Filtra, agrupa, busca y ordena. Lo usan la tabla y las exportaciones. */
export function buildReport({ alCorte, filters, columns: keys, query, sort }: ReportInput): ReportResult {
  const columns = columnsFor(keys)
  const facturas = filterFacturas(alCorte, filters)
  const dimensions = columns.filter((c): c is DimensionColumn => c.kind === 'dimension')
  const rows = sortRows(searchRows(aggregate(facturas, dimensions), columns, query), columns, sort)
  return { columns, facturas, rows, totales: sumRows(rows) }
}

export const rowCountText = (n: number) => `${formatInteger(n)} ${n === 1 ? 'fila' : 'filas'}`

/* ---------- Estado de cuenta ---------- */

export interface LineaEstado {
  id: string
  factura: string
  elaboracion: string
  vencimiento: string
  estado: string
  diasAtraso: number
  diasPorVencer: number
  saldo: number
  /** Saldo acumulado hasta esta factura */
  acumulado: number
}

export interface EstadoCuenta {
  clienteId: string
  codCliente: string
  cliente: string
  empresa: string
  vendedor: string
  ruta: string
  corte: string
  lineas: LineaEstado[]
  totales: Totales
}

/** Estado de cuenta de un cliente a la fecha de corte: todas sus facturas, de la más antigua a la más reciente. */
export function estadoDeCuenta(alCorte: readonly FacturaCorte[], clienteId: string, corte: string): EstadoCuenta | null {
  const facturas = alCorte
    .filter((f) => f.clienteId === clienteId)
    .toSorted((a, b) => compareText(a.elaboracion, b.elaboracion) || compareText(a.factura, b.factura))
  const first = facturas[0]
  if (!first) return null
  let acumulado = 0
  const lineas = facturas.map((f) => {
    acumulado += f.saldoCts
    return {
      id: f.factura,
      factura: f.factura,
      elaboracion: f.elaboracion,
      vencimiento: f.vencimiento,
      estado: f.dias < 0 ? 'Vencida' : f.dias === 0 ? 'Vence hoy' : 'Por vencer',
      diasAtraso: Math.max(0, -f.dias),
      diasPorVencer: Math.max(0, f.dias),
      saldo: f.saldoCts / 100,
      acumulado: acumulado / 100,
    }
  })
  const join = (values: string[]) => uniqueSorted(values).join(', ')
  return {
    clienteId,
    codCliente: first.codCliente,
    cliente: first.cliente,
    empresa: first.empresa,
    vendedor: join(facturas.map((f) => f.vendedor)),
    ruta: join(facturas.map((f) => f.ruta)),
    corte,
    lineas,
    totales: sumRows(aggregate(facturas, [])),
  }
}

/** Clientes de las filas, en el orden de la tabla. */
export function clientesDeFilas(rows: readonly ReportRow[]): string[] {
  const ids = new Set<string>()
  for (const r of rows) for (const c of r.clienteIds) ids.add(c)
  return [...ids]
}
