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
import s from '../../components/report/report.module.css'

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
      <ComoSeCalcula />
      <ComisionesExportDialog format={exportFormat} onClose={() => setExportFormat(null)} />
    </ComisionesProvider>
  )
}

function ComisionesHeader({ onExport }: { onExport: (format: ExportFormat) => void }) {
  const { filters } = useComisiones().state
  const vendedores = filters.vendedores.length ? filters.vendedores.join(', ') : 'todos los vendedores'
  return <ReportHeader title={REPORT_TITLE} subtitle={`${periodoTexto(filters)} · ${vendedores}`} onExport={onExport} />
}

function ComoSeCalcula() {
  return (
    <p className={s.how}>
      <b>Cómo se calcula.</b> Reglas del ejercicio: <b>1.</b> “No todos los productos tienen el mismo porcentaje de
      comisión.” <b>2.</b> “Solo considerar facturas pagadas (crédito y contado) dentro del periodo del 01 al 30 de
      noviembre” <b>3.</b> “Calcular sobre precio sin impuestos”. <b>Comisión de cada producto</b> = cantidad × precio
      unitario × su % de comisión; el precio unitario de la factura ya viene sin ISV (el 15 % se suma al pie).{' '}
      <b>Pago:</b> la factura de contado se paga el día en que se elabora; la de crédito, en la fecha de la nota “PAGADA
      EL”; si no tiene esa nota, no está pagada y no comisiona. <b>Redondeo:</b> la comisión de cada factura se redondea
      a 2 decimales; los centavos del redondeo se reparten entre porcentajes y productos para que las vistas por
      vendedor, factura y producto sumen exactamente lo mismo.
    </p>
  )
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
