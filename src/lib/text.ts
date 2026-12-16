const DIACRITICS = /[̀-ͯ]/g
const WHITESPACE = /\s+/

/** Minúsculas y sin tildes, para comparar textos al buscar. */
export const normalize = (s: string) => s.normalize('NFD').replace(DIACRITICS, '').toLowerCase()

/** Palabras de una búsqueda, ya normalizadas. */
export const searchTerms = (query: string) => normalize(query).split(WHITESPACE).filter(Boolean)

export const compareText = (a: string, b: string) => a.localeCompare(b, 'es', { numeric: true })
