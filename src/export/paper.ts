export type PaperId = 'carta' | 'oficio' | 'legal' | 'a4' | 'tabloide'
export type Orientation = 'vertical' | 'horizontal'

export interface Paper {
  id: PaperId
  label: string
  /** Medidas en pulgadas, en vertical. */
  widthIn: number
  heightIn: number
}

export const PAPERS: readonly Paper[] = [
  { id: 'carta', label: 'Carta', widthIn: 8.5, heightIn: 11 },
  { id: 'oficio', label: 'Oficio', widthIn: 8.5, heightIn: 13 },
  { id: 'legal', label: 'Legal', widthIn: 8.5, heightIn: 14 },
  { id: 'a4', label: 'A4', widthIn: 8.27, heightIn: 11.69 },
  { id: 'tabloide', label: 'Tabloide', widthIn: 11, heightIn: 17 },
]

export const paperById = (id: PaperId) => PAPERS.find((p) => p.id === id) ?? PAPERS[0]

/* Medidas del PDF en puntos (72 por pulgada) */
export const MARGIN = 36
export const CELL_PADDING = 3
export const BASE_FONT = 8.5
export const MIN_FONT = 5.5
/** Encabezado de cada página: logo, empresa, título y subtítulo, con su línea inferior. */
const PAGE_HEADER = 60
/** Línea de filtros, solo en la primera página. */
const FILTERS = 22
const FOOTER = 16

export function pageSizePt(paper: Paper, orientation: Orientation) {
  const w = paper.widthIn * 72
  const h = paper.heightIn * 72
  return orientation === 'horizontal' ? { width: h, height: w } : { width: w, height: h }
}

/** Ancho de un texto en puntos para un tamaño de letra. */
export type MeasureText = (text: string, fontSize: number) => number

/** Aproximación para Helvetica, útil para la vista previa sin cargar jsPDF. */
export const approxMeasure: MeasureText = (text, fontSize) => text.length * fontSize * 0.53

export interface PdfLayout {
  fontSize: number
  /** Hubo que reducir la letra para que cupieran las columnas. */
  reduced: boolean
  /** Ni con la letra mínima caben: algunas celdas se partirán en dos líneas. */
  wraps: boolean
  pages: number
}

/** Filas de una sección que sigue a la tabla principal. */
export interface SectionSize {
  rows: number
  newPage?: boolean
}

/**
 * Elige el tamaño de letra para que todas las columnas quepan a lo ancho
 * y estima cuántas páginas tendrá el PDF.
 * `table` son las filas en texto: encabezado, cuerpo y (si hay) totales.
 */
export function planPdfLayout(
  table: readonly (readonly string[])[],
  paper: Paper,
  orientation: Orientation,
  measure: MeasureText = approxMeasure,
  sections: readonly SectionSize[] = [],
): PdfLayout {
  const { width, height } = pageSizePt(paper, orientation)
  const cols = table[0]?.length ?? 0
  const padding = cols * CELL_PADDING * 2
  const available = width - 2 * MARGIN - padding

  let natural = 0
  for (let c = 0; c < cols; c++) {
    let max = 0
    for (const row of table) max = Math.max(max, measure(row[c] ?? '', BASE_FONT))
    natural += max
  }

  const fontSize = natural <= available ? BASE_FONT : Math.max(MIN_FONT, (BASE_FONT * available) / natural)
  const rowHeight = fontSize * 1.2 + CELL_PADDING * 2
  const bodyRows = Math.max(0, table.length - 1)
  const firstPage = Math.max(1, Math.floor((height - 2 * MARGIN - PAGE_HEADER - FILTERS - FOOTER) / rowHeight) - 1)
  const otherPages = Math.max(1, Math.floor((height - 2 * MARGIN - PAGE_HEADER - FOOTER) / rowHeight) - 1)

  // Llena las páginas fila por fila; cada sección suma su título, encabezado y separación
  let pages = 1
  let left = firstPage
  const place = (n: number) => {
    while (n > left) {
      n -= left
      pages++
      left = otherPages
    }
    left -= n
  }
  place(bodyRows)
  for (const sec of sections) {
    if (sec.newPage) {
      pages++
      left = otherPages
    }
    place(sec.rows + 4)
  }

  return {
    fontSize: Math.round(fontSize * 10) / 10,
    reduced: fontSize < BASE_FONT,
    wraps: (natural * MIN_FONT) / BASE_FONT > available,
    pages,
  }
}

export const PDF_LAYOUT = { header: PAGE_HEADER, filters: FILTERS, footer: FOOTER }
