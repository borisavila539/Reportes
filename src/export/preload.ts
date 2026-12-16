import type { ExportFormat } from './types'

/** Adelanta la descarga del generador, p. ej. al pasar el puntero por el botón. */
export function preloadExporter(format: ExportFormat) {
  void (format === 'pdf' ? import('./pdf') : import('./excel'))
}
