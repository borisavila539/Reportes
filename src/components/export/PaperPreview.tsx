import type { ExportFormat } from '../../export/types'
import { LOGO_URL } from '../../export/brand'
import { pageSizePt, type Orientation, type Paper } from '../../export/paper'
import s from './ExportDialog.module.css'

interface PaperPreviewProps {
  format: ExportFormat
  paper: Paper
  orientation: Orientation
  columns: number
  caption: string
}

// La miniatura cabe en una caja de 200 × 230 px, sea vertical u horizontal
const BOX = { width: 200, height: 230 }
const LINES = Array.from({ length: 10 }, (_, i) => i)

/** Miniatura de cómo queda la página: proporción del papel y número de columnas. */
export function PaperPreview({ format, paper, orientation, columns, caption }: PaperPreviewProps) {
  const { width, height } = pageSizePt(paper, orientation)
  const scale = Math.min(BOX.width / width, BOX.height / height)
  const size = format === 'pdf' ? { width: Math.round(width * scale), height: Math.round(height * scale) } : { width: 170, height: BOX.height }
  const grid = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }

  return (
    <figure className={s.preview} aria-label="Vista previa">
      <div className={`${s.paper} ${format === 'excel' ? s.sheet : ''}`} style={size}>
        <div className={s.brandHead}>
          <img src={LOGO_URL} alt="" />
          <div>
            <i className={s.title} />
            <i className={s.subtitle} />
          </div>
        </div>
        {LINES.map((i) => (
          <div key={i} className={`${s.row} ${i === 0 ? s.head : ''}`} style={grid}>
            {Array.from({ length: columns }, (_, c) => (
              <i key={c} />
            ))}
          </div>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
