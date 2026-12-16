import { useCallback, useState } from 'react'
import { ExportDialog } from '../../../components/export/ExportDialog'
import s from '../../../components/export/ExportDialog.module.css'
import type { ExportFormat, ExportOptions } from '../../../export/types'
import { formatDate } from '../../../lib/format'
import { columnsFor, fullLabel } from '../columns'
import { saldosExportTable, type SaldosContent } from '../exportSaldos'
import { CORTE_INICIAL } from '../saldos'
import { useSaldos } from '../saldosContext'

interface SaldosExportDialogProps {
  format: ExportFormat | null
  onClose: () => void
}

/** Descarga de saldos: la tabla de la vista actual o los estados de cuenta de sus clientes. */
export function SaldosExportDialog({ format, onClose }: SaldosExportDialogProps) {
  const { state, derived, meta } = useSaldos()
  const [content, setContent] = useState<SaldosContent>('tabla')

  const prepare = useCallback(
    (opts: ExportOptions) =>
      saldosExportTable(
        {
          alCorte: derived.alCorte,
          alCorteInicial: meta.alCorteInicial,
          filters: state.filters,
          vista: state.vista,
          query: state.query,
          source: meta.fileName,
        },
        { ...opts, content },
      ),
    [derived.alCorte, meta.alCorteInicial, state.filters, state.vista, state.query, meta.fileName, content],
  )

  const choices: [SaldosContent, string, string][] = [
    ['tabla', 'Tabla de la vista actual', columnsFor(state.vista.columns).map(fullLabel).join(', ')],
    [
      'estados',
      'Estados de cuenta consolidados',
      'Resumen por cliente y, en su propia página, el estado de cuenta de cada cliente de la tabla con todas sus facturas.',
    ],
  ]

  return (
    <ExportDialog
      format={format}
      onClose={onClose}
      prepare={prepare}
      unfilteredHint={`Se exporta el saldo al ${formatDate(CORTE_INICIAL)} de todos los clientes.`}
    >
      <fieldset className={s.group}>
        <legend>Contenido</legend>
        <div className={s.stack}>
          {choices.map(([value, title, detail]) => (
            <label key={value} className={s.option}>
              <input type="radio" name="content" checked={content === value} onChange={() => setContent(value)} />
              <span>
                {title}
                <small>{detail}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </ExportDialog>
  )
}
