import type { Announcements, ScreenReaderInstructions } from '@dnd-kit/core'
import { COLUMN_BY_KEY, fullLabel, type ColumnKey } from '../columns'

const label = (id: unknown) => {
  const col = COLUMN_BY_KEY.get(id as ColumnKey)
  return col ? fullLabel(col) : String(id)
}

/** Mensajes en español para lectores de pantalla al reordenar columnas. */
export const columnAnnouncements: Announcements = {
  onDragStart: ({ active }) => `Tomaste la columna ${label(active.id)}.`,
  onDragOver: ({ active, over }) =>
    over ? `La columna ${label(active.id)} está sobre ${label(over.id)}.` : `La columna ${label(active.id)} está fuera de la lista.`,
  onDragEnd: ({ active, over }) =>
    over ? `Soltaste la columna ${label(active.id)} en el lugar de ${label(over.id)}.` : `Soltaste la columna ${label(active.id)}.`,
  onDragCancel: ({ active }) => `Se canceló. La columna ${label(active.id)} volvió a su lugar.`,
}

export const columnInstructions: ScreenReaderInstructions = {
  draggable:
    'Para mover la columna, presiona espacio. Usa las flechas arriba y abajo para cambiarla de lugar, espacio para soltarla o Escape para cancelar.',
}
