import type { Workbook, Worksheet } from 'exceljs'
import { parseComisionesSheet } from './parseComisiones'
import { parseSaldosSheet } from './parseSaldos'
import { ExcelFormatError } from './sheet'
import type { DatosReportes } from './types'

export const SOURCE_FILE = "DATOS PARA REPORTE DE SALDOS.xlsx"
const SOURCE_URL = `${import.meta.env.BASE_URL}data/${encodeURIComponent(SOURCE_FILE)}`

/** Hoja por nombre; si falta, un error que dice cuál. */
export function hoja(wb: Workbook, name: string, fileName = SOURCE_FILE): Worksheet {
  const ws = wb.getWorksheet(name)
  if (!ws) throw new ExcelFormatError(`El archivo ${fileName} no tiene la hoja "${name}".`)
  return ws
}

/** Lee el libro de Excel (ArrayBuffer) y devuelve los datos de los reportes. */
export async function readWorkbook(buffer: ArrayBuffer, fileName = SOURCE_FILE): Promise<DatosReportes> {
  // ExcelJS es pesado: se carga solo cuando hace falta leer o escribir un libro
  const excel = await import('exceljs')
  const wb = new excel.Workbook()
  await wb.xlsx.load(buffer)
  return {
    fileName,
    hojas: wb.worksheets.map((ws) => ws.name),
    saldos: parseSaldosSheet(hoja(wb, 'reporte saldos', fileName)),
    facturas: parseComisionesSheet(hoja(wb, 'reporte de comisiones', fileName)),
  }
}

let cache: Promise<DatosReportes> | null = null

/**
 * Promesa compartida de los datos (se descarga y se lee una sola vez).
 * Si falla, se olvida para que "Reintentar" vuelva a pedir el archivo.
 */
export function loadDatos(): Promise<DatosReportes> {
  cache ??= fetch(SOURCE_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`No se pudo descargar ${SOURCE_FILE} (HTTP ${res.status}).`)
      return res.arrayBuffer()
    })
    .then((buffer) => readWorkbook(buffer))
    .catch((err: unknown) => {
      cache = null
      throw err
    })
  return cache
}

/** Empieza a descargar los datos antes de que la página los pida. */
export const preloadDatos = () => void loadDatos().catch(() => {})
