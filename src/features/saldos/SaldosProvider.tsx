import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import type { DatosReportes } from '../../data/types'
import { COLUMN_BY_KEY, PRESETS, TRAMOS, type DimensionColumn } from './columns'
import {
  aggregate,
  buildCatalogos,
  buildReport,
  CORTE_INICIAL,
  defaultFilters,
  facturasAlCorte,
  filterFacturas,
  sumRows,
} from './saldos'
import { CHART_FILTER, SaldosContext, type ChartBy, type ChartFilter, type SaldosActions, type SaldosContextValue } from './saldosContext'
import { DEFAULT_VISTA, useVistaGuardada } from './useVistaGuardada'

const move = <T,>(list: readonly T[], from: number, to: number) => {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/** Pestaña de la gráfica -> columna que agrupa y filtro que se marca al tocar una barra. */
const CHART_DIMENSION: Record<Exclude<ChartBy, 'antiguedad'>, { column: DimensionColumn; filter: ChartFilter }> = {
  empresa: { column: COLUMN_BY_KEY.get('empresa') as DimensionColumn, filter: CHART_FILTER.empresa! },
  ruta: { column: COLUMN_BY_KEY.get('ruta') as DimensionColumn, filter: CHART_FILTER.ruta! },
  vendedor: { column: COLUMN_BY_KEY.get('vendedor') as DimensionColumn, filter: CHART_FILTER.vendedor! },
}

export function SaldosProvider({ datos, children }: { datos: DatosReportes; children: ReactNode }) {
  const facturas = datos.saldos
  const catalogos = useMemo(() => buildCatalogos(facturas), [facturas])
  const alCorteInicial = useMemo(() => facturasAlCorte(facturas, CORTE_INICIAL), [facturas])
  const [filters, setFilters] = useState(defaultFilters)
  const [vista, setVista] = useVistaGuardada()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [chartBy, setChartBy] = useState<ChartBy>('antiguedad')
  const [estadoId, setEstadoId] = useState<string | null>(null)

  // La búsqueda se escribe al instante y la tabla se recalcula sin bloquear el campo
  const deferredQuery = useDeferredValue(query)

  const alCorte = useMemo(
    () => (filters.corte === CORTE_INICIAL ? alCorteInicial : facturasAlCorte(facturas, filters.corte)),
    [facturas, filters.corte, alCorteInicial],
  )

  const report = useMemo(
    () => buildReport({ alCorte, filters, columns: vista.columns, query: deferredQuery, sort: vista.sort }),
    [alCorte, filters, vista.columns, vista.sort, deferredQuery],
  )

  const resumen = useMemo(() => {
    const porCliente = aggregate(report.facturas, [COLUMN_BY_KEY.get('cliente') as DimensionColumn])
    return { ...sumRows(porCliente), clientesVencidos: porCliente.filter((r) => r.totales.vencido > 0).length }
  }, [report.facturas])

  // Cada pestaña usa todos los filtros menos el suyo, para poder marcar varias barras
  const bars = useMemo(() => {
    if (chartBy === 'antiguedad') {
      const t = sumRows(aggregate(report.facturas, []))
      return TRAMOS.map((k) => ({ key: k.key, label: k.label, value: t[k.key] }))
    }
    const { column, filter } = CHART_DIMENSION[chartBy]
    return aggregate(filterFacturas(alCorte, { ...filters, [filter]: [] }), [column])
      .map((r) => ({ key: r.dims[column.key] ?? '', label: r.dims[column.key] ?? '', value: r.totales.saldo }))
      .sort((a, b) => b.value - a.value)
  }, [chartBy, report.facturas, alCorte, filters])

  const pageCount = Math.max(1, Math.ceil(report.rows.length / vista.pageSize))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = useMemo(
    () => report.rows.slice(safePage * vista.pageSize, (safePage + 1) * vista.pageSize),
    [report.rows, safePage, vista.pageSize],
  )

  const actions = useMemo<SaldosActions>(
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
      toggleFilter: (filter, value) => {
        setFilters((f) => ({
          ...f,
          [filter]: f[filter].includes(value) ? f[filter].filter((x) => x !== value) : [...f[filter], value],
        }))
        setPage(0)
      },
      setQuery: (q) => {
        setQuery(q)
        setPage(0)
      },
      setPage,
      setPageSize: (pageSize) => {
        setVista((v) => ({ ...v, pageSize }))
        setPage(0)
      },
      toggleSort: (key) =>
        setVista((v) => ({
          ...v,
          sort:
            v.sort.key === key
              ? { key, direction: v.sort.direction === 'asc' ? 'desc' : 'asc' }
              : // los números empiezan de mayor a menor; los textos de la A a la Z
                { key, direction: COLUMN_BY_KEY.get(key)?.kind === 'measure' ? 'desc' : 'asc' },
        })),
      showColumn: (key) => {
        setVista((v) => (v.columns.includes(key) ? v : { ...v, columns: [...v.columns, key] }))
        setPage(0)
      },
      hideColumn: (key) => {
        setVista((v) => (v.columns.length > 1 ? { ...v, columns: v.columns.filter((k) => k !== key) } : v))
        setPage(0)
      },
      moveColumn: (from, to) =>
        setVista((v) =>
          from === to || to < 0 || to >= v.columns.length ? v : { ...v, columns: move(v.columns, from, to) },
        ),
      applyPreset: (id) => {
        const p = PRESETS.find((x) => x.id === id)
        if (!p) return
        setVista((v) => ({ ...v, columns: [...p.columns], sort: { ...p.sort } }))
        setPage(0)
      },
      resetVista: () => {
        setVista({ ...DEFAULT_VISTA, columns: [...DEFAULT_VISTA.columns] })
        setPage(0)
      },
      setChartBy,
      openEstado: setEstadoId,
      closeEstado: () => setEstadoId(null),
    }),
    [setVista],
  )

  const value = useMemo<SaldosContextValue>(
    () => ({
      state: { filters, vista, query, page: safePage, chartBy, estadoId },
      derived: { catalogos, alCorte, report, resumen, bars, pageRows, pageCount, isStale: query !== deferredQuery },
      actions,
      meta: { fileName: datos.fileName, facturas, alCorteInicial },
    }),
    [filters, vista, query, safePage, chartBy, estadoId, catalogos, alCorte, report, resumen, bars, pageRows, pageCount, deferredQuery, actions, datos.fileName, facturas, alCorteInicial],
  )

  return <SaldosContext value={value}>{children}</SaldosContext>
}
