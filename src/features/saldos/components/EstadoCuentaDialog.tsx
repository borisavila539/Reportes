import { useCallback, useMemo, useState } from 'react'
import { Dialog } from '../../../components/Dialog'
import { ExportDialog } from '../../../components/export/ExportDialog'
import { DownloadIcon, ExcelIcon } from '../../../components/icons'
import { EMPRESA, LOGO_URL } from '../../../export/brand'
import { preloadExporter } from '../../../export/preload'
import type { ExportFormat, ExportOptions } from '../../../export/types'
import { formatCurrency, formatDate, formatInteger } from '../../../lib/format'
import { agingFigures, estadoExportTable, estadoSubtitle } from '../exportSaldos'
import { estadoDeCuenta } from '../saldos'
import { useSaldos } from '../saldosContext'
import r from '../../../components/report/report.module.css'
import s from './saldos.module.css'

const dash = (n: number) => (n ? formatInteger(n) : '–')

/** Estado de cuenta consolidado de un cliente a la fecha de corte, con descarga a Excel o PDF. */
export function EstadoCuentaDialog() {
  const { state, derived, actions, meta } = useSaldos()
  const [format, setFormat] = useState<ExportFormat | null>(null)
  const estado = useMemo(
    () => (state.estadoId ? estadoDeCuenta(derived.alCorte, state.estadoId, state.filters.corte) : null),
    [state.estadoId, derived.alCorte, state.filters.corte],
  )
  const prepare = useCallback(
    (opts: ExportOptions) => estadoExportTable(estado!, meta.fileName, opts.includeTotals),
    [estado, meta.fileName],
  )

  const download = (f: ExportFormat) => (
    <button
      type="button"
      className={f === 'pdf' ? 'btn btn-primary' : 'btn'}
      onClick={() => setFormat(f)}
      onPointerEnter={() => preloadExporter(f)}
      onFocus={() => preloadExporter(f)}
    >
      {f === 'pdf' ? <DownloadIcon /> : <ExcelIcon />}
      {f === 'pdf' ? 'PDF' : 'Excel'}
    </button>
  )

  return (
    <>
      <Dialog
        open={estado !== null}
        onClose={actions.closeEstado}
        title="Estado de cuenta"
        size="wide"
        footer={
          <div className={s.docActions}>
            {download('excel')}
            {download('pdf')}
          </div>
        }
      >
        {estado ? (
          <>
            <div className={s.docHead}>
              <img src={LOGO_URL} alt={EMPRESA} />
              <div>
                <div className={s.docCompany}>
                  {EMPRESA} · Estado de cuenta al {formatDate(estado.corte)}
                </div>
                <h3>{estado.cliente}</h3>
                <p className={s.docMeta}>{estadoSubtitle(estado)}</p>
              </div>
            </div>
            <div className={r.scroll}>
              <table className={`${r.table} ${r.fixed}`}>
                <thead>
                  <tr>
                    <th scope="col">Factura</th>
                    <th scope="col">Elaboración</th>
                    <th scope="col">Vencimiento</th>
                    <th scope="col">Estado</th>
                    <th scope="col" className={r.num}>Días de atraso</th>
                    <th scope="col" className={r.num}>Días para vencer</th>
                    <th scope="col" className={r.num}>Saldo</th>
                    <th scope="col" className={r.num}>Saldo acumulado</th>
                  </tr>
                </thead>
                <tbody>
                  {estado.lineas.map((l) => (
                    <tr key={l.id}>
                      <td>{l.factura}</td>
                      <td>{formatDate(l.elaboracion)}</td>
                      <td>{formatDate(l.vencimiento)}</td>
                      <td>{l.estado}</td>
                      <td className={`${r.num} ${l.diasAtraso ? '' : r.zero}`}>{dash(l.diasAtraso)}</td>
                      <td className={`${r.num} ${l.diasPorVencer ? '' : r.zero}`}>{dash(l.diasPorVencer)}</td>
                      <td className={r.num}>{formatCurrency(l.saldo)}</td>
                      <td className={r.num}>{formatCurrency(l.acumulado)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td colSpan={5} />
                    <td className={r.num}>{formatCurrency(estado.totales.saldo)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <dl className={s.aging} aria-label="Antigüedad del saldo">
              {agingFigures(estado.totales).map((f, i) => (
                <div key={f.label} className={i === 0 && f.value ? s.overdue : undefined}>
                  <dt>{f.label}</dt>
                  <dd>{formatCurrency(f.value)}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
      </Dialog>
      <ExportDialog
        format={estado ? format : null}
        onClose={() => setFormat(null)}
        prepare={prepare}
        unfilteredHint={null}
        defaults={{ orientation: 'vertical' }}
      />
    </>
  )
}
