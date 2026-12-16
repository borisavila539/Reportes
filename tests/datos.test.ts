import { describe, expect, it } from 'vitest'
import { cargarDatos } from './datos'

const cents = (n: number) => Math.round(n * 100)

describe('Excel de la app', () => {
  it('trae las dos hojas', async () => {
    const datos = await cargarDatos()
    expect(datos.hojas).toEqual(['reporte saldos', 'reporte de comisiones'])
  })
})

describe('hoja "reporte saldos"', () => {
  it('lee las 17 facturas con su monto total', async () => {
    const { saldos } = await cargarDatos()
    expect(saldos).toHaveLength(17)
    expect(cents(saldos.reduce((a, f) => a + f.monto, 0))).toBe(cents(2_045_348))
  })

  it('repite cliente, vendedor y ruta en las celdas combinadas', async () => {
    const { saldos } = await cargarDatos()
    const laOpinion = saldos.filter((f) => f.factura.endsWith('50011'))[0]
    expect(laOpinion).toMatchObject({ codCliente: '1', cliente: 'La Opinion', vendedor: 'Jose Vasquez', ruta: 'Oriente' })
  })

  it('lee fechas, une "SKola" con "Skola" y marca los clientes sin ruta', async () => {
    const { saldos } = await cargarDatos()
    const enano = saldos.find((f) => f.cliente === 'Inversiones El Enano')!
    expect(enano).toMatchObject({ elaboracion: '2026-12-01', vencimiento: '2027-01-02', monto: 200_000 })
    expect([...new Set(saldos.map((f) => f.empresa))].sort()).toEqual(['Skola', 'Supertiendas Xtra'])
    expect(saldos.filter((f) => f.ruta === 'Sin ruta').map((f) => f.cliente)).toEqual([
      'Almacenes 999',
      'Almacenes 999',
      'Inversiones La Roca',
    ])
  })
})

describe('hoja "reporte de comisiones"', () => {
  it('encuentra las 4 facturas impresas con sus datos', async () => {
    const { facturas } = await cargarDatos()
    expect(facturas.map((f) => [f.numero, f.cliente, f.vendedor, f.condicion, f.elaboracion, f.pagadaEl])).toEqual([
      ['150', 'Bazar Canton', 'Jose Vasquez', 'Contado', '2026-11-20', null],
      ['20', 'China Town', 'Jose Vasquez', 'Crédito', '2026-10-15', '2026-11-17'],
      ['21', 'Electrocopias', 'Juan Perez', 'Crédito', '2026-10-15', null],
      ['155', 'Bazar Canton', 'Juan Perez', 'Contado', '2026-11-20', null],
    ])
  })

  it('lee cada línea con su % de comisión y cuadra con el subtotal impreso', async () => {
    const { facturas } = await cargarDatos()
    expect(facturas.map((f) => f.lineas.length)).toEqual([10, 1, 34, 5])
    for (const f of facturas) {
      const suma = f.lineas.reduce((a, l) => a + Math.round(l.cantidad * l.precioUnitario * 10_000), 0)
      expect(suma).toBe(Math.round(f.subtotal * 10_000))
    }
    const china = facturas.find((f) => f.numero === '20')!
    expect(china.lineas[0]).toMatchObject({ pctComision: 2, codigo: '9377-29', cantidad: 2304, precioUnitario: 8, impuesto: 'E' })
    expect(china).toMatchObject({ exento: 18_432, gravado: 0, isv: 0, total: 18_432 })
    expect(new Set(facturas.flatMap((f) => f.lineas.map((l) => l.pctComision)))).toEqual(new Set([1, 2]))
  })
})
