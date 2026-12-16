import { useMemo, useState, type ReactNode } from 'react'
import { PAPERS, paperById, planPdfLayout, type Orientation } from '../../export/paper'
import { tableAsText } from '../../export/table'
import { DEFAULT_EXPORT_OPTIONS, type ExportFormat, type ExportOptions, type ExportTable } from '../../export/types'
import { downloadBlob } from '../../lib/download'
import { formatInteger } from '../../lib/format'
import { Dialog } from '../Dialog'
import { useToast } from '../toastContext'
import { PaperPreview } from './PaperPreview'
import s from './ExportDialog.module.css'

interface ExportDialogProps {
  /** Formato con el que se abre; null = cerrado */
  format: ExportFormat | null
  onClose: () => void
  /** Arma la tabla del reporte con las opciones elegidas */
  prepare: (opts: ExportOptions) => ExportTable
  /** Qué se exporta cuando se desmarca "Aplicar los filtros"; null = no se ofrece la casilla */
  unfilteredHint: string | null
  /** Opciones con que se abre, p. ej. papel vertical */
  defaults?: Partial<ExportOptions>
  /** Opciones propias del reporte, se muestran después del formato */
  children?: ReactNode
}

/** Diálogo de descarga a Excel o PDF, común a todos los reportes. */
export function ExportDialog({ format, onClose, ...form }: ExportDialogProps) {
  return (
    <Dialog open={format !== null} onClose={onClose} title="Descargar reporte">
      {format ? <ExportForm initialFormat={format} onDone={onClose} {...form} /> : null}
    </Dialog>
  )
}

interface ExportFormProps extends Omit<ExportDialogProps, 'format' | 'onClose'> {
  initialFormat: ExportFormat
  onDone: () => void
}

function ExportForm({ initialFormat, onDone, prepare, unfilteredHint, defaults, children }: ExportFormProps) {
  const notify = useToast()
  const [opts, setOpts] = useState<ExportOptions>({ ...DEFAULT_EXPORT_OPTIONS, ...defaults, format: initialFormat })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) => setOpts((o) => ({ ...o, [key]: value }))

  const table = useMemo(() => prepare(opts), [prepare, opts])
  const isPdf = opts.format === 'pdf'
  const paper = paperById(opts.paper)
  const layout = useMemo(
    () =>
      isPdf
        ? planPdfLayout(
            tableAsText(table),
            paper,
            opts.orientation,
            undefined,
            (table.sections ?? []).map((sec) => ({ rows: sec.rows.length + (sec.figures ? 3 : 0), newPage: sec.newPage })),
          )
        : null,
    [isPdf, table, paper, opts.orientation],
  )
  const rows = table.rows.length
  const cols = table.columns.length
  const [one, many] = table.unit ?? ['fila', 'filas']
  const count = `${formatInteger(rows)} ${rows === 1 ? one : many}`
  const sheets = [table.sheet ?? table.title, ...(table.sections ?? []).flatMap((sec) => (sec.sheet ? [sec.sheet] : [])), 'Filtros aplicados']

  const download = async () => {
    setBusy(true)
    setError(null)
    try {
      const blob = isPdf
        ? await (await import('../../export/pdf')).buildPdf(table, opts.paper, opts.orientation)
        : await (await import('../../export/excel')).buildExcel(table)
      const fileName = `${table.fileName}.${isPdf ? 'pdf' : 'xlsx'}`
      downloadBlob(blob, fileName)
      notify(`Se descargó ${fileName} (${count}).`)
      onDone()
    } catch (err) {
      console.error(err)
      setError('No se pudo generar el archivo. Intenta de nuevo.')
      setBusy(false)
    }
  }

  return (
    <form
      className={s.form}
      onSubmit={(e) => {
        e.preventDefault()
        void download()
      }}
    >
      <div className={s.grid}>
        <div>
          <fieldset className={s.group}>
            <legend>Formato</legend>
            <div className={s.segmented}>
              {(['excel', 'pdf'] as const).map((f) => (
                <label key={f} className={s.option}>
                  <input type="radio" name="format" checked={opts.format === f} onChange={() => set('format', f)} />
                  {f === 'excel' ? 'Excel (.xlsx)' : 'PDF'}
                </label>
              ))}
            </div>
          </fieldset>

          {children}

          {unfilteredHint !== null ? (
            <label className="check">
              <input type="checkbox" checked={opts.applyFilters} onChange={(e) => set('applyFilters', e.target.checked)} />
              <span>
                Aplicar los filtros y la búsqueda actuales
                {opts.applyFilters ? null : <small className={s.sub}>{unfilteredHint}</small>}
              </span>
            </label>
          ) : null}
          <label className="check">
            <input type="checkbox" checked={opts.includeTotals} onChange={(e) => set('includeTotals', e.target.checked)} />
            Incluir fila de totales
          </label>

          {isPdf ? (
            <>
              <fieldset className={s.group}>
                <legend>¿En qué tamaño lo deseas?</legend>
                <div className={s.segmented}>
                  {PAPERS.map((p) => (
                    <label key={p.id} className={s.option}>
                      <input type="radio" name="paper" checked={opts.paper === p.id} onChange={() => set('paper', p.id)} />
                      {p.label}
                      <small className={s.inline}>
                        {p.widthIn}×{p.heightIn} in
                      </small>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className={s.group}>
                <legend>Orientación</legend>
                <div className={s.segmented}>
                  {(['vertical', 'horizontal'] as Orientation[]).map((o) => (
                    <label key={o} className={s.option}>
                      <input type="radio" name="orientation" checked={opts.orientation === o} onChange={() => set('orientation', o)} />
                      {o === 'vertical' ? 'Vertical' : 'Horizontal'}
                    </label>
                  ))}
                </div>
              </fieldset>
              {layout?.reduced ? (
                <p className={s.warn}>
                  Con {cols} columnas, en {paper.label} {opts.orientation} la letra baja a {layout.fontSize} pt para que quepan
                  {layout.wraps ? ' y algunas celdas se partirán en dos líneas' : ''}.{' '}
                  {opts.orientation === 'vertical' ? 'Prueba la orientación horizontal.' : 'Prueba un papel más grande, como Tabloide.'}
                </p>
              ) : null}
            </>
          ) : null}
        </div>

        <PaperPreview
          format={opts.format}
          paper={paper}
          orientation={opts.orientation}
          columns={cols}
          caption={
            isPdf
              ? `${paper.label} ${opts.orientation} · ${cols} columnas · ${count} · ${layout?.pages === 1 ? '1 página' : `unas ${layout?.pages} páginas`}`
              : `${sheets.length === 2 ? 'Hojas' : `${sheets.length} hojas:`} ${sheets.map((n) => `“${n}”`).join(', ')} · ${cols} columnas · ${count}`
          }
        />
      </div>

      {error ? (
        <p className={s.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={s.actions}>
        <button type="button" className="btn" onClick={onDone}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy || rows === 0}>
          {busy ? 'Generando…' : rows === 0 ? 'Sin filas para exportar' : 'Descargar'}
        </button>
      </div>
    </form>
  )
}
