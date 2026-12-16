import type { NumberFormat } from '../lib/format'
import type { Orientation, PaperId } from './paper'

export type ExportFormat = 'excel' | 'pdf'

/** 'date' recibe "YYYY-MM-DD"; los formatos numéricos reciben números. */
export type ExportCellType = 'text' | 'date' | NumberFormat

export interface ExportColumn {
  label: string
  type: ExportCellType
  /** Encabezado agrupado sobre varias columnas seguidas, p. ej. "Días vencidos" */
  group?: string
  /** Cómo se muestran los ceros en una columna numérica, p. ej. "–" */
  zero?: string
}

export type ExportValue = string | number

/** Cifra suelta que se muestra en una tablita bajo una sección, p. ej. la antigüedad de un estado de cuenta. */
export interface ExportFigure {
  label: string
  value: number
  type: NumberFormat
}

/** Tabla adicional después de la principal: un estado de cuenta, otra vista del reporte. */
export interface ExportSection {
  title: string
  /** Línea bajo el título de la sección */
  subtitle?: string
  columns: ExportColumn[]
  rows: ExportValue[][]
  totals: ExportValue[] | null
  figures?: ExportFigure[]
  /** Excel: va en una hoja aparte con este nombre; sin él, debajo de la tabla anterior */
  sheet?: string
  /** PDF: empieza en una página nueva */
  newPage?: boolean
}

/** Tabla lista para exportar: la arma cada reporte y la usan los generadores de Excel y PDF. */
export interface ExportTable {
  title: string
  /** Línea bajo el título, p. ej. "Del 01/07/2026 al 30/11/2026" */
  subtitle: string
  /** Resumen de filtros en una línea, para el encabezado del PDF */
  summary: string
  /** Filtros uno por uno, para la hoja "Filtros aplicados" del Excel */
  filtros: [string, string][]
  query: string
  /** Nombre del archivo sin extensión */
  fileName: string
  /** Archivo de origen de los datos, p. ej. el Excel cargado */
  source?: string
  /** Nombre de la hoja de Excel de la tabla principal; por omisión, el título */
  sheet?: string
  columns: ExportColumn[]
  rows: ExportValue[][]
  /** Fila de totales, o null si no se incluye */
  totals: ExportValue[] | null
  /** Cifras bajo la tabla principal */
  figures?: ExportFigure[]
  /** Tablas que siguen a la principal */
  sections?: ExportSection[]
  /** Cómo se cuentan las filas en el diálogo, p. ej. ["cliente", "clientes"] */
  unit?: [string, string]
}

/** Opciones comunes del diálogo de descarga. */
export interface ExportOptions {
  format: ExportFormat
  /** false = sin los filtros ni la búsqueda de la pantalla */
  applyFilters: boolean
  includeTotals: boolean
  paper: PaperId
  orientation: Orientation
}

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  format: 'excel',
  applyFilters: true,
  includeTotals: true,
  paper: 'carta',
  orientation: 'horizontal',
}
