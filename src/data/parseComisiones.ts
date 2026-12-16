import type { Worksheet } from 'exceljs'
import { excelDateToIso } from '../lib/dates'
import { normalize } from '../lib/text'
import { asNumber, asText, ExcelFormatError, plain } from './sheet'
import type { FacturaComision, LineaFactura } from './types'

/** Columnas de las líneas de producto, por su encabezado normalizado. */
const LINE_HEADERS = {
  pctComision: '% comision',
  codigo: 'codigo interno',
  descripcion: 'descripcion',
  cantidad: 'cant.',
  precioUnitario: 'p. unitario',
  impuesto: '%',
} as const
type LineCampo = keyof typeof LINE_HEADERS

const TOTALES = { subtotal: 'subtotal', exento: 'exento', gravado: 'gravado', isv: 'isv', total: 'total' } as const

const clave = (v: unknown) => normalize(asText(v).replace(/\s+/g, ' '))

/** "BAZAR CANTON" → "Bazar Canton" (el Excel trae los nombres en mayúsculas). */
const nombre = (s: string) =>
  s
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase())

const condicionDe = (s: string) => {
  const k = normalize(s)
  if (k.startsWith('contado')) return 'Contado'
  if (k.startsWith('credito')) return 'Crédito'
  return nombre(s)
}

/** "17/11/2026" → "2026-11-17" */
const ddmmyyyy = (d: string, m: string, y: string) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`

interface Borrador extends Omit<FacturaComision, 'elaboracion' | 'vencimiento'> {
  elaboracion: string | null
  vencimiento: string | null
  fila: number
}

/**
 * Lee la hoja "reporte de comisiones". No es una tabla: trae cada factura impresa, con
 * un bloque de datos (CLIENTE, VENDEDOR, FACTURA #, fechas, CONDICION), sus líneas de
 * producto con el % de comisión de cada una y los totales (Subtotal, Exento, Gravado, ISV,
 * TOTAL). La nota "PAGADA EL dd/mm/yyyy" indica cuándo se pagó una factura de crédito.
 */
export function parseComisionesSheet(sheet: Worksheet): FacturaComision[] {
  const borradores: Borrador[] = []
  let actual: Borrador | null = null
  let lineCols: Map<LineCampo, number> | null = null

  sheet.eachRow((row, n) => {
    const celdas: { col: number; value: unknown; text: string }[] = []
    row.eachCell((cell, col) => {
      const value = plain(cell.value)
      celdas.push({ col, value, text: typeof value === 'string' ? value.trim() : '' })
    })
    const texto = celdas.map((c) => c.text).filter(Boolean).join(' | ')
    const fechaDeLaFila = () => excelDateToIso(celdas.find((c) => c.value instanceof Date)?.value)
    const match = (re: RegExp) => texto.match(re)

    const cliente = match(/CLIENTE:\s*([^|]+)/i)
    if (cliente) {
      actual = {
        fila: n,
        numero: '',
        cliente: nombre(cliente[1]),
        vendedor: '',
        condicion: '',
        elaboracion: null,
        vencimiento: null,
        pagadaEl: null,
        lineas: [],
        subtotal: 0,
        exento: 0,
        gravado: 0,
        isv: 0,
        total: 0,
      }
      borradores.push(actual)
      lineCols = null
    }
    const f = actual as Borrador | null
    if (!f) return

    const vendedor = match(/VENDEDOR:\s*([^|]+)/i)
    if (vendedor) f.vendedor = nombre(vendedor[1])
    const numero = match(/FACTURA\s*#\s*(\d+)/i)
    if (numero) f.numero = numero[1]
    if (/FECHA ELABORACI[OÓ]N/i.test(texto)) f.elaboracion = fechaDeLaFila()
    if (/FECHA VENCIMIENTO/i.test(texto)) f.vencimiento = fechaDeLaFila()
    const condicion = match(/CONDICI[OÓ]N:\s*([^|]+)/i)
    if (condicion) f.condicion = condicionDe(condicion[1])
    const pagada = match(/PAGADA EL\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/i)
    if (pagada) f.pagadaEl = ddmmyyyy(pagada[1], pagada[2], pagada[3])

    // Encabezado de las líneas de producto
    if (celdas.some((c) => clave(c.value) === LINE_HEADERS.pctComision)) {
      lineCols = new Map()
      for (const c of celdas) {
        const campo = (Object.keys(LINE_HEADERS) as LineCampo[]).find((k) => LINE_HEADERS[k] === clave(c.value))
        if (campo) lineCols.set(campo, c.col)
      }
      return
    }

    // Totales al pie: la etiqueta en una celda y el monto en la de la derecha
    for (const c of celdas) {
      const campo = (Object.keys(TOTALES) as (keyof typeof TOTALES)[]).find((k) => TOTALES[k] === clave(c.value))
      if (!campo) continue
      f[campo] = asNumber(plain(row.getCell(c.col + 1).value))
      lineCols = null // después de los totales ya no hay líneas
    }

    // Línea de producto: % de comisión y cantidad numéricos
    if (lineCols) {
      const get = (k: LineCampo) => (lineCols!.has(k) ? plain(row.getCell(lineCols!.get(k)!).value) : null)
      const pct = get('pctComision')
      const cantidad = get('cantidad')
      if (typeof pct === 'number' && typeof cantidad === 'number') {
        const linea: LineaFactura = {
          pctComision: pct,
          codigo: asText(get('codigo')),
          descripcion: asText(get('descripcion')).replace(/\s+/g, ' '),
          cantidad,
          precioUnitario: asNumber(get('precioUnitario')),
          impuesto: asText(get('impuesto')).toUpperCase(),
        }
        f.lineas.push(linea)
      }
    }
  })

  if (!borradores.length) {
    throw new ExcelFormatError(`La hoja "${sheet.name}" no tiene facturas (no se encontró ningún "CLIENTE:").`)
  }
  return borradores.map((b) => {
    const falta = [
      !b.numero && 'FACTURA #',
      !b.vendedor && 'VENDEDOR',
      !b.condicion && 'CONDICION',
      !b.elaboracion && 'FECHA ELABORACION',
      !b.vencimiento && 'FECHA VENCIMIENTO',
      !b.lineas.length && 'líneas de producto',
    ].filter(Boolean)
    if (falta.length) {
      throw new ExcelFormatError(
        `En la hoja "${sheet.name}", la factura que empieza en la fila ${b.fila} no tiene: ${falta.join(', ')}.`,
      )
    }
    return {
      numero: b.numero,
      cliente: b.cliente,
      vendedor: b.vendedor,
      condicion: b.condicion,
      elaboracion: b.elaboracion!,
      vencimiento: b.vencimiento!,
      pagadaEl: b.pagadaEl,
      lineas: b.lineas,
      subtotal: b.subtotal,
      exento: b.exento,
      gravado: b.gravado,
      isv: b.isv,
      total: b.total,
    }
  })
}
