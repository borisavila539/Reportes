import { describe, expect, it } from 'vitest'
import {
  aggregate,
  buildCatalogos,
  buildComisiones,
  calcularFactura,
  DEFAULT_SORT,
  defaultFilters,
  motivoDe,
  repartir,
  sumRows,
  type ComisionesFilters,
  type Vista,
} from '../src/features/comisiones/comisiones'
import { comisionesExportTable } from '../src/features/comisiones/exportComisiones'
import { cargarDatos } from './datos'

async function facturas() {
  const datos = await cargarDatos()
  return datos.facturas.map(calcularFactura)
}

async function reporte(vista: Vista, filters: ComisionesFilters = defaultFilters(), query = '') {
  const fs = await facturas()
  return buildComisiones({ facturas: fs, filters, vista, tasas: buildCatalogos(fs).tasas, query, sort: DEFAULT_SORT })
}

describe('pago de cada factura', () => {
  it('contado se paga el día de la factura; crédito, el día de la nota "PAGADA EL"', async () => {
    const fs = await facturas()
    expect(fs.map((f) => [f.numero, f.condicion, f.fechaPago])).toEqual([
      ['150', 'Contado', '2026-11-20'],
      ['20', 'Crédito', '2026-11-17'],
      ['21', 'Crédito', null],
      ['155', 'Contado', '2026-11-20'],
    ])
  })

  it('solo comisionan las pagadas del 01 al 30 de noviembre', async () => {
    const fs = await facturas()
    expect(fs.map((f) => motivoDe(f, '2026-11-01', '2026-11-30'))).toEqual(['comisiona', 'comisiona', 'sinPago', 'comisiona'])
    expect(motivoDe({ fechaPago: '2026-11-20' }, '2026-11-01', '2026-11-19')).toBe('fueraDePeriodo')
  })
})

describe('comisión sobre el precio sin impuestos', () => {
  it('cada factura redondea su comisión a centavos y sus líneas suman lo mismo', async () => {
    const fs = await facturas()
    expect(fs.map((f) => [f.numero, f.baseCts, f.comisionCts])).toEqual([
      ['150', 317_304, 4_622],
      ['20', 1_843_200, 36_864],
      ['21', 4_805_896, 86_518],
      ['155', 2_208_543, 44_171],
    ])
    for (const f of fs) {
      expect(f.lineas.reduce((a, l) => a + l.comisionCts, 0)).toBe(f.comisionCts)
      expect(f.lineas.reduce((a, l) => a + l.baseCts, 0)).toBe(f.baseCts)
    }
  })

  it('reparte los centavos del redondeo por residuo mayor', () => {
    expect(repartir([1_724.3484, 2_897.3924], 1, 4_622)).toEqual([1_724, 2_898])
    expect(repartir([10, 20, 30], 1, 60)).toEqual([10, 20, 30])
  })

  it('por vendedor: Jose Vasquez L 414.86 y Juan Perez L 441.71, en total L 856.57', async () => {
    const { rows } = await reporte('vendedor')
    expect(rows.map((r) => [r.vendedor, r.facturas, r.base, r.porTasa, r.comision])).toEqual([
      ['Juan Perez', 1, 22_085.43, { 2: 441.71 }, 441.71],
      ['Jose Vasquez', 2, 21_605.04, { 1: 17.24, 2: 397.62 }, 414.86],
    ])
    expect(sumRows(rows)).toMatchObject({ base: 43_690.47, comision: 856.57, porTasa: { 1: 17.24, 2: 839.33 } })
  })

  it('las vistas por factura y por producto suman lo mismo que por vendedor', async () => {
    const porFactura = await reporte('factura')
    const porProducto = await reporte('producto')
    expect(porFactura.rows.map((r) => [r.factura, r.comision])).toEqual([
      ['155', 441.71],
      ['20', 368.64],
      ['150', 46.22],
    ])
    expect(sumRows(porFactura.rows).comision).toBe(856.57)
    expect(sumRows(porProducto.rows).comision).toBe(856.57)
    expect(sumRows(porProducto.rows).base).toBe(43_690.47)
    expect(porProducto.rows).toHaveLength(16)
  })

  it('la factura de crédito sin pago no comisiona aunque esté en el período', async () => {
    const { facturas: todas, pagadas } = await reporte('factura')
    expect(pagadas.map((f) => f.numero)).toEqual(['150', '20', '155'])
    const sinPago = todas.filter((f) => f.motivo === 'sinPago')
    expect(sinPago.map((f) => [f.numero, f.baseCts / 100])).toEqual([['21', 48_058.96]])
    expect(aggregate(sinPago, 'vendedor')[0].comision).toBe(865.18)
  })
})

describe('filtros y búsqueda', () => {
  it('por condición y vendedor', async () => {
    const contado = await reporte('factura', { ...defaultFilters(), condicion: 'Contado' })
    expect(contado.rows.map((r) => r.factura).sort()).toEqual(['150', '155'])
    const jose = await reporte('vendedor', { ...defaultFilters(), vendedores: ['Jose Vasquez'] })
    expect(jose.rows.map((r) => r.comision)).toEqual([414.86])
  })

  it('octubre no tiene pagos: nada comisiona', async () => {
    const { rows } = await reporte('vendedor', { ...defaultFilters(), desde: '2026-10-01', hasta: '2026-10-31' })
    expect(rows).toEqual([])
  })

  it('busca sin importar tildes ni mayúsculas', async () => {
    const { rows } = await reporte('factura', defaultFilters(), 'CRÉDITO china')
    expect(rows.map((r) => r.factura)).toEqual(['20'])
  })
})

describe('exportación de comisiones', () => {
  const opts = { applyFilters: true, includeTotals: true }
  async function source() {
    const fs = await facturas()
    return { facturas: fs, tasas: buildCatalogos(fs).tasas, filters: defaultFilters(), vista: 'vendedor' as const, query: '', sort: DEFAULT_SORT, source: 'x.xlsx' }
  }

  it('la vista exportada suma lo mismo que la pantalla', async () => {
    const t = comisionesExportTable(await source(), { ...opts, content: 'vista' })
    expect(t.columns.map((c) => c.label)).toEqual(['Vendedor', 'Facturas', 'Venta sin ISV', 'Al 1%', 'Al 2%', 'Comisión'])
    expect(t.totals).toEqual(['Total', 3, 43_690.47, 17.24, 839.33, 856.57])
  })

  it('el reporte completo trae factura, producto y las que no comisionan, cada una aparte', async () => {
    const t = comisionesExportTable(await source(), { ...opts, content: 'completo' })
    expect(t.sections!.map((s) => [s.sheet, s.rows.length, s.newPage])).toEqual([
      ['Por factura', 3, true],
      ['Por producto', 16, true],
      ['No comisionan', 1, true],
    ])
    for (const s of t.sections!.slice(0, 2)) expect(s.totals!.at(-1)).toBe(856.57)
    expect(t.sections![2].rows[0]).toEqual(['#21', 'Electrocopias', 'Juan Perez', 'Crédito', '2026-10-15', 'Crédito sin pago registrado', 48_058.96])
  })
})
