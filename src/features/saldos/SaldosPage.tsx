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
      <ColumnsPanel open={columnsOpen} onClose={() => setColumnsOpen(false)} />
      <SaldosExportDialog format={exportFormat} onClose={() => setExportFormat(null)} />
      <EstadoCuentaDialog />
    </>
  )
}
