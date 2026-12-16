import { lazy, type ComponentType, type SVGProps } from 'react'
import { PeopleIcon, WalletIcon } from '../components/icons'

export interface ReportEntry {
  path: string
  label: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** 'pronto' = aparece en el menú con su plan, pero aún no está construido */
  status: 'listo' | 'pronto'
  /** Hoja del Excel de la que sale */
  sheet: string
  /** Qué va a tener; se muestra mientras está 'pronto' */
  plan: string[]
  /** Página del reporte, con lazy() para que se descargue solo al abrirla */
  page?: ComponentType
}

/**
 * Reportes del menú lateral, en orden. El router arma las rutas con esta lista
 * y el primero es la página de inicio. Ejemplo (con `import { lazy } from 'react'`
 * y el ícono de '../components/icons'):
 *
 *   {
 *     path: '/ventas',
 *     label: 'Ventas por tienda',
 *     icon: ChartIcon,
 *     status: 'listo',
 *     sheet: 'Ventas',
 *     plan: ['Columnas: sucursal, categoría, producto, cantidad, total', 'Filtros: tienda, fechas, categoría'],
 *     page: lazy(() => import('../features/ventas/VentasPage')),
 *   },
 */
export const REPORTS: readonly ReportEntry[] = [
  {
    path: '/saldos',
    label: 'Saldo de clientes',
    icon: WalletIcon,
    status: 'listo',
    sheet: 'reporte saldos',
    plan: [
      'Antigüedad de saldos al 31/12/2026: saldo vencido y días por vencer (0–30, 31–60, 61–90, más de 90)',
      'Columnas a elección y vistas por cliente, factura, vendedor, ruta y empresa',
      'Estado de cuenta consolidado por cliente',
    ],
    page: lazy(() => import('../features/saldos/SaldosPage')),
  },
  {
    path: '/comisiones',
    label: 'Comisiones de vendedor',
    icon: PeopleIcon,
    status: 'listo',
    sheet: 'reporte de comisiones',
    plan: [
      'Solo facturas pagadas (crédito y contado) del 01 al 30 de noviembre de 2026',
      'Comisión por producto según su porcentaje, sobre el precio sin impuestos',
      'Totales por vendedor, factura y producto',
    ],
    page: lazy(() => import('../features/comisiones/ComisionesPage')),
  },
]
