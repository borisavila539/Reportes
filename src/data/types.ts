/** Factura por cobrar de la hoja "reporte saldos". */
export interface FacturaSaldo {
  codCliente: string
  cliente: string
  /** Número de factura, p. ej. "001-002-01-00050000" */
  factura: string
  monto: number
  /** "YYYY-MM-DD" */
  elaboracion: string
  /** "YYYY-MM-DD" */
  vencimiento: string
  vendedor: string
  /** "Sin ruta" si la celda está vacía */
  ruta: string
  empresa: string
}

/** Línea (producto) de una factura de la hoja "reporte de comisiones". */
export interface LineaFactura {
  /** Porcentaje de comisión del producto, p. ej. 2 = 2 % */
  pctComision: number
  codigo: string
  descripcion: string
  cantidad: number
  /** Precio unitario sin impuestos */
  precioUnitario: number
  /** "G" = gravado con ISV, "E" = exento */
  impuesto: string
}

/** Factura de la hoja "reporte de comisiones", leída de su bloque impreso. */
export interface FacturaComision {
  numero: string
  cliente: string
  vendedor: string
  /** "Contado" o "Crédito" */
  condicion: string
  /** "YYYY-MM-DD" */
  elaboracion: string
  /** "YYYY-MM-DD" */
  vencimiento: string
  /** Fecha de la nota "PAGADA EL dd/mm/yyyy", si la factura la trae */
  pagadaEl: string | null
  lineas: LineaFactura[]
  /** Totales impresos en la factura */
  subtotal: number
  exento: number
  gravado: number
  isv: number
  total: number
}

/** Datos que usan los reportes, ya leídos del Excel. */
export interface DatosReportes {
  fileName: string
  /** Hojas que trae el libro (para revisar que se leyó bien) */
  hojas: string[]
  saldos: FacturaSaldo[]
  facturas: FacturaComision[]
}
