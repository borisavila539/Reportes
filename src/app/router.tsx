import { createBrowserRouter, Navigate } from 'react-router'
import { ComingSoonPage } from '../features/proximamente/ComingSoonPage'
import { AppLayout } from './AppLayout'
import { REPORTS } from './reports'

// '/' en local y '/<repositorio>' en GitHub Pages (BASE_URL viene de `base` en vite.config.ts)
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'
const inicio = REPORTS[0]?.path

export const router = createBrowserRouter(
  [
    {
      path: '/',
      Component: AppLayout,
      children: [
        {
          index: true,
          element: inicio ? <Navigate to={inicio} replace /> : <p role="status">Aún no hay reportes en src/app/reports.ts.</p>,
        },
        ...REPORTS.map((report) => {
          const Page = report.status === 'listo' ? report.page : undefined
          return { path: report.path.slice(1), element: Page ? <Page /> : <ComingSoonPage report={report} /> }
        }),
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  { basename },
)
