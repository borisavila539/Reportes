import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // En GitHub Pages el sitio vive en /<repositorio>/: el workflow pasa BASE_PATH=/Practica/
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  build: {
    // ExcelJS (~930 kB) va en su propio archivo y solo se descarga al leer o exportar Excel
    chunkSizeWarningLimit: 1000,
  },
})
