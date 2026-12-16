# Reportes SuperTiendas Xtra

Reportes con menú lateral, hechos con React 19, TypeScript y Vite.
Los datos salen de `public/data/DATOS PARA REPORTE DE SALDOS.xlsx`, que el navegador lee con ExcelJS (no hay servidor).

| Reporte | Hoja del Excel | Qué hace |
| --- | --- | --- |
| **Saldo de clientes** (`/saldos`) | `reporte saldos` | Antigüedad de saldos y estados de cuenta consolidados al 31/12/2026. Columnas a elección y vistas por cliente, factura, vendedor, ruta y empresa. |
| **Comisiones de vendedor** (`/comisiones`) | `reporte de comisiones` | Comisión por vendedor, factura y producto de las facturas pagadas del 01 al 30 de noviembre de 2026. |

Las descargas (Excel y PDF) llevan en el encabezado el logo y el nombre **SuperTiendas Xtra** (`public/logo-supertiendas-xtra.png`, `src/export/brand.ts`).

## Reglas de cálculo

### Saldo de clientes

- Se toman las facturas elaboradas hasta la fecha de corte (31/12/2026 por defecto; se puede cambiar o usar "Hoy").
- El Excel no trae abonos: el saldo de cada factura es su monto.
- **Saldo vencido:** facturas con vencimiento anterior a la fecha de corte.
- **Días por vencer:** el resto se reparte por los días que faltan de la fecha de corte en adelante hasta el vencimiento: 0–30 (incluye las que vencen ese día), 31–60, 61–90 y más de 90.
- **Días de atraso:** días entre el vencimiento y la fecha de corte de la factura más atrasada del grupo.
- "SKola" se unió con "Skola"; los clientes sin ruta aparecen como "Sin ruta".
- Al 31/12/2026: saldo L 2,045,348.00, vencido L 1,242,000.00 (6 de 10 clientes) y L 803,348.00 en 0–30 días.

### Comisiones de vendedor

Reglas del ejercicio, aplicadas tal cual:

1. "No todos los productos tienen el mismo porcentaje de comisión." Cada línea usa su propio % (1 % o 2 %).
2. "Solo considerar facturas pagadas (crédito y contado) dentro del periodo del 01 al 30 de noviembre". Contado: pagada el día en que se elabora. Crédito: pagada en la fecha de la nota "PAGADA EL"; sin esa nota no está pagada.
3. "Calcular sobre precio sin impuestos". El precio unitario de la factura ya viene sin ISV (el 15 % se suma al pie).

Comisión de cada línea = cantidad × precio unitario × % de comisión. La comisión de cada factura se redondea a 2 decimales y los centavos del redondeo se reparten entre porcentajes y productos, para que las vistas por vendedor, factura y producto sumen lo mismo.

Resultado de noviembre de 2026: 3 de 4 facturas pagadas (#150 y #155 de contado, #20 de crédito pagada el 17/11/2026). La #21 es de crédito sin pago y no comisiona. Jose Vasquez L 414.86 y Juan Perez L 441.71: **L 856.57** sobre L 43,690.47 de venta sin ISV.

## Cómo correrlo

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # pruebas con el Excel real
npm run lint
npm run build     # deja la app lista en dist/
```

## Publicación en GitHub Pages

`.github/workflows/deploy.yml` instala, prueba, compila y publica en cada push a `main`, en `https://<usuario>.github.io/<repositorio>/`.
Una sola vez: **Settings → Pages → Source: GitHub Actions**. El Excel queda público junto con el sitio.

## Estructura

- `src/app/`: layout, menú lateral, modo oscuro, router y registro de reportes (`reports.ts`).
- `src/components/`: piezas comunes (tabla, KPIs, barras, búsqueda, paginación, filtros de selección múltiple, diálogo de descarga).
- `src/data/`: lectura del Excel (`workbook.ts`, `sheet.ts`) y un parser por hoja.
- `src/export/`: genera Excel y PDF a partir de una `ExportTable`.
- `src/features/<reporte>/`: cada reporte (funciones puras, provider, página y componentes).
- `src/lib/`: formatos (moneda, fechas, %), fechas, búsqueda y paginación.
- `tests/`: pruebas que leen el Excel real.
- `maqueta/`: maqueta HTML que se mostró antes de programar (es anterior a la regla de tramos "de la fecha de corte en adelante"; la app es la referencia).
