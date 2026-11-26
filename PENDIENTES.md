# CortApp — Pendientes

Última actualización: 26 de noviembre de 2026.

**Cliente en Argentina.** Hora de Buenos Aires (UTC-3), celulares +54 9, pesos argentinos y Ley 25.326 de datos personales.
**Decisiones del 26-nov:** cada barbería tiene UNA sola sede y un solo administrador (el dueño). El personal entra solo con usuario y contraseña, sin elegir barbería, como en Stockia y ComandNet. Tienda virtual como módulo que activa el super admin.

Estado del código: compila (`npm run build`), pasa `npm run lint` y las 34 pruebas unitarias (`npm test`). Supabase real conectado; SQL 001 a 015 ejecutados. Desplegado en https://cortapp-phi.vercel.app (los cambios de las Fases 4 y 5 están en la computadora, aún sin subir).

---

## 1. Lo que debes hacer tú

- [x] Proyecto en Supabase, `.env.local`, SQL 001 a 014, super admin creado (`novastudio`), primera versión en Vercel.
- [x] `sql/015_agenda_panel.sql` ejecutado.
- [ ] **Ejecutar `sql/016_clientes_fidelizacion.sql`** ANTES de subir los cambios: cuentas de clientes, sellos, «el dueño también atiende» y la corrección de la sede desactivada. Si da error, copia el mensaje completo y envíamelo.
- [ ] **Agregar en Vercel las llaves de los avisos** (*Settings → Environment Variables*), copiándolas de tu `.env.local`: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`. Después, **Redeploy**.
- [ ] **Configurar CortApp en la pantalla de inicio del celular** (dueño y barberos) y **activar los avisos**: pasos en `docs/manual-pwa.md`. Resumen:
  - Android (Chrome): abrir `https://cortapp-phi.vercel.app/login` → menú ⋮ → **Instalar app**.
  - iPhone (Safari, iOS 16.4+): abrir la dirección → **Compartir** → **Agregar a pantalla de inicio**, y abrir siempre desde ese ícono.
  - Luego: **Agenda** → **Activar avisos en este dispositivo** → **Permitir**. Repetirlo en cada celular.
  - A los clientes se les puede enseñar lo mismo con la página de la barbería (`/<enlace>`): su ícono abre directo la barbería.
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

### Fase 5: clientes y fidelización (nuevo, sin subir todavía)
- **Registro de clientes** en `/<enlace>/registro`: nombre, usuario y celular. El usuario es único dentro de la barbería y no puede repetir el de nadie del personal; si está tomado, sugiere otros (con números o palabras) para tocar y elegir. **El celular es la contraseña**, se escribe como sea (con 0, 15, espacios o +54 9) y el cliente no la puede cambiar.
- Si el celular ya había reservado como invitado, la cuenta usa el mismo registro y conserva su historial. Un celular = una cuenta por barbería.
- **Mi cuenta** (`/<enlace>/mi-cuenta`): saludo con nombre, usuario y celular, tarjeta de sellos, próximas citas e historial, y el botón **Pedir cambio de contraseña** (le avisa al dueño). El cliente solo mira: los sellos los maneja la barbería.
- La página de la barbería saluda al cliente con sesión y le precarga sus datos al reservar. A los demás les ofrece «Ingresar o crear cuenta». El login de cada barbería tiene «Crea tu cuenta».
- **Panel → Clientes** (dueño): buscador por nombre, usuario o celular; pedidos de cambio de contraseña arriba; ficha con visitas, gastado, inasistencias, citas, historial de sellos, usuario y contraseña (si es su celular se ve; si le pusiste otra, no se puede ver por seguridad), restablecer al celular o poner una nueva, borrar inasistencias y WhatsApp.
- **Tarjeta de sellos** (módulo Fidelización): el dueño define cuántos sellos y el premio (texto libre). Al marcar una cita **Atendida** se suma un sello solo; al deshacerla, se quita. También se suma o quita a mano desde la ficha del cliente (por ejemplo, si vino sin cita) y se canjea el premio. Todo queda registrado.
- **«Yo también atiendo»** (Barberos): el dueño aparece como un barbero más en la reserva y la agenda, con su foto y especialidades, sin crear otra cuenta.
- Avisos push al dueño: cliente nuevo registrado y pedido de cambio de contraseña.
- Corrección: guardar «Mi sede» dejaba la sede desactivada (por eso la página decía «Muy pronto abriremos la agenda»).

### Fase 4: panel de agenda y avisos (sin subir todavía)
- **Agenda**: vista **Hoy** por defecto, día anterior o siguiente, vista **Semana**, ir a una fecha y filtro por barbero (dueño). Resumen del día: citas, por atender, atendidas e ingresos.
- **Estados de la cita**: Atendida, No asistió (suma una inasistencia al cliente y, si se deshace, la resta), Cancelar (libera el horario), Deshacer y Reactivar. Queda quién y cuándo en Actividad.
- **Nueva cita** cargada a mano para quien llama o llega al local. Se puede cargar fuera del horario, pero nunca se cruza con otra cita del mismo barbero.
- **WhatsApp al cliente** desde cada cita, con el mensaje armado.
- El **barbero** entra y ve solo su agenda y puede marcar sus citas.
- **Avisos en tiempo real** con el panel abierto: aviso en pantalla, tono (se puede silenciar), contador en la campana y en la pestaña, y la agenda se actualiza sola. Para el dueño también avisa los pedidos nuevos de la tienda.
- **Notificaciones push gratis** (Web Push) aunque CortApp esté cerrada: citas nuevas, canceladas y reprogramadas (dueño y el barbero de la cita) y pedidos nuevos (dueño).
- **Inicio** muestra las próximas citas de hoy.
- **Menú** con un indicador animado que se desliza a la sección donde estás.
- Los parámetros de la agenda pasaron a **Agenda → Ajustes**.
- Cada barbería tiene su propio ícono para la pantalla de inicio: al agregar `/<enlace>` se abre esa barbería, no el panel.

### Comprobante impreso
- En cada pedido: **Imprimir comprobante**, para impresora térmica de **58 o 80 mm** (mismo método que Stockia). El ancho elegido queda recordado.
- Formato argentino NO fiscal: letra **X**, "DOCUMENTO NO VÁLIDO COMO FACTURA", número con punto de venta (`00001-00000012`), fecha y hora. Un pedido cancelado sale "ANULADO".
- **Emisor** (Mi barbería → Datos para comprobantes, todo opcional): razón social, CUIT (se valida el dígito verificador), Ingresos Brutos, condición frente al IVA, domicilio comercial, inicio de actividades, punto de venta y texto al pie.
- **Cliente** (en el pedido, opcional): DNI, CUIT o CUIL, condición frente al IVA y domicilio. El nombre y el celular salen del pedido.
- Lo que no se completa sale como una línea en blanco para llenarlo a mano.

---

## 3. Pruebas manuales

### Agenda y avisos (Fase 4)
1. Ejecutar `sql/015_agenda_panel.sql` y agregar las llaves VAPID en Vercel.
2. Con un servicio, un barbero y horario cargados: abrir el panel en la computadora y, en el celular, reservar como cliente en `/<enlace>`. En el panel debe sonar el aviso, aparecer arriba a la derecha y verse la cita en **Agenda** sin recargar.
3. Activar los avisos en el celular (desde el ícono de inicio), cerrar CortApp y reservar otra cita: debe llegar la notificación. Tocarla abre la agenda en ese día.
4. Marcar una cita como **Atendida**, luego **Deshacer**. Marcar otra como **No asistió**: se suma la inasistencia.
5. Crear una **Nueva cita** a mano a la misma hora de otra del mismo barbero: debe rechazarla.
6. Entrar como **barbero**: debe ver solo sus citas.
7. Cancelar desde el enlace de la cita como cliente: debe llegar el aviso "Cita cancelada por el cliente".

### Clientes y sellos (Fase 5)
1. Ejecutar `sql/016_clientes_fidelizacion.sql`. Activar el módulo **Fidelización** en `/superadmin` y configurar la tarjeta en Clientes → Tarjeta de sellos.
2. Abrir `/<enlace>/registro` y escribir un usuario que ya exista (por ejemplo el del barbero): debe decir que está en uso y sugerir otros.
3. Crear la cuenta: debe entrar directo a **Mi cuenta** con nombre, usuario y celular. Cerrar sesión y volver a entrar por `/login?barberia=<enlace>` escribiendo el celular con espacios o con 0 y 15.
4. Reservar con la sesión iniciada: el nombre y el celular deben venir cargados.
5. En el panel, marcar esa cita **Atendida**: en Mi cuenta debe aparecer 1 sello. **Deshacer**: vuelve a 0.
6. Desde Clientes → ficha: sumar sellos a mano hasta completar la tarjeta y **Canjear premio**.
7. En Mi cuenta tocar **Pedir cambio de contraseña**: en Clientes debe aparecer arriba y llegar el aviso. **Restablecer a su celular** lo resuelve.
8. En Barberos activar **Yo también atiendo**: el dueño debe aparecer al reservar y en la agenda.

### Tienda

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
| **Fase 6. Contenido** | Noticias y avisos, galería, reglas y política editables, código QR descargable. |
| **Fase 7. Negocio** | Ventas en el local, gastos, cierre de caja, comisiones, reportes y Excel. |
| **Fase 8. Calidad** | Pruebas de flujos completos, revisión de seguridad, accesibilidad y manual del dueño. |
| **Pago en línea** (cuando lo pidas) | Mercado Pago Checkout Pro en la tienda: cobra comisión solo por venta, sin mensualidad. |

### Pendientes que dependen de una fase posterior
- **Moneda por barbería:** hoy es ARS fija para todas. Hace falta si se vende CortApp en otro país.
- **Reglas y política editables**: Fase 6. Mientras tanto salen de una plantilla fija.
- El ícono de la PWA es una "C" provisional generada por código.
