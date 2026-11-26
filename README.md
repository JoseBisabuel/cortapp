# CortApp

Software SaaS multi-barbería de NovaStudio: un solo código y una sola base de datos atienden a todas las barberías, aisladas entre sí. Next.js 16 + Supabase.

## Estado

**Fase 1 (Base)**: autenticación por usuario, roles, super admin, multi-tenant con RLS, sedes, módulos, registro de actividad, marca y pie de página.

**Fase 2 (Configuración)**: perfil y marca de la barbería (logo, portada, color, redes), sedes con horario semanal por bloques y por barbero, bloqueos de agenda, servicios (precio COP y duración, activables por sede), barberos (varias sedes, foto, bio, cambio de contraseña por el admin) y parámetros de la agenda. Imágenes en Storage público con carpeta por barbería.

**Fase 3 (Perfil público y agenda)**: tarjeta digital en `/<enlace>` (estado abierto/cerrado, sedes en lista desplegable, servicios, equipo, horarios, mapa), reserva en 4 pasos como invitado, disponibilidad calculada en el servidor, anti-choque garantizado en la base (restricción de exclusión), enlace seguro de la cita para verla, reprogramarla o cancelarla, captcha opcional (Cloudflare Turnstile), `.ics` y Google Calendar, y confirmación por WhatsApp (`wa.me`). Administradores de sede creados por el dueño. Pruebas unitarias de disponibilidad: `npm test`.

## Roles

| Rol | Qué hace |
|---|---|
| `super_admin` | NovaStudio: crea barberías, activa módulos, fija límites de barberos y sedes. |
| `owner` | Dueño general: ve y configura todas las sedes. |
| `admin_sede` | Administra una sede (permisos solo sobre ella). |
| `barbero` | Ve su agenda; puede trabajar en varias sedes. |
| `cliente` | Se registra en la barbería (Fase 5). Su contraseña es su celular y solo el admin la cambia. |

**Inicio de sesión:** Barbería → Usuario → Contraseña. El usuario es único dentro de cada barbería, así que una misma persona puede ser cliente en varias. Si un cliente intenta entrar a una barbería donde no está registrado, se le ofrece registrarse allí. El super admin entra por `/login?acceso=nova` (sin pedir barbería).

## Puesta en marcha

1. **Supabase**: crea un proyecto en supabase.com.
2. **SQL**: en *SQL Editor* ejecuta, en este orden, `sql/001_schema.sql`, `002_rls_policies.sql`, `003_seed_modules.sql`, `004_rate_limit.sql`, `005_usuario_por_barberia.sql`, `006_configuracion.sql`, `007_storage.sql`, `008_citas.sql`, `009_reprogramar.sql`. Se pueden correr dos veces sin problema.
3. **Variables**: copia `.env.example` a `.env.local` y completa URL, anon key y service role key (Project Settings → API).
4. `npm install` y `npm run dev`.
5. **Primer super admin** (única forma de crearlo):
   ```
   node --env-file=.env.local scripts/bootstrap-super-admin.mjs <usuario> <contraseña> "<Nombre completo>"
   ```
6. Entra a `/login?acceso=nova` con ese usuario; te lleva a `/superadmin`.

## Despliegue en Vercel

1. Sube el repositorio a GitHub e impórtalo en Vercel.
2. Agrega las tres variables de `.env.example` (la service role key solo como variable del servidor).
3. Despliega. Cada `git push` vuelve a desplegar.
4. Si hay migraciones SQL nuevas, ejecútalas en Supabase **antes** de subir el código que las usa.

## Cómo vender CortApp a una barbería nueva

1. Entra a `/superadmin` → **Nueva barbería**.
2. Escribe el nombre, el enlace público (slug), el máximo de barberos y de sedes, y los datos del dueño (usuario y contraseña inicial).
3. En el detalle de la barbería activa los módulos que compró y registra plan, vencimiento y estado de pago.
4. Entrégale al dueño su usuario y contraseña; debe cambiarla al entrar. Compártele `docs/manual-pwa.md` para instalar la app.

## Notas de diseño

- **WhatsApp es gratuito**: se usan enlaces `wa.me` con el mensaje prellenado. No hay API de pago.
- Los permisos se validan en la base de datos (RLS) y otra vez en cada acción del servidor.
- El límite de intentos de login vive en la base de datos (`rate_limits`).
- Notificaciones push gratuitas (Web Push) llegan en la Fase 4; ver `docs/manual-pwa.md`.
