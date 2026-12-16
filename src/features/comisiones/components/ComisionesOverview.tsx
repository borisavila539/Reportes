import { useMemo } from 'react'
import { BarList } from '../../../components/report/BarList'
import { KpiTiles } from '../../../components/report/KpiTiles'
import { formatCurrency, formatDate, formatInteger } from '../../../lib/format'
import { MOTIVO_TEXTO } from '../comisiones'
import { useComisiones } from '../comisionesContext'
import r from '../../../components/report/report.module.css'
import s from './comisiones.module.css'

const plural = (n: number, one: string, many: string) => `${formatInteger(n)} ${n === 1 ? one : many}`

/** Cifras clave, comisión por vendedor y la lista de facturas con su pago. */
export function ComisionesOverview() {
  const { state, derived, actions } = useComisiones()
  const { resumen, porTasa } = derived

  const bars = useMemo(
    () =>
      derived.porVendedor.map((b) => ({ key: b.vendedor, label: b.vendedor, value: b.comision, text: formatCurrency(b.comision) })),
    [derived.porVendedor],
  )
  const selected = useMemo(() => new Set(state.filters.vendedores), [state.filters.vendedores])

  return (
    <>
      <div className={r.block}>
        <KpiTiles
          layout="row"
          tiles={[
            {
              label: 'Comisión a pagar',
              value: formatCurrency(resumen.comision),
              note: `a ${plural(resumen.vendedores, 'vendedor', 'vendedores')}`,
            },
            {
              label: 'Venta comisionable',
              value: formatCurrency(resumen.base),
              note: 'sin ISV, de las facturas pagadas',
            },
            {
              label: 'Facturas pagadas en el período',
              value: `${formatInteger(resumen.pagadas)} de ${formatInteger(resumen.total)}`,
              note: `${plural(resumen.contado, 'de contado', 'de contado')} · ${plural(resumen.credito, 'de crédito', 'de crédito')}`,
            },
            {
              label: 'No comisiona',
              value: formatCurrency(resumen.baseNoComisiona),
              note: resumen.noComisionan ? `${plural(resumen.noComisionan, 'factura', 'facturas')} sin pago en el período` : 'todas comisionan',
            },
          ]}
        />
      </div>
      <div className={r.overview}>
        <section className={r.card} aria-labelledby="por-vendedor">
          <h2 id="por-vendedor">Comisión por vendedor</h2>
          <p className={r.hint}>Toca una barra para filtrar ese vendedor.</p>
          {bars.length ? (
            <BarList bars={bars} onToggle={actions.toggleVendedor} selected={selected} />
          ) : (
            <p className={r.hint}>Ninguna factura se pagó en este período.</p>
          )}
          {porTasa.length ? (
            <dl className={s.rates} aria-label="Comisión por porcentaje">
              {porTasa.map((t) => (
                <div key={t.tasa}>
                  <dt>
                    Productos al {t.tasa}% ({plural(t.productos, 'producto', 'productos')})
                  </dt>
                  <dd>
                    <b>{formatCurrency(t.comision)}</b>
                    <small>sobre {formatCurrency(t.base)} sin ISV</small>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </section>

        <section className={r.card} aria-labelledby="pagos">
          <h2 id="pagos">Facturas y su pago</h2>
          <p className={r.hint}>
            Contado se paga el día de la factura; crédito, en la fecha de la nota “PAGADA EL”.
          </p>
          <ul className={s.pagos}>
            {derived.report.facturas.map((f) => (
              <li key={f.numero} className={f.motivo === 'comisiona' ? undefined : s.excluded}>
                <div>
                  <b>
                    #{f.numero} · {f.cliente}
                  </b>
                  <small>
                    {f.vendedor} · {f.condicion} · elaborada el {formatDate(f.elaboracion)}
                  </small>
                </div>
                <div className={s.right}>
                  {f.fechaPago ? (
                    <span className={`${s.chip} ${f.motivo === 'comisiona' ? s.ok : s.off}`}>
                      Pagada el {formatDate(f.fechaPago)}
                    </span>
                  ) : (
                    <span className={`${s.chip} ${s.warn}`}>Sin pago registrado</span>
                  )}
                  <small>
                    {f.motivo === 'comisiona'
                      ? `Comisión ${formatCurrency(f.comisionCts / 100)}`
                      : `${MOTIVO_TEXTO[f.motivo]} · no comisiona`}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
