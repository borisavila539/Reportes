import type { FacturaComision, LineaFactura } from '../../data/types'
import { formatDate, formatInteger, formatMonthLong, formatNumber, type NumberFormat } from '../../lib/format'
import { lastDayOfMonth } from '../../lib/dates'
import { compareText, normalize, searchTerms } from '../../lib/text'
import { isZero } from '../../export/table'

export const REPORT_TITLE = 'Comisiones de vendedor'

/** Período que pide el ejercicio: pagos del 01 al 30 de noviembre de 2026. */
export const PERIODO_INICIAL = { desde: '2026-11-01', hasta: '2026-11-30' }

/* ---------- Pago y comisión de cada factura ---------- */

export interface LineaCalc extends LineaFactura {
  /** Cantidad × precio unitario (sin ISV), en centavos ya repartidos para que sumen el subtotal redondeado */
  baseCts: number
  /** Comisión de la línea en centavos, repartida para que sume la comisión redondeada de la factura */
  comisionCts: number
}

export interface FacturaCalc {
  numero: string
  cliente: string
  vendedor: string
  condicion: string
  elaboracion: string
  vencimiento: string
  /** Contado: se paga el día de la factura. Crédito: la fecha de la nota "PAGADA EL". null = sin pago registrado */
  fechaPago: string | null
  lineas: LineaCalc[]
  /** Subtotal sin ISV redondeado a centavos */
  baseCts: number
  /** Comisión de la factura redondeada a centavos */
  comisionCts: number
}

/**
 * Reparte `total` centavos entre partes exactas (expresadas en `scale` unidades por centavo)
 * por el método del residuo mayor: cada parte recibe su valor truncado y los centavos que faltan
 * van a las de mayor fracción. Así el detalle suma exactamente el total redondeado.
 */
export function repartir(exact: readonly number[], scale: number, total: number): number[] {
  const cents = exact.map((x) => Math.floor(x / scale))
  let rest = total - cents.reduce((a, b) => a + b, 0)
  const order = exact
    .map((x, i) => ({ i, frac: x / scale - cents[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) cents[order[k].i]++
  return cents
}

/**
 * Reparte los centavos de la factura primero entre los porcentajes de comisión y luego entre las líneas
 * de cada porcentaje: así el monto al 1 % y al 2 % es el más cercano al exacto y todo suma el total.
 */
function repartirPorTasa(lineas: readonly LineaFactura[], exact: readonly number[], scale: number, total: number) {
  const out = new Array<number>(lineas.length).fill(0)
  const tasas = [...new Set(lineas.map((l) => l.pctComision))]
  const indices = tasas.map((t) => lineas.flatMap((l, i) => (l.pctComision === t ? [i] : [])))
  const porTasa = repartir(
    indices.map((idx) => idx.reduce((a, i) => a + exact[i], 0)),
    scale,
    total,
  )
  indices.forEach((idx, k) => {
    const cents = repartir(
      idx.map((i) => exact[i]),
      scale,
      porTasa[k],
    )
    idx.forEach((i, j) => (out[i] = cents[j]))
  })
  return out
}

/** Calcula la comisión de cada línea sobre el precio sin impuestos, con su porcentaje. */
export function calcularFactura(f: FacturaComision): FacturaCalc {
  // Base en diezmilésimos (los precios traen hasta 4 decimales) y comisión en millonésimos: enteros exactos
  const base4 = f.lineas.map((l) => Math.round(l.cantidad * l.precioUnitario * 10_000))
  const comision6 = f.lineas.map((l, i) => Math.round(base4[i] * l.pctComision))
  const baseCts = Math.round(base4.reduce((a, b) => a + b, 0) / 100)
  const comisionCts = Math.round(comision6.reduce((a, b) => a + b, 0) / 10_000)
  const lineBase = repartirPorTasa(f.lineas, base4, 100, baseCts)
  const lineComision = repartirPorTasa(f.lineas, comision6, 10_000, comisionCts)
  return {
    numero: f.numero,
    cliente: f.cliente,
    vendedor: f.vendedor,
    condicion: f.condicion,
    elaboracion: f.elaboracion,
    vencimiento: f.vencimiento,
    fechaPago: f.condicion === 'Contado' ? f.elaboracion : f.pagadaEl,
    lineas: f.lineas.map((l, i) => ({ ...l, baseCts: lineBase[i], comisionCts: lineComision[i] })),
    baseCts,
    comisionCts,
  }
}

export type Motivo = 'comisiona' | 'sinPago' | 'fueraDePeriodo'

/** Regla 2: solo facturas pagadas (crédito y contado) dentro del período. */
export function motivoDe(f: Pick<FacturaCalc, 'fechaPago'>, desde: string, hasta: string): Motivo {
  if (!f.fechaPago) return 'sinPago'
  return f.fechaPago >= desde && f.fechaPago <= hasta ? 'comisiona' : 'fueraDePeriodo'
}

export const MOTIVO_TEXTO: Record<Motivo, string> = {
  comisiona: 'Comisiona',
  sinPago: 'Crédito sin pago registrado',
  fueraDePeriodo: 'Pagada fuera del período',
}

/* ---------- Filtros ---------- */

export interface ComisionesFilters {
  desde: string
  hasta: string
  vendedores: string[]
  /** '' = todas */
  condicion: string
}

export interface ComisionesCatalogos {
  vendedores: string[]
  condiciones: string[]
  /** Porcentajes de comisión que aparecen en las facturas, de menor a mayor */
  tasas: number[]
  /** Meses con facturas o pagos, "YYYY-MM" */
  meses: string[]
}

const uniqueSorted = (values: Iterable<string>) => [...new Set(values)].sort(compareText)

export function buildCatalogos(facturas: readonly FacturaCalc[]): ComisionesCatalogos {
  return {
    vendedores: uniqueSorted(facturas.map((f) => f.vendedor)),
    condiciones: uniqueSorted(facturas.map((f) => f.condicion)),
    tasas: [...new Set(facturas.flatMap((f) => f.lineas.map((l) => l.pctComision)))].sort((a, b) => a - b),
    meses: uniqueSorted(facturas.flatMap((f) => [f.elaboracion, f.fechaPago ?? f.elaboracion]).map((d) => d.slice(0, 7))),
  }
}

export const defaultFilters = (): ComisionesFilters => ({ ...PERIODO_INICIAL, vendedores: [], condicion: '' })

/** Facturas de los vendedores y la condición elegidos (sin mirar todavía el pago). */
export function filterFacturas(facturas: readonly FacturaCalc[], f: ComisionesFilters): FacturaCalc[] {
  const ven = new Set(f.vendedores)
  return facturas.filter((x) => (!ven.size || ven.has(x.vendedor)) && (!f.condicion || x.condicion === f.condicion))
}

/** Período elegido en el selector: un mes de los datos o un rango personalizado. */
export function periodoDe(f: Pick<ComisionesFilters, 'desde' | 'hasta'>): string {
  const mes = f.desde.slice(0, 7)
  return f.desde === `${mes}-01` && f.hasta === lastDayOfMonth(mes) ? mes : 'personalizado'
}

export const rangoDeMes = (mes: string) => ({ desde: `${mes}-01`, hasta: lastDayOfMonth(mes) })

export function periodoTexto(f: Pick<ComisionesFilters, 'desde' | 'hasta'>) {
  return `Pagos del ${formatDate(f.desde)} al ${formatDate(f.hasta)}`
}

export function describeFilters(f: ComisionesFilters): [string, string][] {
  const periodo = periodoDe(f)
  return [
    ['Período', periodo === 'personalizado' ? 'Personalizado' : formatMonthLong(periodo)],
    ['Pagadas desde', formatDate(f.desde)],
    ['Pagadas hasta', formatDate(f.hasta)],
    ['Vendedor', f.vendedores.length ? f.vendedores.join(', ') : 'Todos'],
    ['Condición', f.condicion || 'Todas'],
  ]
}

/* ---------- Vistas: por vendedor, por factura, por producto ---------- */

export type Vista = 'vendedor' | 'factura' | 'producto'

export const VISTAS: { id: Vista; label: string }[] = [
  { id: 'vendedor', label: 'Por vendedor' },
  { id: 'factura', label: 'Por factura' },
  { id: 'producto', label: 'Por producto' },
]

/** Fila de cualquiera de las vistas; los montos en lempiras ya vienen de centavos. */
export interface ComisionRow {
  id: string
  vendedor: string
  factura: string
  cliente: string
  condicion: string
  elaboracion: string
  pago: string
  codigo: string
  descripcion: string
  /** % de comisión del producto (1 = 1 %) */
  pct: number
  cantidad: number
  facturas: number
  /** Números de las facturas del grupo, para contarlas una vez en los totales */
  numeros: string[]
  base: number
  /** Comisión por porcentaje: { 1: 17.24, 2: 397.62 } */
  porTasa: Record<number, number>
  comision: number
}

interface Acc {
  row: Omit<ComisionRow, 'facturas' | 'numeros' | 'base' | 'porTasa' | 'comision'>
  facturas: Set<string>
  baseCts: number
  tasaCts: Map<number, number>
  comisionCts: number
}

const keyOf = (vista: Vista, f: FacturaCalc, l: LineaCalc) =>
  vista === 'vendedor' ? f.vendedor : vista === 'factura' ? f.numero : `${l.codigo}|${l.pctComision}`

/** Agrupa las líneas de las facturas que comisionan según la vista. */
export function aggregate(facturas: readonly FacturaCalc[], vista: Vista): ComisionRow[] {
  const groups = new Map<string, Acc>()
  for (const f of facturas) {
    for (const l of f.lineas) {
      const id = keyOf(vista, f, l)
      let g = groups.get(id)
      if (!g) {
        const porFactura = vista !== 'producto'
        g = {
          row: {
            id,
            vendedor: f.vendedor,
            factura: vista === 'factura' ? f.numero : '',
            cliente: vista === 'factura' ? f.cliente : '',
            condicion: vista === 'factura' ? f.condicion : '',
            elaboracion: vista === 'factura' ? f.elaboracion : '',
            pago: vista === 'factura' ? (f.fechaPago ?? '') : '',
            codigo: porFactura ? '' : l.codigo,
            descripcion: porFactura ? '' : l.descripcion,
            pct: porFactura ? 0 : l.pctComision,
            cantidad: 0,
          },
          facturas: new Set(),
          baseCts: 0,
          tasaCts: new Map(),
          comisionCts: 0,
        }
        groups.set(id, g)
      }
      g.row.cantidad += l.cantidad
      g.facturas.add(f.numero)
      g.baseCts += l.baseCts
      g.comisionCts += l.comisionCts
      g.tasaCts.set(l.pctComision, (g.tasaCts.get(l.pctComision) ?? 0) + l.comisionCts)
    }
  }
  return [...groups.values()].map((g) => ({
    ...g.row,
    facturas: g.facturas.size,
    numeros: [...g.facturas],
    base: g.baseCts / 100,
    porTasa: Object.fromEntries([...g.tasaCts].map(([t, c]) => [t, c / 100])),
    comision: g.comisionCts / 100,
  }))
}

/** Totales de las filas: se suman centavos, así cuadran con cada fila. */
export function sumRows(rows: readonly ComisionRow[]) {
  const tasas = new Map<number, number>()
  let base = 0
  let comision = 0
  let cantidad = 0
  for (const r of rows) {
    base += Math.round(r.base * 100)
    comision += Math.round(r.comision * 100)
    cantidad += r.cantidad
    for (const [t, v] of Object.entries(r.porTasa)) tasas.set(+t, (tasas.get(+t) ?? 0) + Math.round(v * 100))
  }
  return {
    base: base / 100,
    comision: comision / 100,
    cantidad,
    porTasa: Object.fromEntries([...tasas].map(([t, c]) => [t, c / 100])) as Record<number, number>,
  }
}

/** Venta y comisión de las facturas pagadas, por porcentaje de comisión. */
export function resumenPorTasa(pagadas: readonly FacturaCalc[]) {
  const map = new Map<number, { tasa: number; baseCts: number; comisionCts: number; productos: Set<string> }>()
  for (const f of pagadas) {
    for (const l of f.lineas) {
      const t = map.get(l.pctComision) ?? { tasa: l.pctComision, baseCts: 0, comisionCts: 0, productos: new Set<string>() }
      t.baseCts += l.baseCts
      t.comisionCts += l.comisionCts
      t.productos.add(l.codigo)
      map.set(l.pctComision, t)
    }
  }
  return [...map.values()]
    .sort((a, b) => a.tasa - b.tasa)
    .map((t) => ({ tasa: t.tasa, base: t.baseCts / 100, comision: t.comisionCts / 100, productos: t.productos.size }))
}

/* ---------- Columnas de cada vista ---------- */

export const POR_PORCENTAJE = 'Comisión por porcentaje'

export interface ComisionColumn {
  key: string
  label: string
  type: 'text' | 'date' | NumberFormat
  text?: (r: ComisionRow) => string
  value?: (r: ComisionRow) => number
  group?: string
  zero?: string
  wrap?: boolean
  strong?: boolean
}

const pctText = (t: number) => `${formatNumber('integer', t)}%`

export function columnsFor(vista: Vista, tasas: readonly number[]): ComisionColumn[] {
  const tasaCols: ComisionColumn[] = tasas.map((t) => ({
    key: `t${t}`,
    label: `Al ${pctText(t)}`,
    type: 'currency',
    value: (r) => r.porTasa[t] ?? 0,
    group: POR_PORCENTAJE,
    zero: '–',
  }))
  const base: ComisionColumn = { key: 'base', label: 'Venta sin ISV', type: 'currency', value: (r) => r.base }
  const comision: ComisionColumn = { key: 'comision', label: 'Comisión', type: 'currency', value: (r) => r.comision, strong: true }
  const facturas: ComisionColumn = { key: 'facturas', label: 'Facturas', type: 'integer', value: (r) => r.facturas }

  if (vista === 'vendedor') {
    return [{ key: 'vendedor', label: 'Vendedor', type: 'text', text: (r) => r.vendedor }, facturas, base, ...tasaCols, comision]
  }
  if (vista === 'factura') {
    return [
      { key: 'factura', label: 'Factura', type: 'text', text: (r) => `#${r.factura}` },
      { key: 'cliente', label: 'Cliente', type: 'text', text: (r) => r.cliente, wrap: true },
      { key: 'vendedor', label: 'Vendedor', type: 'text', text: (r) => r.vendedor, wrap: true },
      { key: 'condicion', label: 'Condición', type: 'text', text: (r) => r.condicion },
      { key: 'elaboracion', label: 'Elaborada', type: 'date', text: (r) => formatDate(r.elaboracion) },
      { key: 'pago', label: 'Pagada el', type: 'date', text: (r) => (r.pago ? formatDate(r.pago) : '') },
      base,
      ...tasaCols,
      comision,
    ]
  }
  return [
    { key: 'codigo', label: 'Código', type: 'text', text: (r) => r.codigo },
    { key: 'descripcion', label: 'Producto', type: 'text', text: (r) => r.descripcion, wrap: true },
    { key: 'pct', label: '% comisión', type: 'percent', value: (r) => r.pct / 100 },
    { key: 'cantidad', label: 'Cantidad', type: 'integer', value: (r) => r.cantidad },
    base,
    comision,
  ]
}

/** Valor crudo de una celda, para ordenar y exportar (las fechas en "YYYY-MM-DD"). */
export function rawValue(r: ComisionRow, c: ComisionColumn): string | number {
  if (c.value) return c.value(r)
  if (c.type === 'date') return c.key === 'pago' ? r.pago : r.elaboracion
  return c.text!(r)
}

export function cellText(r: ComisionRow, c: ComisionColumn): string {
  if (c.text) return c.text(r)
  const v = c.value!(r)
  return c.zero !== undefined && isZero(v) ? c.zero : formatNumber(c.type as NumberFormat, v)
}

/** Fila de totales en valores: sumas en los montos, "Total" en la primera columna. */
export function totalValues(rows: readonly ComisionRow[], columns: readonly ComisionColumn[]): (string | number)[] {
  const t = sumRows(rows)
  const facturas = new Set(rows.flatMap((r) => r.numeros)).size
  return columns.map((c, i) => {
    if (i === 0) return 'Total'
    if (c.key === 'base') return t.base
    if (c.key === 'comision') return t.comision
    if (c.key === 'cantidad') return t.cantidad
    if (c.key === 'facturas') return facturas
    if (c.key.startsWith('t') && c.group) return t.porTasa[+c.key.slice(1)] ?? 0
    return ''
  })
}

export function totalTexts(rows: readonly ComisionRow[], columns: readonly ComisionColumn[]): string[] {
  return totalValues(rows, columns).map((v, i) => {
    const c = columns[i]
    if (typeof v === 'string') return v
    return c.zero !== undefined && isZero(v) ? c.zero : formatNumber(c.type as NumberFormat, v)
  })
}

/* ---------- Búsqueda y orden ---------- */

export function searchRows(rows: readonly ComisionRow[], columns: readonly ComisionColumn[], query: string) {
  const terms = searchTerms(query)
  if (!terms.length) return [...rows]
  return rows.filter((r) => {
    const parts = columns.flatMap((c) => (c.value ? [cellText(r, c), String(Math.round(c.value(r) * 100) / 100)] : [cellText(r, c)]))
    const haystack = normalize(parts.join(' '))
    return terms.every((t) => haystack.includes(t))
  })
}

export interface ComisionesSort {
  key: string
  direction: 'asc' | 'desc'
}

export const DEFAULT_SORT: ComisionesSort = { key: 'comision', direction: 'desc' }

export function sortRows(rows: readonly ComisionRow[], columns: readonly ComisionColumn[], sort: ComisionesSort) {
  const col = columns.find((c) => c.key === sort.key) ?? columns.find((c) => c.key === 'comision')!
  const dir = sort.direction === 'asc' ? 1 : -1
  return rows.toSorted((a, b) => {
    const va = rawValue(a, col)
    const vb = rawValue(b, col)
    const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : compareText(String(va), String(vb))
    return cmp * dir || b.comision - a.comision || compareText(a.id, b.id)
  })
}

/* ---------- Reporte completo ---------- */

export interface ComisionesInput {
  facturas: readonly FacturaCalc[]
  filters: ComisionesFilters
  vista: Vista
  tasas: readonly number[]
  query: string
  sort: ComisionesSort
}

export interface FacturaEstado extends FacturaCalc {
  motivo: Motivo
}

export interface ComisionesResult {
  columns: ComisionColumn[]
  /** Facturas de los vendedores y condición elegidos, con su motivo para comisionar o no */
  facturas: FacturaEstado[]
  /** Las que comisionan: pagadas dentro del período */
  pagadas: FacturaCalc[]
  rows: ComisionRow[]
}

export function buildComisiones({ facturas, filters, vista, tasas, query, sort }: ComisionesInput): ComisionesResult {
  const columns = columnsFor(vista, tasas)
  const conMotivo = filterFacturas(facturas, filters).map((f) => ({ ...f, motivo: motivoDe(f, filters.desde, filters.hasta) }))
  const pagadas = conMotivo.filter((f) => f.motivo === 'comisiona')
  const rows = sortRows(searchRows(aggregate(pagadas, vista), columns, query), columns, sort)
  return { columns, facturas: conMotivo, pagadas, rows }
}

export const rowCountText = (n: number) => `${formatInteger(n)} ${n === 1 ? 'fila' : 'filas'}`
