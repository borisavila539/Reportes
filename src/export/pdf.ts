import type { jsPDF as JsPdf } from 'jspdf'
import type { CellHookData, RowInput } from 'jspdf-autotable'
import { formatNow, formatNumber } from '../lib/format'
import { EMPRESA, loadLogo } from './brand'
import { CELL_PADDING, MARGIN, PDF_LAYOUT, pageSizePt, paperById, planPdfLayout, type Orientation, type PaperId } from './paper'
import { columnGroups, hasGroups, isNumeric, tableAsText, type TableData } from './table'
import type { ExportFigure, ExportTable } from './types'

type Rgb = [number, number, number]
// Colores de la app: grafito para encabezados, verde azulado para el título y los grupos
const BRAND: Rgb = [31, 36, 41]
const TEAL: Rgb = [15, 118, 110]
const TEAL_BG: Rgb = [232, 243, 241]
const INK: Rgb = [17, 24, 39]
const MUTED: Rgb = [91, 102, 112]
const LOGO_HEIGHT = 44

/** jsPDF guarda la posición final de la última tabla aquí. */
type WithTable = JsPdf & { lastAutoTable?: { finalY: number } }

/** Genera el PDF del reporte en el tamaño y la orientación elegidos. */
export async function buildPdf(t: ExportTable, paperId: PaperId, orientation: Orientation): Promise<Blob> {
  const [{ jsPDF }, { autoTable }, logo] = await Promise.all([import('jspdf'), import('jspdf-autotable'), loadLogo()])
  const paper = paperById(paperId)
  const { width, height } = pageSizePt(paper, orientation)
  const doc: WithTable = new jsPDF({
    unit: 'pt',
    format: [width, height],
    orientation: orientation === 'horizontal' ? 'landscape' : 'portrait',
  })
  doc.setProperties({ title: `${EMPRESA} · ${t.title}`, creator: EMPRESA })
  doc.setFont('helvetica', 'normal')
  const measure = (s: string, size: number) => doc.getTextWidth(s) * (size / doc.getFontSize())

  const top = MARGIN + PDF_LAYOUT.header
  const bottom = MARGIN + PDF_LAYOUT.footer
  const margin = { left: MARGIN, right: MARGIN, top, bottom }

  /** Dibuja una tabla desde `startY`, con la letra que le quepa a lo ancho. */
  const drawTable = (b: TableData, startY: number) => {
    const text = tableAsText(b)
    const layout = planPdfLayout(text, paper, orientation, measure)
    const [labels, ...rest] = text
    const head: RowInput[] = hasGroups(b.columns)
      ? [
          columnGroups(b.columns).map((g) => ({
            content: g.label,
            colSpan: g.span,
            styles: g.label
              ? { halign: 'center', fillColor: TEAL_BG, textColor: TEAL }
              : { fillColor: [255, 255, 255] as Rgb },
          })),
          labels,
        ]
      : [labels]
    const body = b.totals ? rest.slice(0, -1) : rest
    const numeric = new Set(b.columns.flatMap((c, i) => (isNumeric(c) ? [i] : [])))
    const labelsRow = head.length - 1

    autoTable(doc, {
      head,
      body,
      foot: b.totals ? [rest[rest.length - 1]] : undefined,
      startY,
      margin,
      theme: 'striped',
      showHead: 'everyPage',
      showFoot: 'lastPage',
      styles: { font: 'helvetica', fontSize: layout.fontSize, cellPadding: CELL_PADDING, textColor: INK, overflow: 'linebreak' },
      headStyles: { fillColor: BRAND, textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [236, 239, 241], textColor: INK, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [245, 247, 248] },
      didParseCell: (data: CellHookData) => {
        // La fila de grupos usa colSpan: sus índices no coinciden con las columnas
        if (data.section === 'head' && data.row.index !== labelsRow) return
        if (numeric.has(data.column.index)) data.cell.styles.halign = 'right'
      },
    })
    return doc.lastAutoTable?.finalY ?? startY
  }

  /** Tablita de cifras sueltas bajo una sección (p. ej. la antigüedad de un estado de cuenta). */
  const drawFigures = (figures: ExportFigure[], startY: number) => {
    autoTable(doc, {
      head: [figures.map((f) => f.label)],
      body: [figures.map((f) => formatNumber(f.type, f.value))],
      startY,
      margin,
      tableWidth: 'wrap',
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: CELL_PADDING + 1, textColor: INK, halign: 'right' },
      headStyles: { fillColor: TEAL_BG, textColor: TEAL, fontStyle: 'bold' },
      bodyStyles: { fontStyle: 'bold' },
    })
    return doc.lastAutoTable?.finalY ?? startY
  }

  // Primera página: filtros y búsqueda bajo el encabezado
  let y = top + 4
  const filters = [t.summary, t.query ? `Búsqueda: "${t.query}"` : ''].filter(Boolean).join('  ·  ')
  if (filters) {
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
    const lines = (doc.splitTextToSize(filters, width - 2 * MARGIN) as string[]).slice(0, 2)
    doc.text(lines, MARGIN, y + 6)
    y += lines.length * 10 + 6
  }
  y = drawTable(t, Math.max(y, top))
  if (t.figures?.length) y = drawFigures(t.figures, y + 10)

  // Secciones: cada una con su título, en la misma página o en una nueva
  for (const sec of t.sections ?? []) {
    if (sec.newPage || y + 70 > height - bottom) {
      doc.addPage()
      y = top + 6
    } else {
      y += 22
    }
    doc.setFont('helvetica', 'bold').setFontSize(11.5).setTextColor(...INK)
    doc.text(sec.title, MARGIN, y)
    y += 6
    if (sec.subtitle) {
      doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
      doc.text(sec.subtitle, MARGIN, y + 7)
      y += 12
    }
    y = drawTable(sec, y + 4)
    if (sec.figures?.length) y = drawFigures(sec.figures, y + 10)
  }

  // Encabezado y pie en todas las páginas, una vez dibujadas las tablas
  const total = doc.getNumberOfPages()
  const generated = `Generado el ${formatNow()}`
  const logoWidth = logo ? (LOGO_HEIGHT * logo.width) / logo.height : 0
  const textX = MARGIN + (logo ? logoWidth + 12 : 0)
  const textWidth = width - MARGIN - textX - 150
  const fit = (s: string) => (doc.splitTextToSize(s, textWidth) as string[])[0] ?? ''
  for (let p = 1; p <= total; p++) {
    doc.setPage(p)
    // El logo se guarda una sola vez (alias 'logo') y comprimido; sin compresión pesa unos 250 KB
    if (logo) doc.addImage(`data:image/png;base64,${logo.base64}`, 'PNG', MARGIN, MARGIN, logoWidth, LOGO_HEIGHT, 'logo', 'MEDIUM')
    doc.setFont('helvetica', 'bold').setFontSize(17).setTextColor(...INK)
    doc.text(EMPRESA, textX, MARGIN + 15)
    doc.setFontSize(11.5).setTextColor(...TEAL)
    doc.text(fit(t.title), textX, MARGIN + 30)
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...MUTED)
    doc.text(fit(t.subtitle), textX, MARGIN + 42)
    doc.setFontSize(7.5)
    doc.text(generated, width - MARGIN, MARGIN + 8, { align: 'right' })
    if (t.source) doc.text(`Fuente: ${t.source}`, width - MARGIN, MARGIN + 18, { align: 'right' })
    doc.setDrawColor(...BRAND).setLineWidth(1.5)
    doc.line(MARGIN, MARGIN + 50, width - MARGIN, MARGIN + 50)

    doc.setFontSize(8).setTextColor(...MUTED)
    doc.text(`${EMPRESA}  ·  ${t.title}`, MARGIN, height - MARGIN + 4)
    doc.text(`Página ${p} de ${total}`, width - MARGIN, height - MARGIN + 4, { align: 'right' })
  }

  return doc.output('blob')
}
