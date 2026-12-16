import type { FacturaSaldo } from '../../data/types'
import { formatDate, type NumberFormat } from '../../lib/format'

/** Tramo de una factura a la fecha de corte: vencida, o cuántos días le faltan para vencer. */
export type TramoKey = 'vencido' | 'd30' | 'd60' | 'd90' | 'd91'

export const POR_VENCER = 'Días por vencer'

export const TRAMOS: readonly { key: TramoKey; label: string }[] = [
  { key: 'vencido', label: 'Saldo vencido' },
  { key: 'd30', label: '0–30 días' },
  { key: 'd60', label: '31–60 días' },
  { key: 'd90', label: '61–90 días' },
  { key: 'd91', label: 'Más de 90 días' },
]
export const TRAMO_LABEL = new Map(TRAMOS.map((t) => [t.key, t.label]))

/** Factura vista a la fecha de corte. */
export interface FacturaCorte extends FacturaSaldo {
  /** Empresa y código: identifica al cliente */
  clienteId: string
  /** Saldo en centavos (el Excel no trae abonos: es el monto de la factura) */
  saldoCts: number
  /** Vencimiento − corte: negativo = vencida hace tantos días, 0 = vence ese día */
  dias: number
  tramo: TramoKey
}

/** Sumas de un grupo de facturas, en lempiras. */
export interface Totales {
  saldo: number
  vencido: number
  d30: number
  d60: number
  d90: number
  d91: number
  facturas: number
  clientes: number
  /** Días del atraso más largo del grupo; 0 si nada está vencido */
  diasAtraso: number
}

export type DimensionKey =
  | 'empresa' | 'ruta' | 'vendedor' | 'codCliente' | 'cliente' | 'factura'
  | 'elaboracion' | 'vencimiento' | 'estado' | 'tramo'

export type MeasureKey =
  | 'saldo' | 'vencido' | 'porVencer' | 'd30' | 'd60' | 'd90' | 'd91'
  | 'pctVencido' | 'facturas' | 'clientes' | 'diasAtraso'

export type ColumnKey = DimensionKey | MeasureKey

/** Columna de texto: agrupa las filas. */
export interface DimensionColumn {
  kind: 'dimension'
  key: DimensionKey
  label: string
  value: (f: FacturaCorte) => string
  format?: (v: string) => string
  /** Se guarda como fecha en Excel */
  date?: boolean
  /** Texto largo: puede partirse en dos líneas en la tabla */
  wrap?: boolean
}

/** Columna numérica: se calcula a partir de las sumas del grupo. */
export interface MeasureColumn {
  kind: 'measure'
  key: MeasureKey
  label: string
  value: (t: Totales) => number
  format: NumberFormat
  /** Cómo se obtiene al agrupar, para explicarlo en el panel de columnas */
  calc: 'suma' | 'calcula' | 'cuenta' | 'máximo'
  /** Encabezado agrupado cuando van seguidas, p. ej. "Días por vencer" */
  group?: string
  /** Cómo se muestran los ceros */
  zero?: string
}

export type ColumnDef = DimensionColumn | MeasureColumn

const dim = (key: DimensionKey, label: string, value: DimensionColumn['value'], extra: Partial<DimensionColumn> = {}): DimensionColumn =>
  ({ kind: 'dimension', key, label, value, ...extra })
const measure = (
  key: MeasureKey,
  label: string,
  value: MeasureColumn['value'],
  format: NumberFormat,
  extra: Partial<MeasureColumn> = {},
): MeasureColumn => ({ kind: 'measure', key, label, value, format, calc: 'suma', ...extra })

const ESTADO = (f: FacturaCorte) => (f.dias < 0 ? 'Vencida' : f.dias === 0 ? 'Vence hoy' : 'Por vencer')

/** Todas las columnas disponibles, en el orden en que se ofrecen al usuario. */
export const COLUMNS: readonly ColumnDef[] = [
  dim('cliente', 'Cliente', (f) => f.cliente, { wrap: true }),
  dim('codCliente', 'Código cliente', (f) => f.codCliente),
  dim('empresa', 'Empresa', (f) => f.empresa, { wrap: true }),
  dim('vendedor', 'Vendedor', (f) => f.vendedor, { wrap: true }),
  dim('ruta', 'Ruta', (f) => f.ruta, { wrap: true }),
  dim('factura', 'Factura', (f) => f.factura),
  dim('elaboracion', 'Fecha elaboración', (f) => f.elaboracion, { format: formatDate, date: true }),
  dim('vencimiento', 'Fecha vencimiento', (f) => f.vencimiento, { format: formatDate, date: true }),
  dim('estado', 'Estado', ESTADO),
  dim('tramo', 'Tramo', (f) => TRAMO_LABEL.get(f.tramo)!),
  measure('saldo', 'Saldo total', (t) => t.saldo, 'currency'),
  measure('vencido', 'Saldo vencido', (t) => t.vencido, 'currency', { zero: '–' }),
  measure('porVencer', 'Saldo por vencer', (t) => t.saldo - t.vencido, 'currency', { zero: '–' }),
  measure('d30', '0–30', (t) => t.d30, 'currency', { group: POR_VENCER, zero: '–' }),
  measure('d60', '31–60', (t) => t.d60, 'currency', { group: POR_VENCER, zero: '–' }),
  measure('d90', '61–90', (t) => t.d90, 'currency', { group: POR_VENCER, zero: '–' }),
  measure('d91', 'Más de 90', (t) => t.d91, 'currency', { group: POR_VENCER, zero: '–' }),
  measure('pctVencido', '% vencido', (t) => (t.saldo ? t.vencido / t.saldo : 0), 'percent', { calc: 'calcula', zero: '–' }),
  measure('diasAtraso', 'Días de atraso', (t) => t.diasAtraso, 'integer', { calc: 'máximo', zero: '–' }),
  measure('facturas', 'Facturas', (t) => t.facturas, 'integer', { calc: 'cuenta' }),
  measure('clientes', 'Clientes', (t) => t.clientes, 'integer', { calc: 'cuenta' }),
]

export const COLUMN_BY_KEY = new Map<ColumnKey, ColumnDef>(COLUMNS.map((c) => [c.key, c]))
export const isColumnKey = (k: unknown): k is ColumnKey => typeof k === 'string' && COLUMN_BY_KEY.has(k as ColumnKey)
export const columnsFor = (keys: readonly ColumnKey[]) => keys.map((k) => COLUMN_BY_KEY.get(k)!)

const AGING: ColumnKey[] = ['saldo', 'vencido', 'd30', 'd60', 'd90', 'd91']

/** Vistas listas para elegir; el usuario puede partir de una y cambiarla. */
export const PRESETS = [
  {
    id: 'cliente',
    label: 'Antigüedad por cliente',
    columns: ['cliente', 'empresa', 'vendedor', 'ruta', ...AGING] as ColumnKey[],
    sort: { key: 'saldo', direction: 'desc' } as const,
  },
  {
    id: 'factura',
    label: 'Detalle por factura',
    columns: ['cliente', 'factura', 'elaboracion', 'vencimiento', 'diasAtraso', ...AGING] as ColumnKey[],
    sort: { key: 'vencimiento', direction: 'asc' } as const,
  },
  {
    id: 'vendedor',
    label: 'Por vendedor',
    columns: ['vendedor', 'clientes', 'facturas', ...AGING, 'pctVencido'] as ColumnKey[],
    sort: { key: 'saldo', direction: 'desc' } as const,
  },
  {
    id: 'ruta',
    label: 'Por ruta',
    columns: ['ruta', 'clientes', 'facturas', ...AGING, 'pctVencido'] as ColumnKey[],
    sort: { key: 'saldo', direction: 'desc' } as const,
  },
  {
    id: 'empresa',
    label: 'Por empresa',
    columns: ['empresa', 'clientes', 'facturas', ...AGING, 'pctVencido'] as ColumnKey[],
    sort: { key: 'saldo', direction: 'desc' } as const,
  },
] as const

export type PresetId = (typeof PRESETS)[number]['id']
export const DEFAULT_PRESET = PRESETS[0]
export const DEFAULT_COLUMNS: readonly ColumnKey[] = DEFAULT_PRESET.columns

/** Vista lista que coincide con estas columnas, o null si el usuario la personalizó. */
export const presetOf = (columns: readonly ColumnKey[]) =>
  PRESETS.find((p) => p.columns.length === columns.length && p.columns.every((k, i) => k === columns[i])) ?? null

/** Nombre completo para listas fuera de la tabla, p. ej. "0–30 (días por vencer)". */
export const fullLabel = (c: ColumnDef) => (c.kind === 'measure' && c.group ? `${c.label} (${c.group.toLowerCase()})` : c.label)
