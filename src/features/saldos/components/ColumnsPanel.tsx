import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Dialog } from '../../../components/Dialog'
import { ArrowDownIcon, ArrowUpIcon, GripIcon } from '../../../components/icons'
import { COLUMN_BY_KEY, COLUMNS, fullLabel, type ColumnKey } from '../columns'
import { useSaldos } from '../saldosContext'
import { columnAnnouncements, columnInstructions } from './dndAnnouncements'
import s from './ColumnsPanel.module.css'

const A11Y = { announcements: columnAnnouncements, screenReaderInstructions: columnInstructions }

/** Panel para elegir qué columnas se ven y en qué orden. */
export function ColumnsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, actions } = useSaldos()
  const visible = state.vista.columns
  const hidden = COLUMNS.filter((c) => !visible.includes(c.key))

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      actions.moveColumn(visible.indexOf(active.id as ColumnKey), visible.indexOf(over.id as ColumnKey))
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Columnas"
      placement="side"
      footer={
        <>
          <button type="button" className="btn" onClick={actions.resetVista}>
            Restablecer vista
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Listo
          </button>
        </>
      }
    >
      <h3 className={s.heading}>Visibles, en este orden</h3>
      <p className={s.help}>Arrástralas desde los puntos de la izquierda o usa las flechas. Las de texto agrupan las filas; las numéricas suman, cuentan, se calculan o toman el máximo.</p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={A11Y}>
        <SortableContext items={visible} strategy={verticalListSortingStrategy}>
          <ol className={s.list}>
            {visible.map((key, i) => (
              <VisibleColumn
                key={key}
                columnKey={key}
                index={i}
                count={visible.length}
                onMove={actions.moveColumn}
                onHide={actions.hideColumn}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      <h3 className={s.heading}>Agregar columnas</h3>
      {hidden.length ? (
        <div className={s.available}>
          {hidden.map((c) => (
            <label className="check" key={c.key}>
              <input type="checkbox" checked={false} onChange={() => actions.showColumn(c.key)} />
              {fullLabel(c)}
            </label>
          ))}
        </div>
      ) : (
        <p className={s.help}>Ya están todas visibles.</p>
      )}
    </Dialog>
  )
}

interface VisibleColumnProps {
  columnKey: ColumnKey
  index: number
  count: number
  onMove: (from: number, to: number) => void
  onHide: (key: ColumnKey) => void
}

function VisibleColumn({ columnKey, index, count, onMove, onHide }: VisibleColumnProps) {
  const col = COLUMN_BY_KEY.get(columnKey)!
  const label = fullLabel(col)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: columnKey,
  })

  return (
    <li
      ref={setNodeRef}
      className={`${s.item} ${isDragging ? s.dragging : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        className={s.grip}
        aria-label={`Mover ${label}`}
        {...attributes}
        {...listeners}
      >
        <GripIcon />
      </button>
      <input
        type="checkbox"
        checked
        disabled={count === 1}
        aria-label={`Mostrar ${label}`}
        onChange={() => onHide(columnKey)}
      />
      <span className={s.name}>
        {label} <small>{col.kind === 'measure' ? col.calc : 'agrupa'}</small>
      </span>
      <button
        type="button"
        className={s.move}
        aria-label={`Subir ${label}`}
        disabled={index === 0}
        onClick={() => onMove(index, index - 1)}
      >
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className={s.move}
        aria-label={`Bajar ${label}`}
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
      >
        <ArrowDownIcon />
      </button>
    </li>
  )
}
