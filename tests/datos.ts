import { readFileSync } from 'node:fs'
import type { DatosReportes } from '../src/data/types'
import { readWorkbook, SOURCE_FILE } from '../src/data/workbook'

const XLSX_PATH = new URL(`../public/data/${encodeURIComponent(SOURCE_FILE)}`, import.meta.url)

/** Lee el Excel de la app como lo hace el navegador. */
export async function cargarDatos(): Promise<DatosReportes> {
  const buf = readFileSync(XLSX_PATH)
  return readWorkbook(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer)
}
