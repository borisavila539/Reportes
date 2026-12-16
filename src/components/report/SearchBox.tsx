import { SearchIcon } from '../icons'
import s from './report.module.css'

interface SearchBoxProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  /** Nombre accesible del campo */
  label: string
}

export function SearchBox({ value, onChange, placeholder, label }: SearchBoxProps) {
  return (
    <label className={s.search}>
      <span className="visually-hidden">{label}</span>
      <SearchIcon />
      <input
        type="search"
        name="buscar"
        className="control"
        placeholder={placeholder}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
