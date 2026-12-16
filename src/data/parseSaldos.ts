import type { Worksheet } from 'exceljs'
import { excelDateToIso } from '../lib/dates'
import { normalize } from '../lib/text'
import { asNumber, asText, ExcelFormatError, plain } from './sheet'
import type { FacturaSaldo } from './types'

/** Encabezados de la tabla (se comparan sin tildes, mayúsculas ni espacios de más). */
const HEADERS = {
  codCliente: 'codigo de cliente',
  cliente: 'nombre de cliente',
  factura: 'factura #',
  monto: 'monto',
  elaboracion: 'fecha elaboracion',
  vencimiento: 'fecha vencimiento',
  vendedor: 'vendedor',
  ruta: 'ruta',
  empresa: 'empresa',
} as const
type Campo = keyof typeof HEADERS

export const SIN_RUTA = 'Sin ruta'

const clave = (v: unknown) => normalize(asText(v).replace(/\s+/g, ' '))
const limpio = (v: unknown) => asText(v).replace(/\s+/g, ' ')

/**
 * Lee la hoja "reporte saldos". La tabla no empieza en la fila 1: arriba trae el enunciado,
 * así que se busca la fila de encabezados. Las celdas combinadas (un cliente con varias
 * facturas) repiten su valor en cada fila.
 */
export function parseSaldosSheet(sheet: Worksheet): FacturaSaldo[] {
  let headerRow = 0
  const col = new Map<Campo, number>()
  sheet.eachRow((row, n) => {
    if (headerRow) return
    const found = new Map<string, number>()
    row.eachCell((cell, c) => found.set(clave(cell.value), c))
    if (!found.has(HEADERS.codCliente)) return
    headerRow = n
    for (const [campo, header] of Object.entries(HEADERS) as [Campo, string][]) {
      const c = found.get(header)
      if (c) col.set(campo, c)
    }
  })
  const faltan = (Object.keys(HEADERS) as Campo[]).filter((k) => !col.has(k))
  if (!headerRow || faltan.length) {
    throw new ExcelFormatError(
      `A la hoja "${sheet.name}" le faltan las columnas: ${faltan.map((k) => HEADERS[k]).join(', ') || 'toda la tabla'}.`,
    )
  }

  const filas: FacturaSaldo[] = []
  for (let n = headerRow + 1; n <= sheet.rowCount; n++) {
    const row = sheet.getRow(n)
    const get = (k: Campo) => plain(row.getCell(col.get(k)!).value)
    const factura = limpio(get('factura'))
    const elaboracion = excelDateToIso(get('elaboracion'))
    const vencimiento = excelDateToIso(get('vencimiento'))
    if (!factura || !elaboracion || !vencimiento) continue // fila vacía o incompleta
    filas.push({
      codCliente: limpio(get('codCliente')),
      cliente: limpio(get('cliente')),
      factura,
      monto: asNumber(get('monto')),
      elaboracion,
      vencimiento,
      vendedor: limpio(get('vendedor')),
      ruta: limpio(get('ruta')) || SIN_RUTA,
      empresa: limpio(get('empresa')),
    })
  }
  return unificarEmpresas(filas)
}

/**
 * Una misma empresa escrita con distintas mayúsculas ("Skola" y "SKola") queda con la
 * forma que más se repite, para que no aparezca dos veces en filtros y totales.
 */
function unificarEmpresas(filas: FacturaSaldo[]): FacturaSaldo[] {
  const formas = new Map<string, Map<string, number>>()
  for (const f of filas) {
    const k = f.empresa.toLowerCase()
    const m = formas.get(k) ?? new Map<string, number>()
    m.set(f.empresa, (m.get(f.empresa) ?? 0) + 1)
    formas.set(k, m)
  }
  const elegida = new Map([...formas].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1])[0][0]]))
  return filas.map((f) => ({ ...f, empresa: elegida.get(f.empresa.toLowerCase()) ?? f.empresa }))
}
