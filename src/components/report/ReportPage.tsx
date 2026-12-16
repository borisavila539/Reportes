import { Suspense, type ReactNode } from 'react'
import { ErrorBoundary } from '../ErrorBoundary'
import s from './report.module.css'

interface ReportPageProps {
  title: string
  /** Texto mientras se lee el archivo, p. ej. "Leyendo el archivo de ventas…" */
  loadingText: string
  /** Encabezado del error, p. ej. "No se pudieron cargar las ventas" */
  errorTitle: string
  children: ReactNode
}

/** Marco de una página de reporte: espera los datos y muestra un error con reintento si fallan. */
export function ReportPage({ title, loadingText, errorTitle, children }: ReportPageProps) {
  return (
    <div className={s.page}>
      <ErrorBoundary
        fallback={(error, retry) => (
          <div className={`${s.state} ${s.error}`} role="alert">
            <h1>{title}</h1>
            <h2>{errorTitle}</h2>
            <p>{error.message}</p>
            <button type="button" className="btn" onClick={retry}>
              Reintentar
            </button>
          </div>
        )}
      >
        <Suspense
          fallback={
            <div className={s.state} role="status">
              <h1>{title}</h1>
              <p>{loadingText}</p>
            </div>
          }
        >
          {children}
        </Suspense>
      </ErrorBoundary>
    </div>
  )
}
