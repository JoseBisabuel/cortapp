# CortApp — Pendientes

Última actualización: 26 de noviembre de 2026.

**Cliente en Argentina.** Hora de Buenos Aires (UTC-3), celulares +54 9, pesos argentinos y Ley 25.326 de datos personales.
**Decisiones del 26-nov:** cada barbería tiene UNA sola sede y un solo administrador (el dueño). El personal entra solo con usuario y contraseña, sin elegir barbería, como en Stockia y ComandNet. Tienda virtual como módulo que activa el super admin.

Estado del código: compila (`npm run build`), pasa `npm run lint` y las 46 pruebas unitarias (`npm test`). Supabase real conectado; SQL 001 a 020 ejecutados. Desplegado en https://cortapp-phi.vercel.app (repo JoseBisabuel/cortapp). Fases 1 a 8 hechas (calidad: lint, 46 pruebas, build y revisión de seguridad `scripts/check-rls.mjs` al día 2026-11-27; sin manual, ya no se necesita). Mantenimiento: `vercel.json` llama a `/api/keepalive` cada 5 días para que Supabase no se pause. Ver README.md para el panorama completo.

---

## 1. Lo que debes hacer tú

- [x] Proyecto en Supabase, `.env.local`, SQL 001 a 014, super admin creado (`novastudio`), primera versión en Vercel.
- [x] `sql/015_agenda_panel.sql` ejecutado.
- [x] `sql/016_clientes_fidelizacion.sql` ejecutado.
- [x] SQL 017 y 018 ejecutados.
- [x] `sql/019_enlaces_anteriores.sql` ejecutado.
- [ ] **Ejecutar `sql/020_limites_servicios_productos.sql` en Supabase ANTES de subir el código** (límite de servicios y productos por barbería, se fija en /superadmin → Plan, límites y suscripción; vacío = sin límite; también agrega la 2.ª foto del servicio). Máx. 2 fotos por producto y por servicio.
- [ ] **Después de subir:** en `/superadmin` → la barbería → **Enlace público**: enlace nuevo `matimedinaestilista` y, en «otras formas de escribirlo», `mati-medina-estilista, mati-medina, matimedina`. El anterior (`stilo24k`) queda solo. Luego, en Mi barbería, cambiar el **Nombre** a «Mati Medina | Estilista».
- [ ] Activar en `/superadmin` los módulos **Inventario y ventas** (Caja) y **Gastos e informes** si los vas a usar.
- [ ] Activar en `/superadmin` los módulos **Noticias y avisos** y **Galería** para la barbería (si los quieres usar).
- [x] Llaves de los avisos (`NEXT_PUBLIC_VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`) agregadas en Vercel.
- [ ] **Configurar CortApp en la pantalla de inicio del celular** (dueño y barberos) y **activar los avisos**: pasos en `docs/manual-pwa.md`. Resumen:
  - Android (Chrome): abrir `https://cortapp-phi.vercel.app/login` → menú ⋮ → **Instalar app**.
  - iPhone (Safari, iOS 16.4+): abrir la dirección → **Compartir** → **Agregar a pantalla de inicio**, y abrir siempre desde ese ícono.
  - Luego: **Agenda** → **Activar avisos en este dispositivo** → **Permitir**. Repetirlo en cada celular.
  - A los clientes se les puede enseñar lo mismo con la página de la barbería (`/<enlace>`): su ícono abre directo la barbería.
- [x] Módulos Tienda virtual y Caja activos en la barbería de prueba.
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

### Enlace nuevo y «Nuestras marcas» (nuevo, sin subir todavía)
- **Nombre:** «Mati Medina Estilista» (ya cambiado en la base de datos el 2026-11-27; antes decía stilo.24k). **Enlace oficial:** `/matimedinaestilista` (se cambia en `/superadmin`). Llevan a la misma página: `/stilo24k` (el anterior), `/mati-medina-estilista`, `/mati-medina` y `/matimedina`. Se conserva la página y los datos (`/stilo24k/agendar` → `/matimedinaestilista/agendar`), también en citas ya enviadas, el login de clientes y la página instalada en el celular.
- `/superadmin` → la barbería → **Enlace público**: cambia el enlace de cualquier barbería (el anterior queda como alias) y permite agregar otras formas de escribirlo.
- **Nuestras marcas** (`/<enlace>/marcas`, botón junto a «Ingresar o crear cuenta»): pantalla aparte con dos tarjetas, grabación del perfil de Instagram completo en bucle (sin sonido, con reproducción automática; quieto si el celular pide menos movimiento) y «Conoce más» a Instagram: @matimedina.estilista y @stilo.24k. Contenido fijo en `lib/brands.ts`, sin edición desde el panel.
- Los videos son grabaciones de pantalla de Instagram, con la barra de estado recortada; van y vuelven para que el bucle no dé un salto. Están en `public/marcas/`.
- **El dominio no cambia** (`cortapp-phi.vercel.app`): el enlace de cada barbería se cambia desde las organizaciones, sin tocar Vercel.

### Pantallas públicas separadas (subida)
- `/<enlace>` es la **tienda** (portada), con un banner grande «Agenda tu corte» y la barra de abajo para agendar.
- `/<enlace>/agendar` es la **reserva**, con el banner «Visita nuestra tienda», el equipo, horarios y ubicación.
- Si la barbería no tiene tienda, la portada es directamente la de agendar. La dirección vieja `/<enlace>/tienda` lleva a la portada.
- Manual del dueño con capturas: https://claude.ai/artifact/Rd4RXjvE3kVYtcT1HoWEKz (privado; se comparte desde su menú Compartir).

### Fase 7: negocio (subida)
- **Solo el admin cobra y maneja la agenda.** El barbero ahora solo ve su agenda y le escribe al cliente por WhatsApp; ya no marca, cancela ni crea citas. El cliente sigue pudiendo cancelar o reprogramar desde su enlace, dentro del tiempo límite.
- **Caja → Nueva venta** (módulo Inventario y ventas): servicios y productos en una misma venta, cliente (buscador o nombre de paso), quién atendió, descuento con motivo, canje del premio de fidelización, notas.
  - Formas de pago: efectivo, transferencia, tarjeta y Mercado Pago; se puede dividir en dos. Con efectivo calcula el vuelto.
  - Los productos descuentan stock. Todo se valida en la base: precios reales, stock y que los pagos sumen el total.
  - **Cobrar una cita** desde la Agenda (botón «Cobrar»): llega con cliente, barbero y servicio; la cita queda atendida y suma su sello.
  - **Cobrar un pedido** de la tienda: queda entregado y pagado (no vuelve a descontar stock).
  - Comprobante de venta para térmica 58/80 mm, con descuento y formas de pago. **Anular** una venta devuelve el stock.
- **Comisiones** por barbero (ficha del barbero): para servicios y para productos, en **porcentaje o valor fijo**. Se calcula al cobrar y queda guardada en cada venta.
- **Caja → Cierre de caja**: lo vendido por forma de pago, efectivo al abrir, gastos en efectivo y cuánto debería haber; anotas lo que contaste y muestra si sobra o falta. Historial de cierres.
- **Caja → Gastos** (módulo Gastos e informes): fecha, categoría, detalle, monto, forma de pago y foto del recibo.
- **Informes**: hoy, esta semana, este mes, mes anterior o fechas a elección. Ventas, gastos, comisiones y **ganancia**; cómo te pagaron; por barbero (servicios, vendido, comisión); servicios y productos más vendidos; gastos por categoría; día a día. **Descargar Excel** para el contador.
- **Reservas hasta 7 días adelante** por defecto (se cambia en Agenda → Ajustes).

### Fase 6: contenido (subida)
- **Mi página** en el panel, con pestañas:
  - **Avisos**: avisos y promociones con fecha desde y hasta, imagen opcional; los «Importantes» salen como banner arriba de la página (módulo Noticias).
  - **Galería**: fotos del local, trabajos y productos, con descripción y categoría (hasta 60). En la página, filtro por categoría y visor a pantalla completa (módulo Galería).
  - **Reglas y datos**: las reglas y la política de datos se editan; cada guardado es una versión nueva con historial y se puede volver a la plantilla. Se guarda qué versión aceptó cada cliente al registrarse y en cada reserva.
  - **Compartir y QR**: enlace para copiar o mandar por WhatsApp, código QR para descargar, **cartel A4 para imprimir** con el QR y la vista previa del enlace.
- **Cerrar hoy** (en Inicio y en Mi página): con un toque nadie puede reservar hoy, la página muestra «Hoy estamos cerrados» con el motivo, y avisa cuántas citas había para escribirles. «Abrir de nuevo» lo deshace.
- **Vista previa al compartir** el enlace por WhatsApp o redes: imagen con el nombre, el eslogan y el color de la barbería.
- **Las páginas públicas se actualizan solas**: al volver a la pestaña y cada minuto, sin recargar ni borrar lo que el cliente ya eligió (y no mientras está escribiendo).
- Corrección: los plazos de la política de datos ahora son los de la Ley 25.326 (10 días corridos para acceso, 5 hábiles para rectificar o borrar).

### Fase 5: clientes y fidelización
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

### Negocio (Fase 7)
1. Ejecutar `sql/018_negocio.sql` y activar los módulos Inventario y ventas y Gastos e informes.
2. En la ficha de un barbero, poner comisión 50 % en servicios y $500 fijo por producto.
3. En la Agenda, tocar **Cobrar** en una cita: pagar en efectivo con vuelto. La cita debe quedar «Cobrada» y atendida, con su sello.
4. **Nueva venta** con un servicio y un producto con stock, dividiendo el pago (efectivo + transferencia). El stock debe bajar. Imprimir el comprobante.
5. Intentar cobrar con pagos que no suman el total: debe rechazarlo.
6. Anular una venta: el stock vuelve.
7. Registrar un gasto en efectivo y hacer el **Cierre de caja**: debe restar el gasto y mostrar si sobra o falta.
8. **Informes** del mes: revisar comisiones por barbero y descargar el Excel.
9. Entrar como barbero: solo debe ver su agenda, sin botones para marcar, cancelar ni cobrar.

### Contenido (Fase 6)
1. Ejecutar `sql/017_contenido.sql` y activar los módulos Noticias y Galería.
2. Mi página → Avisos: publicar uno «Importante» y una promoción. Deben verse en la página; con fecha «hasta» vencida, deben desaparecer solos.
3. Galería: subir varias fotos con distintas categorías; en la página, filtrar y abrir el visor.
4. Reglas y datos: cambiar una regla y publicar. En `/<enlace>/reglas` debe verse la versión nueva y en el historial la versión 1.
5. Inicio → **Cerrar hoy** con un motivo: la página dice «Hoy estamos cerrados» y no ofrece horas para hoy. **Abrir de nuevo**.
6. Compartir y QR: descargar el QR, escanearlo con el celular e imprimir el cartel. Mandar el enlace por WhatsApp y ver la vista previa.
7. Con la página de la barbería abierta en el celular, cambiar un precio en el panel: en menos de un minuto (o al volver a la pestaña) debe verse el precio nuevo.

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
| **Pago en línea** (cuando lo pidas) | Mercado Pago Checkout Pro en la tienda: cobra comisión solo por venta, sin mensualidad. |

### Pendientes que dependen de una fase posterior
- **Moneda por barbería:** hoy es ARS fija para todas. Hace falta si se vende CortApp en otro país.
- El ícono de la PWA es una "C" provisional generada por código.
