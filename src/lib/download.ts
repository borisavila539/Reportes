/** Descarga un archivo generado en el navegador. */
export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.append(a)
  a.click()
  a.remove()
  // Se libera después para que el navegador alcance a iniciar la descarga
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
