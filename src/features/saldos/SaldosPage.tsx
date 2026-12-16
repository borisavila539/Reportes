import { use, useState } from 'react'
import { ReportHeader } from '../../components/report/ReportHeader'
import { ReportPage } from '../../components/report/ReportPage'
import { loadDatos } from '../../data/workbook'
import type { ExportFormat } from '../../export/types'
import { formatDate } from '../../lib/format'
import { ColumnsPanel } from './components/ColumnsPanel'
import { EstadoCuentaDialog } from './components/EstadoCuentaDialog'
import { SaldosExportDialog } from './components/SaldosExportDialog'
import { SaldosFiltersBar } from './components/SaldosFiltersBar'
import { SaldosOverview } from './components/SaldosOverview'
import { SaldosTable } from './components/SaldosTable'
import { REPORT_TITLE } from './exportSaldos'
import { SaldosProvider } from './SaldosProvider'
import { useSaldos } from './saldosContext'
import s from '../../components/report/report.module.css'

export default function SaldosPage() {
  return (
    <ReportPage title={REPORT_TITLE} loadingText="Leyendo los saldos…" errorTitle="No se pudieron cargar los saldos">
      <SaldosReport />
    </ReportPage>
  )
}

function SaldosReport() {
  const datos = use(loadDatos())
  return (
    <SaldosProvider datos={datos}>
      <SaldosContent />
    </SaldosProvider>
  )
}

function SaldosContent() {
  const { filters } = useSaldos().state
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [exportFormat, setExportFormat] = useState<ExportFormat | null>(null)
  const empresas = filters.empresas.length ? filters.empresas.join(', ') : 'todas las empresas'

  return (
    <>
      <ReportHeader
        title={REPORT_TITLE}
        subtitle={`Antigüedad de saldos y estados de cuenta al ${formatDate(filters.corte)} · ${empresas}`}
        onExport={setExportFormat}
      />
      <SaldosFiltersBar />
      <SaldosOverview />
      <SaldosTable onOpenColumns={() => setColumnsOpen(true)} />
      <p className={s.how}>
        <b>Cómo se calcula.</b> Se toman las facturas elaboradas hasta la fecha de corte ({formatDate(filters.corte)}). El
        archivo no trae abonos, así que el saldo de cada factura es su monto. <b>Saldo vencido:</b> facturas cuya fecha de
        vencimiento es anterior a la fecha de corte. <b>Días por vencer:</b> el resto se reparte según los días que faltan
        de la fecha de corte en adelante hasta su vencimiento: 0–30 (incluye las que vencen ese mismo día), 31–60, 61–90 y
        más de 90. <b>Días de atraso:</b> días entre el vencimiento y la fecha de corte de la factura más atrasada del
        grupo. La empresa “SKola” se unió con “Skola” y los clientes sin ruta aparecen como “Sin ruta”.
      </p>
      <ColumnsPanel open={columnsOpen} onClose={() => setColumnsOpen(false)} />
      <SaldosExportDialog format={exportFormat} onClose={() => setExportFormat(null)} />
      <EstadoCuentaDialog />
    </>
  )
}
