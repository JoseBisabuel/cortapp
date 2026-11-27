# CortApp

Software SaaS multi-barbería de NovaStudio: un solo código y una sola base de datos atienden a todas las barberías, aisladas entre sí. **Next.js 16 + Supabase**, desplegado en Vercel. Hecho para un cliente en **Argentina**.

- **Producción:** https://cortapp-phi.vercel.app
- **Repositorio:** https://github.com/JoseBisabuel/cortapp (rama `main`; cada push despliega)
- **Pendientes y pruebas manuales:** [PENDIENTES.md](PENDIENTES.md) — es la lista viva de lo que falta; léela primero.

> Si abres un chat nuevo para seguir trabajando: lee este README y `PENDIENTES.md`, y respeta las decisiones de la sección «Decisiones del dueño del producto».

---

## Estado

Fases 1 a 7 hechas y desplegadas. Falta la **Fase 8 (calidad)**.

| Fase | Contenido |
|---|---|
| 1 Base | Login por usuario, roles, super admin, multi-tenant con RLS, módulos, registro de actividad, marca. |
| 2 Configuración | Marca (logo, portada, color, redes), **una sede por barbería** con horario por bloques y por barbero, bloqueos, servicios, barberos, parámetros de agenda, imágenes en Storage. |
| 3 Agenda pública | Reserva en 4 pasos como invitado, disponibilidad en el servidor, anti-choque en la base, enlace seguro de la cita (ver, reprogramar, cancelar), `.ics`, WhatsApp `wa.me`, Turnstile opcional. |
| 4 Panel de agenda | Agenda día/semana, estados de la cita, cita manual, WhatsApp al cliente, avisos en tiempo real, notificaciones push (Web Push), menú con indicador animado. |
| 5 Clientes | Cuentas de clientes (usuario con sugerencias, celular = contraseña), «Mi cuenta», buscador, ficha, tarjeta de sellos, «el dueño también atiende». |
| 6 Contenido | «Mi página»: avisos y promociones, galería, reglas y política de datos versionadas, QR y cartel A4, «Cerrar hoy», imagen para compartir, páginas públicas que se actualizan solas. |
| 7 Negocio | Caja (ventas con pagos divididos, cobro de citas y pedidos, comprobante térmico, anulación), comisiones por barbero (porcentaje o fijo), gastos, cierre de caja, informes y Excel. |
| Extras | Tienda virtual con carrito y pedidos por WhatsApp, comprobante impreso formato argentino (no fiscal), pantallas públicas separadas (tienda y agendar), «Nuestras marcas», cambio de enlace de la barbería con enlaces anteriores. |

**Fase 8 pendiente** (ya hecho: revisión de permisos con `scripts/check-rls.mjs`, corrección de la dependencia `uuid`, Playwright instalado): pruebas automáticas de recorridos completos, accesibilidad, rendimiento, pantallas de error amigables, registro de errores y manual final.

## Decisiones del dueño del producto

Respétalas al seguir; fueron pedidas explícitamente.

- **Una sola sede por barbería** y un solo administrador (el dueño). El rol `admin_sede` sigue en el enum pero no se usa.
- **Solo el admin (dueño) cobra y gestiona citas.** El barbero solo ve su agenda y le escribe al cliente por WhatsApp. El cliente sí cancela o reprograma desde su enlace, dentro del tiempo límite.
- **Inicio de sesión sin elegir barbería:** el personal entra solo con usuario y contraseña (su usuario es único en todo el sistema). Los clientes entran por `/login?barberia=<enlace>`. Nunca se lista la barbería de otros.
- **El cliente solo mira:** sus citas y su tarjeta de sellos. Los sellos los maneja el dueño. Su contraseña es su celular (10 dígitos) y no la puede cambiar: pide el cambio y el dueño la cambia.
- **WhatsApp solo gratis** (`wa.me`). Nunca API de pago.
- **Moneda y hora fijas de Argentina:** pesos argentinos, `America/Argentina/Buenos_Aires` (UTC-3, sin horario de verano), celulares `+549` + 10 dígitos, Ley 25.326.
- **Tienda:** con una sola categoría se muestran los productos directo; con varias se elige primero la categoría. La portada pública es la tienda, con un banner grande «Agenda tu corte»; agendar es una pantalla aparte con un banner «Visita nuestra tienda». Nunca todo en la misma pantalla.
- **Comprobantes no fiscales** (letra X, «Documento no válido como factura»), térmica de 58 u 80 mm. La factura electrónica de ARCA queda para cuando el cliente tenga su alta.
- **Comisiones:** porcentaje o valor fijo, para servicios y para productos; se calculan al cobrar y quedan guardadas en cada venta.
- **«Nuestras marcas»:** contenido fijo en `lib/brands.ts` (no editable desde el panel).
- **Sin commits sueltos:** el dueño pide cuándo subir; se junta varios cambios en uno.

## Roles

| Rol | Qué hace |
|---|---|
| `super_admin` | NovaStudio: crea barberías, activa módulos, cambia enlaces, fija planes y límites. Entra por `/login` con su usuario. |
| `owner` | Dueño: configura todo, cobra, ve clientes, tienda, caja e informes. Con «Yo también atiendo» aparece como barbero. |
| `barbero` | Ve su agenda y escribe a sus clientes por WhatsApp. |
| `cliente` | Se registra en `/<enlace>/registro`; ve «Mi cuenta». |

## Módulos (se activan por barbería en `/superadmin`)

`agenda` (siempre), `tienda`, `fidelizacion`, `noticias`, `galeria`, `inventario_ventas` (Caja), `gastos_informes` (Gastos e Informes). Cada página y cada acción comprueba el módulo en el servidor; ocultar el menú es solo cosmético.

## Rutas públicas de una barbería

| Dirección | Qué es |
|---|---|
| `/<enlace>` | Tienda (portada) con banner para agendar. Sin tienda, es la pantalla de agendar. |
| `/<enlace>/agendar` | Reserva en 4 pasos, equipo, horarios, ubicación y banner a la tienda. |
| `/<enlace>/marcas` | «Nuestras marcas» (solo si la barbería tiene marcas en `lib/brands.ts`). |
| `/<enlace>/tienda/p/<id>` y `/tienda/carrito` | Producto y carrito. `/<enlace>/tienda` redirige a la portada. |
| `/<enlace>/registro` y `/mi-cuenta` | Registro y cuenta del cliente. |
| `/<enlace>/cita/<token>` | Ver, reprogramar o cancelar una cita. |
| `/<enlace>/reglas` y `/privacidad` | Textos legales (editables, con versiones). |

**Enlaces anteriores:** si una barbería cambia su enlace, el anterior y las variantes quedan en `slug_aliases` y redirigen al oficial conservando la página y los datos (`app/[slug]/layout.tsx`, `lib/slug-alias.ts`, `lib/slug-path.ts`). Se cambia en `/superadmin` → la barbería → **Enlace público**. El dominio de Vercel no se toca.

## Puesta en marcha (desarrollo)

1. **Supabase:** crea un proyecto en supabase.com.
2. **SQL:** en *SQL Editor* ejecuta **en orden** los 19 archivos de `sql/` (`001_schema.sql` … `019_enlaces_anteriores.sql`). Se pueden correr más de una vez. Si hay SQL nuevo, ejecútalo **antes** de subir el código que lo usa.
3. **Variables:** copia `.env.example` a `.env.local` y completa:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API; la service role es secreta y solo de servidor).
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` para las notificaciones push (se generan con `node -e "console.log(require('web-push').generateVAPIDKeys())"`). Opcional: `VAPID_SUBJECT`.
   - Opcional: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY` (captcha de Cloudflare; sin ellas queda apagado).
4. `npm install` y `npm run dev`.
5. **Primer super admin** (única forma de crearlo):
   ```
   node --env-file=.env.local scripts/bootstrap-super-admin.mjs <usuario> <contraseña> "<Nombre completo>"
   ```
   En PowerShell usa comillas simples si la contraseña tiene `$`.
6. Entra a `/login` con ese usuario: te lleva a `/superadmin`.

**Windows:** en `localhost` se mezclan las cookies de tus otros proyectos y puede salir el error 431. Abre CortApp en `http://127.0.0.1:3000` (ya está permitido en `next.config.ts`) o en una ventana de incógnito.

## Scripts y pruebas

| Comando | Para qué |
|---|---|
| `npm test` | Pruebas unitarias (`node --test`): disponibilidad, tienda y celulares, fiscal y textos legales, negocio, enlaces. |
| `npm run lint` · `npm run build` | Revisión y compilación. |
| `node --env-file=.env.local scripts/check-rls.mjs` | Revisión de seguridad: comprueba que sin sesión no se pueda leer ninguna tabla ni ejecutar funciones privadas. Solo lee. |
| `node --env-file=.env.local scripts/cambiar-super-admin.mjs 'actual' 'nuevo' 'contraseña' 'Nombre'` | Cambia usuario, nombre y contraseña del super admin. |

## Despliegue en Vercel

1. El repositorio está conectado: cada `git push` a `main` despliega.
2. Las variables del paso 3 de arriba deben estar en *Settings → Environment Variables*. Si agregas o cambias una, hace falta **Redeploy**.
3. Los videos de «Nuestras marcas» están en `public/marcas/` (van con el código).

## Cómo vender CortApp a una barbería nueva

1. `/superadmin` → **Nueva barbería**: nombre, enlace público, máximo de barberos y datos del dueño (usuario y contraseña inicial).
2. En el detalle activa los módulos que compró y registra plan, vencimiento y pago. Si el enlace debe ser otro, cámbialo en **Enlace público**.
3. Entrégale su usuario y contraseña (debe cambiarla). Compártele el manual (ver abajo) y `docs/manual-pwa.md`.
4. Si tiene marcas hermanas para mostrar, se cargan en `lib/brands.ts` por id de barbería.

## Manual del dueño

Está publicado como página privada: https://claude.ai/artifact/Rd4RXjvE3kVYtcT1HoWEKz (se comparte desde su menú *Compartir*). Corresponde a la primera barbería y **debe actualizarse** (nombre «Mati Medina | Estilista», enlace nuevo y los capítulos «Si cambia el enlace de tu página» y «Nuestras marcas»).

En `docs/manual/` están la fuente (`manual.html`) y los scripts de Playwright que sacan las capturas del panel con una cuenta de dueño (solo navegan y capturan; las capturas de clientes reemplazan los celulares reales por uno de ejemplo). Las imágenes no se guardan en el repo: se regeneran.

Los videos de «Nuestras marcas» se hicieron con `ffmpeg-static` desde grabaciones de pantalla de Instagram: se recortó la barra de estado (hora, señal, batería), sin audio, y van y vuelven para que el bucle no dé un salto.

## Estructura

- `app/` — rutas. `app/[slug]` público; `app/dashboard` panel del dueño y del barbero; `app/superadmin`; `app/api/auth`.
- `lib/actions/` — acciones del servidor (permisos, validación con zod, registro de actividad). `lib/*-data.ts` — lecturas.
- `components/` — `publico`, `tienda`, `agenda`, `clientes`, `negocio`, `pagina`, `config`, `superadmin`, `ui`.
- `sql/` — migraciones numeradas. `public/` — íconos, `sw.js` (push) y videos de marcas.
- `tests/` — pruebas unitarias de lógica pura (no importan nada que dependa de Next o de la base).

## Notas de diseño y seguridad

- **RLS en todas las tablas.** Lo público (reservar, comprar, registrarse) pasa por funciones SQL `security definer` que solo ejecuta la service role, con límites por IP y por celular y captcha opcional. La verificación de permisos se repite en cada acción del servidor.
- El anti-choque de citas lo garantiza la base (restricción de exclusión); precios, stock y pagos de ventas y pedidos los valida la base, no el navegador.
- Las URLs de imágenes se validan para que apunten solo a la carpeta de la propia barbería.
- Los textos legales se editan como texto plano (sin HTML) y cada guardado es una versión nueva; se guarda qué versión aceptó cada cliente.
- Las lecturas públicas usan la service role filtrando por barbería; el cliente con cuenta nunca lee directo de la base.
- El carrito vive en el celular del cliente (localStorage, uno por barbería); los precios que guarda son solo para mostrar.
- Las páginas públicas se refrescan solas (al volver a la pestaña y cada minuto), sin recargar ni borrar lo elegido.
