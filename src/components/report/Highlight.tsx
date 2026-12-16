import { normalize } from '../../lib/text'

/** Resalta en `text` las palabras buscadas (sin importar tildes ni mayúsculas). */
export function Highlight({ text, terms }: { text: string; terms: readonly string[] }) {
  if (!terms.length) return text
  const n = normalize(text)
  // Si al quitar tildes cambia el largo, las posiciones no coinciden: se muestra sin resaltar
  if (n.length !== text.length) return text

  const ranges: [number, number][] = []
  for (const t of terms) {
    for (let i = n.indexOf(t); i > -1; i = n.indexOf(t, i + t.length)) ranges.push([i, i + t.length])
  }
  if (!ranges.length) return text
  ranges.sort((a, b) => a[0] - b[0])

  const parts: (string | React.JSX.Element)[] = []
  let pos = 0
  for (const [start, end] of ranges) {
    if (start < pos) continue
    if (start > pos) parts.push(text.slice(pos, start))
    parts.push(<mark key={start}>{text.slice(start, end)}</mark>)
    pos = end
  }
  if (pos < text.length) parts.push(text.slice(pos))
  return <>{parts}</>
}
