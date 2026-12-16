export const PAGE_SIZES = [25, 50, 100] as const
export type PageSize = (typeof PAGE_SIZES)[number]

export const isPageSize = (n: unknown): n is PageSize => PAGE_SIZES.includes(n as PageSize)

/** Página visible de una lista; si la página quedó fuera de rango, usa la última. */
export function paginate<T>(rows: readonly T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const safePage = Math.min(Math.max(0, page), pageCount - 1)
  return { page: safePage, pageCount, pageRows: rows.slice(safePage * pageSize, (safePage + 1) * pageSize) }
}
