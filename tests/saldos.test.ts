import { describe, expect, it } from 'vitest'
import { DEFAULT_EXPORT_OPTIONS } from '../src/export/types'
import { PRESETS } from '../src/features/saldos/columns'
import { saldosExportTable } from '../src/features/saldos/exportSaldos'
import {
  aggregate,
  buildReport,
  CORTE_INICIAL,
  defaultFilters,
  estadoDeCuenta,
  facturasAlCorte,
  sumRows,
  tramoDe,
} from '../src/features/saldos/saldos'
import { DEFAULT_VISTA } from '../src/features/saldos/useVistaGuardada'
import { cargarDatos } from './datos'

const cts = (n: number) => Math.round(n * 100)

async function alCorte(corte = CORTE_INICIAL) {
  const { saldos } = await cargarDatos()
  return facturasAlCorte(saldos, corte)
}

describe('tramos de antigüedad', () => {
  it('lo vencido antes de la fecha de corte es saldo vencido; el resto cuenta días hacia adelante', () => {
    expect([-1, 0, 30, 31, 60, 61, 90, 91, 400].map(tramoDe)).toEqual([
      'vencido', 'd30', 'd30', 'd60', 'd60', 'd90', 'd90', 'd91', 'd91',
    ])
  })

  it('al 31/12/2026: L 1,242,000 vencido y L 803,348 en 0–30 días', async () => {
    const t = sumRows(aggregate(await alCorte(), []))
    expect(cts(t.saldo)).toBe(cts(2_045_348))
    expect(cts(t.vencido)).toBe(cts(1_242_000))
    expect(cts(t.d30)).toBe(cts(803_348))
    expect([t.d60, t.d90, t.d91]).toEqual([0, 0, 0])
    expect(t).toMatchObject({ facturas: 17, clientes: 10 })
  })

  it('al 30/11/2026 deja fuera las facturas elaboradas después y vuelve a repartir', async () => {
    const facturas = await alCorte('2026-11-30')
    const t = sumRows(aggregate(facturas, []))
    expect(facturas).toHaveLength(12)
    expect(cts(t.saldo)).toBe(cts(1_242_000))
    expect(cts(t.vencido)).toBe(cts(585_500))
    expect(cts(t.d30)).toBe(cts(656_500))
  })

  it('una factura que vence el mismo día del corte todavía no está vencida', async () => {
    const maranatha = (await alCorte('2026-11-10')).filter((f) => f.cliente === 'Libreria Cristiana Maranatha')
    expect(maranatha.map((f) => [f.dias, f.tramo])).toEqual([[0, 'd30'], [0, 'd30'], [0, 'd30']])
  })
})

describe('tabla de saldos', () => {
  it('por cliente: 6 de 10 clientes tienen saldo vencido', async () => {
    const { rows, totales } = buildReport({
      alCorte: await alCorte(),
      filters: defaultFilters(),
      columns: DEFAULT_VISTA.columns,
      query: '',
      sort: DEFAULT_VISTA.sort,
    })
    expect(rows).toHaveLength(10)
    expect(rows.filter((r) => r.totales.vencido > 0)).toHaveLength(6)
    expect(cts(totales.saldo)).toBe(cts(2_045_348))
    expect(rows[0].dims.cliente).toBe('Inversiones La Roca') // mayor saldo primero
  })

  it('por vendedor suma lo mismo que el total', async () => {
    const preset = PRESETS.find((p) => p.id === 'vendedor')!
    const { rows } = buildReport({
      alCorte: await alCorte(),
      filters: defaultFilters(),
      columns: preset.columns,
      query: '',
      sort: preset.sort,
    })
    expect(Object.fromEntries(rows.map((r) => [r.dims.vendedor, r.totales.saldo]))).toEqual({
      'Jose Vasquez': 779_248,
      'Maritza Perdomo': 500_000,
      'Suyen Lanza': 395_600,
      'Juan Perez': 370_500,
    })
  })

  it('filtra por empresa, ruta y solo vencido', async () => {
    const base = { alCorte: await alCorte(), columns: DEFAULT_VISTA.columns, query: '', sort: DEFAULT_VISTA.sort }
    const xtra = buildReport({ ...base, filters: { ...defaultFilters(), empresas: ['Supertiendas Xtra'] } })
    expect(xtra.rows.map((r) => r.dims.cliente).sort()).toEqual(['Almacenes 999', 'Inversiones La Roca'])
    const sur = buildReport({ ...base, filters: { ...defaultFilters(), rutas: ['Sur'], estado: 'vencido' } })
    expect(sur.rows.map((r) => [r.dims.cliente, r.totales.saldo])).toEqual([
      ['Libreria Floresur', 153_900],
      ['Libreria Emanuel', 22_000],
    ])
  })

  it('busca sin importar tildes ni mayúsculas', async () => {
    const base = { alCorte: await alCorte(), filters: defaultFilters(), columns: DEFAULT_VISTA.columns, sort: DEFAULT_VISTA.sort }
    expect(buildReport({ ...base, query: 'LIBRERÍA sur' }).rows.map((r) => r.dims.cliente).sort()).toEqual([
      'Libreria Emanuel',
      'Libreria Floresur',
    ])
    expect(buildReport({ ...base, query: 'atlántico' }).rows).toHaveLength(2)
  })
})

describe('estado de cuenta', () => {
  it('lista las facturas del cliente con su saldo acumulado y días de atraso', async () => {
    const facturas = await alCorte()
    const id = facturas.find((f) => f.cliente === 'Almacenes La Estrella')!.clienteId
    const e = estadoDeCuenta(facturas, id, CORTE_INICIAL)!
    expect(e.lineas.map((l) => [l.factura, l.diasAtraso, l.saldo, l.acumulado])).toEqual([
      ['001-002-01-00045000', 20, 55_000, 55_000],
      ['001-002-01-00046100', 15, 30_000, 85_000],
    ])
    expect(e).toMatchObject({ codCliente: '5', empresa: 'Skola', vendedor: 'Juan Perez', ruta: 'Occidente' })
    expect(e.totales.vencido).toBe(85_000)
  })
})

describe('exportación de saldos', () => {
  const opts = { ...DEFAULT_EXPORT_OPTIONS, applyFilters: true, includeTotals: true }

  it('la tabla exportada suma lo mismo que la pantalla y lleva el grupo "Días por vencer"', async () => {
    const facturas = await alCorte()
    const src = { alCorte: facturas, alCorteInicial: facturas, filters: defaultFilters(), vista: DEFAULT_VISTA, query: '', source: 'x.xlsx' }
    const t = saldosExportTable(src, { ...opts, content: 'tabla' })
    const saldoAt = t.columns.findIndex((c) => c.label === 'Saldo total')
    const vencidoAt = t.columns.findIndex((c) => c.label === 'Saldo vencido')
    expect(t.totals![saldoAt]).toBe(2_045_348)
    expect(t.totals![vencidoAt]).toBe(1_242_000)
    expect(cts(t.rows.reduce((a, r) => a + (r[saldoAt] as number), 0))).toBe(cts(2_045_348))
    expect(t.columns.filter((c) => c.group === 'Días por vencer').map((c) => c.label)).toEqual(['0–30', '31–60', '61–90', 'Más de 90'])
  })

  it('los estados de cuenta traen un cliente por página y cuadran con el resumen', async () => {
    const facturas = await alCorte()
    const src = { alCorte: facturas, alCorteInicial: facturas, filters: defaultFilters(), vista: DEFAULT_VISTA, query: '', source: 'x.xlsx' }
    const t = saldosExportTable(src, { ...opts, content: 'estados' })
    expect(t.rows).toHaveLength(10)
    expect(t.sections).toHaveLength(10)
    expect(t.sections!.every((s) => s.newPage)).toBe(true)
    const totalSecciones = t.sections!.reduce((a, s) => a + cts(s.figures!.at(-1)!.value), 0)
    expect(totalSecciones).toBe(cts(2_045_348))
  })
})
