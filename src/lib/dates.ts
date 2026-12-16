const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Fecha de calendario de una celda de Excel como "YYYY-MM-DD".
 * ExcelJS convierte el número de serie de Excel en un Date a medianoche UTC,
 * así que se leen las partes UTC para no correr el día por la zona horaria.
 */
export function excelDateToIso(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Número de serie sin formato de fecha: días desde 1899-12-30
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000)
    return excelDateToIso(d)
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  return null
}

/** Último día del mes "YYYY-MM" como "YYYY-MM-DD". */
export function lastDayOfMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m, 0))
  return `${ym}-${pad(d.getUTCDate())}`
}

/** Fecha local de hoy como "YYYY-MM-DD" (sin toISOString, que usa UTC). */
export function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Días entre dos fechas "YYYY-MM-DD" (b − a). */
export function daysBetween(a: string, b: string): number {
  const utc = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
  return Math.round((utc(b) - utc(a)) / 86_400_000)
}
