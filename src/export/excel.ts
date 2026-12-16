import type { Cell, Workbook, Worksheet } from 'exceljs'
import { formatNow, type NumberFormat } from '../lib/format'
import { EMPRESA, loadLogo, type Logo } from './brand'
import { columnGroups, hasGroups, isNumeric, type TableData } from './table'
import type { ExportColumn, ExportFigure, ExportTable, ExportValue } from './types'

const NUM_FMT: Record<NumberFormat, string> = {
  currency: '"L" #,##0.00',
  integer: '#,##0',
  percent: '0.00%',
}

// Colores de la app: grafito para encabezados, verde azulado para el título y los grupos
const BRAND = 'FF1F2429'
const TEAL = 'FF0F766E'
const TEAL_BG = 'FFE8F3F1'
const MUTED = 'FF5B6670'
const LINE = 'FFE2E6E9'
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** Filas 1 a 4: empresa, título, subtítulo y filtros. La 5 queda para el encabezado agrupado. */
const BRAND_ROWS = 4
const FIRST_TABLE_ROW = BRAND_ROWS + 2
/** Alto del logo en píxeles; el ancho sale de su proporción. */
const LOGO_HEIGHT = 64

/** "2026-07-01" -> Date a medianoche UTC, que ExcelJS guarda como esa fecha exacta. */
const isoToExcelDate = (iso: string) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)))

/** Escribe un valor con el formato de su columna. Los montos van redondeados a centavos. */
function setCell(cell: Cell, col: ExportColumn, value: ExportValue) {
  if (value === '' || value == null) return
  if (col.type === 'date') {
    cell.value = isoToExcelDate(String(value))
    cell.numFmt = 'dd/mm/yyyy'
  } else if (col.type !== 'text' && typeof value === 'number') {
    cell.value = col.type === 'currency' ? Math.round(value * 100) / 100 : value
    const fmt = NUM_FMT[col.type]
    // Formato de tres secciones (positivo;negativo;cero) para mostrar los ceros como en pantalla
    cell.numFmt = col.zero === undefined ? fmt : `${fmt};-${fmt};"${col.zero}"`
  } else {
    cell.value = String(value)
  }
}

/** Una tabla dentro de una hoja: la principal o una sección. */
interface Block extends TableData {
  title?: string
  subtitle?: string
  figures?: ExportFigure[]
}

/** Nombre válido y único para una hoja: sin []:*?/\ y de 31 caracteres como máximo. */
function sheetName(wb: Workbook, wanted: string) {
  const base = wanted.replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'Hoja'
  let name = base
  for (let n = 2; wb.getWorksheet(name); n++) name = `${base.slice(0, 27)} (${n})`
  return name
}

/** Ancho de cada columna según el contenido de todas las tablas de la hoja. */
function columnWidths(blocks: Block[]) {
  const widths: number[] = []
  for (const b of blocks) {
    b.columns.forEach((c, i) => {
      let width = Math.max(widths[i] ?? 0, c.label.length + 4)
      for (const values of [...b.rows, ...(b.totals ? [b.totals] : [])]) {
        const v = values[i]
        const len = typeof v === 'number' ? Math.round(v).toString().length + 6 : String(v ?? '').length
        if (len + 2 > width) width = len + 2
      }
      widths[i] = Math.min(width, 48)
    })
    b.figures?.forEach((f, i) => {
      widths[i] = Math.min(Math.max(widths[i] ?? 0, f.label.length + 3, 16), 48)
    })
  }
  return widths
}

/** Encabezado de marca: logo arriba a la izquierda y el texto en la primera columna libre a su derecha. */
function writeBrand(ws: Worksheet, logoId: number | null, logo: Logo | null, widths: number[], lines: [string, string, string, string]) {
  let textCol = 1
  if (logo && logoId !== null) {
    const logoWidth = Math.round((LOGO_HEIGHT * logo.width) / logo.height)
    ws.addImage(logoId, { tl: { col: 0.1, row: 0.15 }, ext: { width: logoWidth, height: LOGO_HEIGHT }, editAs: 'oneCell' })
    // Ancho de columna de Excel en caracteres -> píxeles, aproximado
    let px = 0
    while (px < logoWidth + 12) {
      px += (widths[textCol - 1] ?? 8.43) * 7 + 5
      textCol++
    }
  }
  const [empresa, title, subtitle, summary] = lines
  const styles = [
    { value: empresa, font: { bold: true, size: 16, color: { argb: BRAND } }, height: 24 },
    { value: title, font: { bold: true, size: 13, color: { argb: TEAL } }, height: 19 },
    { value: subtitle, font: { size: 10, color: { argb: MUTED } }, height: 15 },
    { value: summary, font: { size: 9, color: { argb: MUTED } }, height: 15 },
  ]
  styles.forEach((st, r) => {
    const cell = ws.getCell(r + 1, textCol)
    cell.value = st.value
    cell.font = st.font
    ws.getRow(r + 1).height = st.height
  })
}

/** Escribe una tabla desde la fila `start` y devuelve la siguiente fila libre. */
function writeBlock(ws: Worksheet, start: number, b: Block): { next: number; header: number; last: number } {
  let row = start
  if (b.title) {
    const cell = ws.getCell(row, 1)
    cell.value = b.title
    cell.font = { bold: true, size: 12, color: { argb: BRAND } }
    row++
  }
  if (b.subtitle) {
    const cell = ws.getCell(row, 1)
    cell.value = b.subtitle
    cell.font = { size: 9, color: { argb: MUTED } }
    row++
  }

  // Encabezado agrupado, si alguna columna tiene grupo
  if (hasGroups(b.columns)) {
    for (const g of columnGroups(b.columns)) {
      if (!g.label) continue
      if (g.span > 1) ws.mergeCells(row, g.start + 1, row, g.start + g.span)
      const cell = ws.getCell(row, g.start + 1)
      cell.value = g.label
      cell.font = { bold: true, color: { argb: TEAL } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TEAL_BG } }
      cell.alignment = { horizontal: 'center' }
    }
    row++
  }

  // Encabezado
  const header = row
  const headRow = ws.getRow(header)
  b.columns.forEach((c, i) => {
    const cell = headRow.getCell(i + 1)
    cell.value = c.label
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } }
    cell.alignment = { vertical: 'middle', horizontal: isNumeric(c) ? 'right' : 'left' }
  })
  headRow.height = 22
  row++

  // Filas
  for (const values of b.rows) {
    const r = ws.getRow(row++)
    b.columns.forEach((c, i) => {
      const cell = r.getCell(i + 1)
      setCell(cell, c, values[i])
      cell.border = { bottom: { style: 'thin', color: { argb: LINE } } }
    })
  }
  const last = row - 1

  // Totales
  if (b.totals && b.rows.length) {
    const r = ws.getRow(row++)
    b.columns.forEach((c, i) => {
      const cell = r.getCell(i + 1)
      setCell(cell, c, b.totals![i])
      cell.font = { bold: true }
      cell.border = { top: { style: 'medium', color: { argb: BRAND } } }
    })
  }

  // Cifras sueltas: una fila de etiquetas y otra de valores
  if (b.figures?.length) {
    row++
    const labels = ws.getRow(row++)
    const values = ws.getRow(row++)
    b.figures.forEach((f, i) => {
      const l = labels.getCell(i + 1)
      l.value = f.label
      l.font = { bold: true, color: { argb: TEAL } }
      l.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TEAL_BG } }
      l.alignment = { horizontal: 'right' }
      const v = values.getCell(i + 1)
      setCell(v, { label: f.label, type: f.type }, f.value)
      v.font = { bold: true }
    })
  }
  return { next: row + 1, header, last }
}

/** Genera el .xlsx: hoja con la tabla del reporte, secciones y hoja con los filtros aplicados. */
export async function buildExcel(t: ExportTable): Promise<Blob> {
  const [{ Workbook }, logo] = await Promise.all([import('exceljs'), loadLogo()])
  const wb = new Workbook()
  wb.creator = EMPRESA
  wb.created = new Date()
  const logoId = logo ? wb.addImage({ base64: logo.base64, extension: 'png' }) : null
  const generated = `Generado el ${formatNow()}`
  const summary = [t.summary, t.query ? `Búsqueda: "${t.query}"` : ''].filter(Boolean).join('  ·  ')

  // Hojas: la principal con las secciones que no piden hoja propia, luego una por sección con hoja
  // La tabla principal no repite título ni subtítulo: ya están en el encabezado de la hoja
  const main: Block[] = [{ ...t, title: undefined, subtitle: undefined }, ...(t.sections ?? []).filter((s) => !s.sheet)]
  const sheets: { name: string; title: string; subtitle: string; blocks: Block[] }[] = [
    { name: t.sheet ?? t.title, title: t.title, subtitle: t.subtitle, blocks: main },
    ...(t.sections ?? [])
      .filter((s) => s.sheet)
      .map((s) => ({ name: s.sheet!, title: `${t.title} · ${s.title}`, subtitle: s.subtitle ?? t.subtitle, blocks: [{ ...s, title: undefined, subtitle: undefined }] })),
  ]

  sheets.forEach((sh, n) => {
    const alone = sh.blocks.length === 1
    const ws = wb.addWorksheet(sheetName(wb, sh.name), {
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    })
    const widths = columnWidths(sh.blocks)
    widths.forEach((w, i) => (ws.getColumn(i + 1).width = w))
    writeBrand(ws, logoId, logo, widths, [EMPRESA, sh.title, `${sh.subtitle}  ·  ${generated}`, summary])

    let row = FIRST_TABLE_ROW - (hasGroups(sh.blocks[0].columns) ? 1 : 0)
    sh.blocks.forEach((b, i) => {
      const { next, header, last } = writeBlock(ws, row, b)
      // La tabla principal lleva el filtro de Excel; si va sola, también los encabezados fijos
      if (i === 0 && n === 0 && b.rows.length) {
        ws.autoFilter = { from: { row: header, column: 1 }, to: { row: last, column: b.columns.length } }
      }
      if (i === 0 && alone) ws.views = [{ state: 'frozen', ySplit: header }]
      row = next
    })
  })

  // Hoja con los filtros, para saber de dónde salen los números
  const fs = wb.addWorksheet('Filtros aplicados')
  fs.columns = [{ width: 22 }, { width: 70 }]
  fs.addRow(['Empresa', EMPRESA]).font = { bold: true }
  fs.addRow(['Reporte', t.title])
  fs.addRow([])
  fs.addRow(['Filtro', 'Valor']).font = { bold: true }
  for (const [k, v] of t.filtros) fs.addRow([k, v])
  fs.addRow(['Búsqueda', t.query || '(ninguna)'])
  fs.addRow(['Columnas', t.columns.map((c) => c.label).join(', ')])
  fs.addRow(['Filas', t.rows.length])
  if (t.source) fs.addRow(['Fuente', t.source])
  fs.addRow(['Generado', formatNow()])

  const buffer = await wb.xlsx.writeBuffer()
  return new Blob([buffer as ArrayBuffer], { type: XLSX_TYPE })
}
