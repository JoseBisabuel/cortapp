# Manual: CortApp en la pantalla de inicio del celular y avisos de citas

CortApp **no se descarga de Google Play ni de App Store**. Se agrega desde el navegador, es gratis y queda con su ícono en la pantalla de inicio, como cualquier app.

Hay dos usos distintos:

| Quién | Qué agrega | Dirección | Al tocar el ícono abre |
|---|---|---|---|
| Dueño y barberos | El **panel** de CortApp | `https://cortapp-phi.vercel.app/login` | El panel (agenda, tienda...) |
| Clientes | La **página de la barbería** | `https://cortapp-phi.vercel.app/<enlace>` (ej. `/stilo24k`) | La página de la barbería, con su nombre |

---

## 1. Agregar a la pantalla de inicio

### Android (Chrome)
1. Abre la dirección en **Chrome**.
2. Toca el menú **⋮** (arriba a la derecha).
3. Elige **Instalar app** o **Agregar a la pantalla de inicio**.
4. Confirma. Aparece el ícono; ábrelo desde ahí.

### iPhone (Safari)
Debe ser **Safari**, con iOS 16.4 o superior.
1. Abre la dirección en **Safari**.
2. Toca **Compartir** (el cuadrado con la flecha hacia arriba).
3. Elige **Agregar a pantalla de inicio** y toca **Agregar**.
4. A partir de ahora abre CortApp **desde ese ícono**, no desde Safari.

> En iPhone, los avisos solo funcionan si CortApp se agregó así y se abre desde el ícono.

### Computador (Chrome o Edge)
Junto a la barra de direcciones aparece un ícono de **Instalar**. Púlsalo y confirma.

---

## 2. Activar los avisos de citas (dueño y barberos)

1. Abre CortApp **desde el ícono** e inicia sesión.
2. Entra a **Agenda** y baja hasta **Avisos de citas nuevas**.
3. Toca **Activar avisos en este dispositivo** y luego **Permitir**.
4. Hazlo en **cada** celular o computador donde quieras recibirlos.

Qué avisa:
- **Dueño:** citas nuevas, cancelaciones y reprogramaciones de todos los barberos, y pedidos nuevos de la tienda.
- **Barbero:** citas nuevas, cancelaciones y reprogramaciones **suyas**.

Con el panel abierto, además, suena un tono y aparece un aviso arriba a la derecha. El botón del parlante, junto a la campana, lo silencia.

---

## 3. Si no llegan los avisos

- Revisa que el permiso de notificaciones esté en **Permitir**: en los ajustes del teléfono → CortApp, o en el candado junto a la dirección en el navegador.
- Que no esté activo **No molestar** ni el ahorro extremo de batería.
- En iPhone, confirma que abres CortApp desde el ícono de inicio.
- En Agenda, toca **Desactivar** y luego **Activar avisos en este dispositivo** otra vez.

## Costo

Ninguno: no hay cuenta de desarrollador ni pago por avisos. Se usa el estándar gratuito Web Push.
