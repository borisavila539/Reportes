import type { Worksheet } from 'exceljs'

export class ExcelFormatError extends Error {}

/** Valor simple de una celda: resuelve fórmulas, texto enriquecido e hipervínculos. */
export function plain(value: unknown): unknown {
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const v = value as { result?: unknown; richText?: { text: string }[]; text?: unknown }
    if ('result' in v) return plain(v.result)
    if (v.richText) return v.richText.map((p) => p.text).join('')
    if ('text' in v) return plain(v.text)
  }
  return value
}

export const asText = (v: unknown) => (v == null ? '' : String(plain(v)).trim())

export function asNumber(v: unknown): number {
  const p = plain(v)
  const n = typeof p === 'number' ? p : Number(String(p ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

/**
 * Recorre las filas de una hoja con encabezados en la fila 1.
 * Valida que estén todas las columnas requeridas; `toItem` devuelve null para saltar una fila.
 */
export function readRows<H extends string, T>(
  sheet: Worksheet,
  required: readonly H[],
  toItem: (get: (header: H) => unknown) => T | null,
): T[] {
  const col = new Map<string, number>()
  sheet.getRow(1).eachCell((cell, n) => col.set(asText(cell.value), n))

  const missing = required.filter((h) => !col.has(h))
  if (missing.length) {
    throw new ExcelFormatError(`A la hoja "${sheet.name}" le faltan las columnas: ${missing.join(', ')}.`)
  }

  const out: T[] = []
  sheet.eachRow((row, n) => {
    if (n === 1) return
    const item = toItem((h) => plain(row.getCell(col.get(h)!).value))
    if (item) out.push(item)
  })
  return out
}
