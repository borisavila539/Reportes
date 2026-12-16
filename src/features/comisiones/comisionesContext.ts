import { createContext, use } from 'react'
import type { PageSize } from '../../lib/paging'
import type {
  ComisionesCatalogos,
  ComisionesFilters,
  ComisionesResult,
  ComisionesSort,
  ComisionRow,
  FacturaCalc,
  resumenPorTasa,
  Vista,
} from './comisiones'

export interface ComisionesState {
  filters: ComisionesFilters
  vista: Vista
  query: string
  sort: ComisionesSort
  page: number
  pageSize: PageSize
}

export interface ComisionesResumen {
  /** Comisión a pagar: suma de lo redondeado por factura */
  comision: number
  /** Venta sin ISV de las facturas que comisionan */
  base: number
  vendedores: number
  pagadas: number
  contado: number
  credito: number
  /** Facturas de los vendedores elegidos */
  total: number
  /** Facturas que no comisionan y su venta sin ISV */
  noComisionan: number
  baseNoComisiona: number
}

export interface ComisionesDerived {
  catalogos: ComisionesCatalogos
  report: ComisionesResult
  resumen: ComisionesResumen
  /** Comisión por vendedor con todos los filtros menos el de vendedor */
  porVendedor: { vendedor: string; comision: number }[]
  porTasa: ReturnType<typeof resumenPorTasa>
  pageRows: ComisionRow[]
  pageCount: number
  /** La tabla aún muestra el resultado de la búsqueda anterior */
  isStale: boolean
}

export interface ComisionesActions {
  updateFilters: (patch: Partial<ComisionesFilters>) => void
  resetFilters: () => void
  toggleVendedor: (vendedor: string) => void
  setVista: (vista: Vista) => void
  setQuery: (query: string) => void
  toggleSort: (key: string) => void
  setPage: (page: number) => void
  setPageSize: (size: PageSize) => void
}

export interface ComisionesMeta {
  fileName: string
  facturas: readonly FacturaCalc[]
}

export interface ComisionesContextValue {
  state: ComisionesState
  derived: ComisionesDerived
  actions: ComisionesActions
  meta: ComisionesMeta
}

export const ComisionesContext = createContext<ComisionesContextValue | null>(null)

export function useComisiones() {
  const ctx = use(ComisionesContext)
  if (!ctx) throw new Error('useComisiones debe usarse dentro de <ComisionesProvider>')
  return ctx
}
