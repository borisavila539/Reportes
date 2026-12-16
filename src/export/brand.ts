/** Nombre de la empresa tal como va en el encabezado de los reportes descargados. */
export const EMPRESA = 'SuperTiendas Xtra'

/** Archivo del logo en public/, ya recortado sin margen blanco. */
export const LOGO_URL = `${import.meta.env.BASE_URL}logo-supertiendas-xtra.png`

export interface Logo {
  /** PNG en base64, sin el prefijo "data:" */
  base64: string
  width: number
  height: number
}

let cache: Promise<Logo | null> | null = null

/**
 * Carga el logo una sola vez para los generadores de Excel y PDF.
 * Si falla (sin red, archivo borrado) devuelve null y el reporte sale sin logo.
 */
export function loadLogo(): Promise<Logo | null> {
  cache ??= fetchLogo()
  return cache
}

async function fetchLogo(): Promise<Logo | null> {
  try {
    const res = await fetch(LOGO_URL)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const bytes = new Uint8Array(await res.arrayBuffer())
    // Ancho y alto del PNG: bloque IHDR, bytes 16 a 23 (big-endian)
    const view = new DataView(bytes.buffer)
    const width = view.getUint32(16)
    const height = view.getUint32(20)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return { base64: btoa(binary), width, height }
  } catch (err) {
    console.warn('No se pudo cargar el logo para la descarga', err)
    cache = null
    return null
  }
}
