# CortApp — Pendientes

Última actualización: 26 de noviembre de 2026.

**Cliente en Argentina.** Hora de Buenos Aires (UTC-3), celulares +54 9, pesos argentinos y Ley 25.326 de datos personales.
**Decisiones del 26-nov:** cada barbería tiene UNA sola sede y un solo administrador (el dueño). El personal entra solo con usuario y contraseña, sin elegir barbería, como en Stockia y ComandNet. Tienda virtual como módulo que activa el super admin.

Estado del código: compila (`npm run build`), pasa `npm run lint` y las 30 pruebas unitarias (`npm test`). Supabase real conectado; SQL 001 a 012 ejecutados.

---

## 1. Lo que debes hacer tú

- [x] Proyecto en Supabase, `.env.local`, SQL 001 a 012, super admin creado (`novastudio`).
- [ ] **Ejecutar `sql/013_tienda.sql`** en el *SQL Editor* de Supabase (tienda virtual). Si da error, copia el mensaje completo y envíamelo.
- [ ] **Ejecutar `sql/014_comprobantes.sql`** (datos para el comprobante impreso).
- [ ] **Activar el módulo "Tienda virtual"** para la barbería desde `/superadmin` → la barbería → Módulos.
- [ ] Probar la tienda (sección 3).
- [ ] Apagar el registro público de Supabase: *Authentication → Sign In / Providers →* desactivar **"Allow new users to sign up"**.
- [ ] (Opcional) Captcha: llaves gratis de Cloudflare Turnstile en `.env.local` (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY`).
- [ ] Subir a GitHub y desplegar en Vercel con las mismas variables de entorno.

Notas para el día a día:
- En tu computadora abre CortApp en `http://127.0.0.1:3000` o en incógnito: en `localhost` se mezclan las cookies de tus otros proyectos y aparece el error 431.
- Cambiar usuario, nombre o contraseña del super admin: `node --env-file=.env.local scripts/cambiar-super-admin.mjs 'actual' 'nuevo' 'contraseña' 'Nombre'` (en PowerShell, comillas simples).

Más adelante:
- [ ] Revisar la política de tratamiento de datos con un asesor legal (cuando sea editable, Fase 6).
- [ ] Reemplazar el logo provisional en `public/brand/` cuando tengas el definitivo.

---

## 2. Lo que está hecho

### Base, configuración y agenda (Fases 1 a 3)
- Inicio de sesión del personal solo con **usuario y contraseña**: el sistema sabe a qué barbería pertenece. Nadie ve la lista de barberías. Los clientes entrarán por el enlace de su barbería (`/login?barberia=su-enlace`), que muestra su logo y nombre.
- Login con el estilo animado de Stockia en los colores de CortApp y botón para ver la contraseña.
- Roles: super admin, dueño, barbero y cliente.
- `/superadmin`: crear, suspender y eliminar barberías; activar módulos; plan, máximo de barberos, vencimiento y estado de pago; cambiar la contraseña del dueño.
- Panel con logo, nombre de la barbería y quién inició sesión. El dueño elige el color de su barbería y se aplica al panel y a la página pública.
- Una sede por barbería ("Mi sede"): datos, horario por bloques, horario propio por barbero y bloqueos.
- Servicios, barberos, parámetros de agenda e imágenes en Storage.
- Página pública `/<enlace>` con reserva como invitado, anti-choque en la base, enlace para reprogramar o cancelar, calendario y WhatsApp gratis (`wa.me`).
- RLS en todas las tablas y registro de actividad.

### Tienda virtual (nuevo)
- **Panel → Tienda** (solo si el super admin activó el módulo):
  - Productos con hasta 6 fotos, nombre, descripción, precio, categoría, orden y destacado.
  - Interruptor rápido de disponible o no disponible, editar y eliminar.
  - Stock opcional: si se activa, se descuenta solo con cada pedido; en 0 aparece "Agotado".
  - Categorías: crear, renombrar, ordenar y eliminar. Al eliminar una, sus productos quedan sin categoría y no se borran.
  - Pedidos con número correlativo, filtro por estado (nuevo, confirmado, entregado, cancelado), detalle y botón para escribir al cliente por WhatsApp. Cancelar un pedido devuelve el stock.
- **Página pública**:
  - Portada con productos destacados arriba, botón "Tienda" y un banner grande de "Agenda tu corte".
  - Barra fija abajo con "Agenda tu corte" y el carrito.
  - `/<enlace>/tienda`: con una sola categoría muestra los productos directo con su nombre; con varias, el cliente elige primero la categoría.
  - Página de cada producto con galería de fotos y cantidad.
  - Carrito guardado en el celular del cliente, sin registrarse.
  - "Hacer pedido por WhatsApp": el pedido se guarda en la base y abre WhatsApp con el detalle y el total. Los precios y el stock los valida la base de datos, no el navegador.
- Preparada para pago en línea (Mercado Pago): cada pedido ya guarda su estado de pago.

### Comprobante impreso (nuevo)
- En cada pedido: **Imprimir comprobante**, para impresora térmica de **58 o 80 mm** (mismo método que Stockia). El ancho elegido queda recordado.
- Formato argentino NO fiscal: letra **X**, "DOCUMENTO NO VÁLIDO COMO FACTURA", número con punto de venta (`00001-00000012`), fecha y hora. Un pedido cancelado sale "ANULADO".
- **Emisor** (Mi barbería → Datos para comprobantes, todo opcional): razón social, CUIT (se valida el dígito verificador), Ingresos Brutos, condición frente al IVA, domicilio comercial, inicio de actividades, punto de venta y texto al pie.
- **Cliente** (en el pedido, opcional): DNI, CUIT o CUIL, condición frente al IVA y domicilio. El nombre y el celular salen del pedido.
- Lo que no se completa sale como una línea en blanco para llenarlo a mano.

---

## 3. Pruebas manuales de la tienda

1. Ejecutar `sql/013_tienda.sql` y activar el módulo en `/superadmin`.
2. Como dueño: Tienda → Categorías → crear una sola categoría ("Máquinas").
3. Crear 2 o 3 productos con fotos. Marcar uno como destacado. A otro activarle stock con 2 unidades.
4. Abrir `/<enlace>`: deben verse los destacados arriba, el banner "Agenda tu corte" y la barra fija abajo.
5. Abrir `/<enlace>/tienda`: con una categoría se ven los productos directo. Crear una segunda categoría con un producto: ahora debe pedir elegir la categoría.
6. Agregar al carrito, cambiar cantidades y hacer el pedido con un celular argentino (por ejemplo `3456 54-4511`). Debe dar el número de pedido y abrir WhatsApp con el detalle.
7. Pedir 3 unidades del producto con stock 2: debe rechazarlo con "Solo quedan 2 unidad(es)".
8. En el panel, Pedidos: ver el pedido, pasarlo a "Confirmado" y luego "Cancelado". El stock debe volver.
9. Marcar un producto como no disponible: en la tienda debe aparecer "Agotado" y no dejar agregarlo.
10. Comprobante: imprimir un pedido sin llenar ningún dato (deben salir las líneas en blanco). Luego llenar Mi barbería → Datos para comprobantes y los datos del cliente en el pedido, y volver a imprimir. Probar 58 y 80 mm.
11. Desactivar el módulo desde `/superadmin`: la tienda pública debe dar "no encontrada" y el menú "Tienda" debe desaparecer.

---

## 4. Lo que falta construir

| Paso | Contenido |
|---|---|
| **Factura electrónica ARCA** (cuando el cliente tenga su alta) | Facturas A, B o C con CAE y código QR. Necesita CUIT, certificado digital y conexión con ARCA (o un proveedor intermediario). |
| **Fase 4. Panel de agenda y alertas** | Agenda por día y semana, vista "Hoy", estados con auditoría, citas manuales, WhatsApp desde cada cita, alertas en tiempo real y notificaciones push gratuitas. |
| **Fase 5. Clientes y fidelización** | Registro de clientes (el celular es la contraseña y solo el admin la cambia), buscador, "Mis citas", tarjeta de sellos y beneficios, inasistencias. |
| **Fase 6. Contenido** | Noticias y avisos, galería, reglas y política editables, código QR descargable. |
| **Fase 7. Negocio** | Ventas en el local, gastos, cierre de caja, comisiones, reportes y Excel. |
| **Fase 8. Calidad** | Pruebas de flujos completos, revisión de seguridad, accesibilidad y manual del dueño. |
| **Pago en línea** (cuando lo pidas) | Mercado Pago Checkout Pro en la tienda: cobra comisión solo por venta, sin mensualidad. |

### Pendientes que dependen de una fase posterior
- **Moneda por barbería:** hoy es ARS fija para todas. Hace falta si se vende CortApp en otro país.
- **Reservar como cliente registrado** y **`/registro`**: necesitan las cuentas de cliente de la Fase 5.
- **Reglas y política editables**: Fase 6. Mientras tanto salen de una plantilla fija.
- El ícono de la PWA es una "C" provisional generada por código.
