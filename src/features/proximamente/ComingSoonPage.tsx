import type { ReportEntry } from '../../app/reports'
import s from './ComingSoonPage.module.css'

/** Lugar reservado para un reporte que se construirá en otra fase. */
export function ComingSoonPage({ report }: { report: ReportEntry }) {
  return (
    <section className={s.wrap}>
      <h1>{report.label}</h1>
      <div className={s.box}>
        <p className={s.lead}>
          Este reporte se construirá en la siguiente fase, con la hoja <b>{report.sheet}</b> del Excel.
        </p>
        <ul>
          {report.plan.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
