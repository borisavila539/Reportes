import { use, useCallback, useState } from 'react'
import { ExportDialog } from '../../components/export/ExportDialog'
import dialog from '../../components/export/ExportDialog.module.css'
import { ReportHeader } from '../../components/report/ReportHeader'
import { ReportPage } from '../../components/report/ReportPage'
import { loadDatos } from '../../data/workbook'
import type { ExportFormat, ExportOptions } from '../../export/types'
import { periodoTexto, REPORT_TITLE, VISTAS } from './comisiones'
import { useComisiones } from './comisionesContext'
import { ComisionesProvider } from './ComisionesProvider'
import { ComisionesFiltersBar } from './components/ComisionesFiltersBar'
import { ComisionesOverview } from './components/ComisionesOverview'
import { ComisionesTable } from './components/ComisionesTable'
import { comisionesExportTable, type ComisionesContent } from './exportComisiones'

export default function ComisionesPage() {
  return (
    <ReportPage title={REPORT_TITLE} loadingText="Leyendo las facturas…" errorTitle="No se pudieron cargar las comisiones">
      <ComisionesReport />
    </ReportPage>
  )
}

function ComisionesReport() {
  const datos = use(loadDatos())
  const [exportFormat, setExportFormat] = useState<ExportFormat | null>(null)

  return (
    <ComisionesProvider datos={datos}>
      <ComisionesHeader onExport={setExportFormat} />
      <ComisionesFiltersBar />
      <ComisionesOverview />
      <ComisionesTable />
      <ComisionesExportDialog format={exportFormat} onClose={() => setExportFormat(null)} />
    </ComisionesProvider>
  )
}

function ComisionesHeader({ onExport }: { onExport: (format: ExportFormat) => void }) {
  const { filters } = useComisiones().state
  const vendedores = filters.vendedores.length ? filters.vendedores.join(', ') : 'todos los vendedores'
  return <ReportHeader title={REPORT_TITLE} subtitle={`${periodoTexto(filters)} · ${vendedores}`} onExport={onExport} />
}

function ComisionesExportDialog({ format, onClose }: { format: ExportFormat | null; onClose: () => void }) {
  const { state, derived, meta } = useComisiones()
  const [content, setContent] = useState<ComisionesContent>('vista')
  const prepare = useCallback(
    (opts: ExportOptions) =>
      comisionesExportTable(
        {
          facturas: meta.facturas,
          tasas: derived.catalogos.tasas,
          filters: state.filters,
          vista: state.vista,
          query: state.query,
          sort: state.sort,
          source: meta.fileName,
        },
        { ...opts, content },
      ),
    [meta.facturas, derived.catalogos.tasas, state.filters, state.vista, state.query, state.sort, meta.fileName, content],
  )
  const vista = VISTAS.find((v) => v.id === state.vista)!.label.toLowerCase()
  const choices: [ComisionesContent, string, string][] = [
    ['vista', 'Vista actual', `La tabla ${vista}, como se ve en pantalla.`],
    ['completo', 'Reporte completo', 'Por vendedor, por factura, por producto y las facturas que no comisionan, cada una en su hoja o página.'],
  ]

  return (
    <ExportDialog
      format={format}
      onClose={onClose}
      prepare={prepare}
      unfilteredHint="Se exportan los pagos del 01 al 30 de noviembre de 2026, de todos los vendedores, crédito y contado."
    >
      <fieldset className={dialog.group}>
        <legend>Contenido</legend>
        <div className={dialog.stack}>
          {choices.map(([value, title, detail]) => (
            <label key={value} className={dialog.option}>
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
