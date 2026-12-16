import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import type { DatosReportes } from '../../data/types'
import { paginate, type PageSize } from '../../lib/paging'
import {
  aggregate,
  buildCatalogos,
  buildComisiones,
  calcularFactura,
  DEFAULT_SORT,
  defaultFilters,
  filterFacturas,
  motivoDe,
  resumenPorTasa,
  sumRows,
  type ComisionesSort,
  type Vista,
} from './comisiones'
import { ComisionesContext, type ComisionesActions, type ComisionesContextValue } from './comisionesContext'

export function ComisionesProvider({ datos, children }: { datos: DatosReportes; children: ReactNode }) {
  const facturas = useMemo(() => datos.facturas.map(calcularFactura), [datos.facturas])
  const catalogos = useMemo(() => buildCatalogos(facturas), [facturas])
  const [filters, setFilters] = useState(defaultFilters)
  const [vista, setVista] = useState<Vista>('vendedor')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<ComisionesSort>(DEFAULT_SORT)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState<PageSize>(25)

  // La búsqueda se escribe al instante y la tabla se recalcula sin bloquear el campo
  const deferredQuery = useDeferredValue(query)

  const report = useMemo(
    () => buildComisiones({ facturas, filters, vista, tasas: catalogos.tasas, query: deferredQuery, sort }),
    [facturas, filters, vista, catalogos.tasas, deferredQuery, sort],
  )
  const paged = useMemo(() => paginate(report.rows, page, pageSize), [report.rows, page, pageSize])

  const resumen = useMemo(() => {
    const { pagadas, facturas: todas } = report
    const fuera = todas.filter((f) => f.motivo !== 'comisiona')
    const t = sumRows(aggregate(pagadas, 'vendedor'))
    return {
      comision: t.comision,
      base: t.base,
      vendedores: new Set(pagadas.map((f) => f.vendedor)).size,
      pagadas: pagadas.length,
      contado: pagadas.filter((f) => f.condicion === 'Contado').length,
      credito: pagadas.filter((f) => f.condicion !== 'Contado').length,
      total: todas.length,
      noComisionan: fuera.length,
      baseNoComisiona: fuera.reduce((a, f) => a + f.baseCts, 0) / 100,
    }
  }, [report])

  const porVendedor = useMemo(() => {
    const otros = filterFacturas(facturas, { ...filters, vendedores: [] }).filter(
      (f) => motivoDe(f, filters.desde, filters.hasta) === 'comisiona',
    )
    return aggregate(otros, 'vendedor')
      .map((r) => ({ vendedor: r.vendedor, comision: r.comision }))
      .sort((a, b) => b.comision - a.comision)
  }, [facturas, filters])

  const porTasa = useMemo(() => resumenPorTasa(report.pagadas), [report.pagadas])

  const actions = useMemo<ComisionesActions>(
    () => ({
      updateFilters: (patch) => {
        setFilters((f) => ({ ...f, ...patch }))
        setPage(0)
      },
      resetFilters: () => {
        setFilters(defaultFilters())
        setQuery('')
        setPage(0)
      },
      toggleVendedor: (v) => {
        setFilters((f) => ({
          ...f,
          vendedores: f.vendedores.includes(v) ? f.vendedores.filter((x) => x !== v) : [...f.vendedores, v],
        }))
        setPage(0)
      },
      setVista: (v) => {
        setVista(v)
        setSort(DEFAULT_SORT)
        setPage(0)
      },
      setQuery: (q) => {
        setQuery(q)
        setPage(0)
      },
      toggleSort: (key) =>
        setSort((s) =>
          s.key === key
            ? { key, direction: s.direction === 'asc' ? 'desc' : 'asc' }
            : // los montos empiezan de mayor a menor; los textos de la A a la Z
              { key, direction: report.columns.find((c) => c.key === key)?.type === 'text' ? 'asc' : 'desc' },
        ),
      setPage,
      setPageSize: (size) => {
        setPageSize(size)
        setPage(0)
      },
    }),
    [report.columns],
  )

  const value = useMemo<ComisionesContextValue>(
    () => ({
      state: { filters, vista, query, sort, page: paged.page, pageSize },
      derived: {
        catalogos,
        report,
        resumen,
        porVendedor,
        porTasa,
        pageRows: paged.pageRows,
        pageCount: paged.pageCount,
        isStale: query !== deferredQuery,
      },
      actions,
      meta: { fileName: datos.fileName, facturas },
    }),
    [filters, vista, query, sort, paged, pageSize, catalogos, report, resumen, porVendedor, porTasa, deferredQuery, actions, datos.fileName, facturas],
  )

  return <ComisionesContext value={value}>{children}</ComisionesContext>
}
