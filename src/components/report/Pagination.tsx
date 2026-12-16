import { useId } from 'react'
import { formatInteger } from '../../lib/format'
import { PAGE_SIZES, type PageSize } from '../../lib/paging'
import s from './report.module.css'

interface PaginationProps {
  total: number
  page: number
  pageCount: number
  pageSize: PageSize
  onPage: (page: number) => void
  onPageSize: (size: PageSize) => void
}

export function Pagination({ total, page, pageCount, pageSize, onPage, onPageSize }: PaginationProps) {
  const sizeId = useId()
  const from = page * pageSize + 1
  const to = Math.min(total, (page + 1) * pageSize)

  return (
    <div className={s.pager}>
      <span>{total ? `${formatInteger(from)}–${formatInteger(to)} de ${formatInteger(total)}` : '0 filas'}</span>
      <div className={s.pagerControls}>
        <label htmlFor={sizeId}>Filas por página</label>
        <select
          id={sizeId}
          className="control"
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value) as PageSize)}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button
          type="button"
          className={s.pageButton}
          aria-label="Página anterior"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          ‹
        </button>
        <button
          type="button"
          className={s.pageButton}
          aria-label="Página siguiente"
          disabled={page >= pageCount - 1}
          onClick={() => onPage(page + 1)}
        >
          ›
        </button>
      </div>
    </div>
  )
}
