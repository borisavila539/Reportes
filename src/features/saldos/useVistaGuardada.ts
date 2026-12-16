import { useEffect, useState } from 'react'
import { isPageSize, type PageSize } from '../../lib/paging'
import { DEFAULT_PRESET, isColumnKey, type ColumnKey } from './columns'
import type { SortState } from './saldos'

/** Cómo dejó el usuario la tabla: se recuerda en este navegador. */
export interface Vista {
  columns: ColumnKey[]
  sort: SortState
  pageSize: PageSize
}

export const DEFAULT_VISTA: Vista = {
  columns: [...DEFAULT_PRESET.columns],
  sort: { ...DEFAULT_PRESET.sort },
  pageSize: 25,
}

const STORAGE_KEY = 'reportes.saldos.vista'
const VERSION = 1

function leer(): Vista {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_VISTA
    const saved = JSON.parse(raw) as { v?: number } & Partial<Record<keyof Vista, unknown>>
    if (saved.v !== VERSION) return DEFAULT_VISTA
    const columns = Array.isArray(saved.columns) ? [...new Set(saved.columns.filter(isColumnKey))] : []
    const sort = saved.sort as Partial<SortState> | undefined
    return {
      columns: columns.length ? columns : DEFAULT_VISTA.columns,
      sort:
        sort && isColumnKey(sort.key) && (sort.direction === 'asc' || sort.direction === 'desc')
          ? { key: sort.key, direction: sort.direction }
          : DEFAULT_VISTA.sort,
      pageSize: isPageSize(saved.pageSize) ? saved.pageSize : DEFAULT_VISTA.pageSize,
    }
  } catch {
    return DEFAULT_VISTA // almacenamiento bloqueado o dato dañado
  }
}

export function useVistaGuardada() {
  const [vista, setVista] = useState(leer)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: VERSION, ...vista }))
    } catch {
      // sin almacenamiento: la vista dura solo mientras la página está abierta
    }
  }, [vista])
  return [vista, setVista] as const
}
