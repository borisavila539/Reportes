import { preloadExporter } from '../../export/preload'
import type { ExportFormat } from '../../export/types'
import { DownloadIcon, ExcelIcon } from '../icons'
import s from './report.module.css'

interface ReportHeaderProps {
  title: string
  subtitle: string
  onExport: (format: ExportFormat) => void
}

/** Título del reporte con los botones de descarga a Excel y PDF. */
export function ReportHeader({ title, subtitle, onExport }: ReportHeaderProps) {
  return (
    <header className={s.header}>
      <div className={s.titles}>
        <h1>{title}</h1>
        <p className={s.subtitle}>{subtitle}</p>
      </div>
      <div className={s.actions}>
        <button
          type="button"
          className="btn"
          onClick={() => onExport('excel')}
          onPointerEnter={() => preloadExporter('excel')}
          onFocus={() => preloadExporter('excel')}
        >
          <ExcelIcon />
          Excel
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onExport('pdf')}
          onPointerEnter={() => preloadExporter('pdf')}
          onFocus={() => preloadExporter('pdf')}
        >
          <DownloadIcon />
          PDF
        </button>
      </div>
    </header>
  )
}
