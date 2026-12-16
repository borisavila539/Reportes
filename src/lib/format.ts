const currency = new Intl.NumberFormat('es-HN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const integer = new Intl.NumberFormat('es-HN', { maximumFractionDigits: 0 })
const percent = new Intl.NumberFormat('es-HN', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTHS_LONG = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

/** Lempiras: "L 1,234.50" */
export const formatCurrency = (n: number) => `L ${currency.format(n)}`
export const formatInteger = (n: number) => integer.format(n)
export const formatPercent = (n: number) => percent.format(n)

/** "2026-07-01" -> "01/07/2026" */
export const formatDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

/** "2026-07" -> "jul 2026" */
export const formatMonthShort = (ym: string) => `${MONTHS_SHORT[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`

/** "2026-07" -> "Julio 2026" */
export const formatMonthLong = (ym: string) => `${MONTHS_LONG[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`

/** Fecha y hora local del equipo, para pies de reporte. */
export const formatNow = () =>
  new Intl.DateTimeFormat('es-HN', { dateStyle: 'long', timeStyle: 'short' }).format(new Date())

export type NumberFormat = 'currency' | 'integer' | 'percent'

const NUMBER_FORMATTERS: Record<NumberFormat, (n: number) => string> = {
  currency: formatCurrency,
  integer: formatInteger,
  percent: formatPercent,
}
export const formatNumber = (format: NumberFormat, n: number) => NUMBER_FORMATTERS[format](n)
