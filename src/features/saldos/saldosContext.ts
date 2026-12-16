import { createContext, use } from 'react'
import type { FacturaSaldo } from '../../data/types'
import type { PageSize } from '../../lib/paging'
import type { ColumnKey, FacturaCorte, Totales } from './columns'
import type { Catalogos, ReportResult, ReportRow, SaldosFilters } from './saldos'
import type { Vista } from './useVistaGuardada'

/** Por qué se reparte el saldo en la gráfica. */
export type ChartBy = 'antiguedad' | 'empresa' | 'ruta' | 'vendedor'
/** Filtros de lista que se pueden marcar desde la gráfica. */
export type ChartFilter = 'empresas' | 'rutas' | 'vendedores'

/** Filtro que marca cada pestaña de la gráfica al tocar una barra; la de antigüedad solo informa. */
export const CHART_FILTER: Record<ChartBy, ChartFilter | null> = {
  antiguedad: null,
  empresa: 'empresas',
  ruta: 'rutas',
  vendedor: 'vendedores',
}

export interface SaldosState {
  filters: SaldosFilters
  vista: Vista
  query: string
  page: number
  chartBy: ChartBy
  /** Cliente cuyo estado de cuenta está abierto */
  estadoId: string | null
}

export interface ChartBar {
  key: string
  label: string
  value: number
}

export interface SaldosDerived {
  catalogos: Catalogos
  /** Facturas a la fecha de corte, sin otros filtros */
  alCorte: FacturaCorte[]
  report: ReportResult
  /** Totales de las facturas filtradas (sin la búsqueda de la tabla) */
  resumen: Totales & { clientesVencidos: number }
  /** Barras de la gráfica para la pestaña elegida */
  bars: ChartBar[]
  pageRows: ReportRow[]
  pageCount: number
  /** La tabla aún muestra el resultado de la búsqueda anterior */
  isStale: boolean
}

export interface SaldosActions {
  updateFilters: (patch: Partial<SaldosFilters>) => void
  resetFilters: () => void
  toggleFilter: (filter: ChartFilter, value: string) => void
  setQuery: (query: string) => void
  setPage: (page: number) => void
  setPageSize: (size: PageSize) => void
  toggleSort: (key: ColumnKey) => void
  showColumn: (key: ColumnKey) => void
  hideColumn: (key: ColumnKey) => void
  moveColumn: (from: number, to: number) => void
  applyPreset: (id: string) => void
  resetVista: () => void
  setChartBy: (by: ChartBy) => void
  openEstado: (clienteId: string) => void
  closeEstado: () => void
}

export interface SaldosMeta {
  fileName: string
  facturas: readonly FacturaSaldo[]
  /** Facturas a la fecha de corte inicial, para exportar sin filtros */
  alCorteInicial: readonly FacturaCorte[]
}

export interface SaldosContextValue {
  state: SaldosState
  derived: SaldosDerived
  actions: SaldosActions
  meta: SaldosMeta
}

export const SaldosContext = createContext<SaldosContextValue | null>(null)

export function useSaldos() {
  const ctx = use(SaldosContext)
  if (!ctx) throw new Error('useSaldos debe usarse dentro de <SaldosProvider>')
  return ctx
}
