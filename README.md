# Vigía — control de acceso

Monorepo con tres aplicaciones:

- `apps/web` — consola en **Svelte**. Es el cliente web.
- `apps/api` — **Node.js + Express**. API REST, autenticación y **Socket.io**.
- `apps/mobile` — cliente **Flutter / Android** que publica el GPS por sockets.

La base es **MongoDB Atlas**.

Express entrega la API y, cuando el frontend está compilado, también la consola. En desarrollo, Vite sirve Svelte en el puerto 5173 y reenvía `/api` y `/socket.io` hacia Express en el puerto 4000.

## Requisitos

- Node.js 20 o superior
- Un clúster de MongoDB Atlas

## Configuración de Atlas

1. Crea un clúster y un usuario de base de datos.
2. En Network Access permite tu IP (en clase puedes usar `0.0.0.0/0` solo para pruebas).
3. Copia la cadena de conexión. El nombre de la base debe ser `vigia`, por ejemplo:
   `mongodb+srv://usuario:password@cluster.mongodb.net/vigia?retryWrites=true&w=majority`
4. Si la contraseña tiene `@`, `#` u otros símbolos, codifícalos en la URL (`@` es `%40`).

## Arranque

```bash
cp .env.example .env
npm install
npm run dev
```

En Windows, si no tienes `cp`:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Abre http://localhost:5173. Para cerrarlo: `npm stop`.

En la misma red Wi-Fi, la API imprime una línea `API para el celular`. Esa URL (`http://IP-DE-ESTA-PC:4000`) es la que usa el teléfono. La consola también abre en `http://IP-DE-ESTA-PC:5173`.

La primera vez, si la base está vacía, se cargan datos de demostración:

| Correo | Contraseña | Rol |
| --- | --- | --- |
| ana@vigia.local | Vigia123! | Administrador |
| luis@vigia.local | Vigia123! | Operador |

Para volver a sembrar, vacía las colecciones en Atlas y reinicia la API. `SEED=false` en `.env` lo desactiva.

## Producción en un solo puerto

```bash
npm run build
npm start
```

Express publica la consola y la API en http://localhost:4000. Ese modo sirve para una máquina propia. En Vercel la consola y la API son dos proyectos del mismo repositorio, porque el celular necesita una URL HTTPS pública y los sockets no pueden vivir dentro del sitio estático.

## Publicar el monorepo en Vercel

Necesitas **dos proyectos** del mismo repo. El celular habla solo con el proyecto API (HTTPS + WebSocket). La consola es estática y apunta a esa API con `VITE_API_URL`.

En ambos proyectos activa **Include source files outside of the Root Directory** (Settings → General). Sin eso falla el `npm install` del monorepo.

### 1. API (obligatoria para móviles)

| Ajuste | Valor |
| --- | --- |
| Root Directory | `apps/api` |
| Fluid compute | Activo (`apps/api/vercel.json` ya lo pide) |
| Framework | Other / Node |

Variables de entorno del proyecto API:

| Variable | Valor |
| --- | --- |
| `MONGODB_URI` | Cadena Atlas con base `vigia` |
| `JWT_SECRET` | Clave larga de producción |
| `CLIENT_ORIGIN` | `https://TU-CONSOLA.vercel.app` |
| `TIME_ZONE` | `America/Mexico_City` |
| `REDIS_URL` | **Recomendada** (Marketplace Redis/Upstash) |

En Atlas → Network Access permite `0.0.0.0/0` (las IP de Vercel cambian).

URL pública: `https://TU-API.vercel.app`

- Login móvil: `POST /api/auth/login`
- Salud / contrato: `GET /api/health` (incluye bloque `mobile`)
- Socket: mismo host, path `/socket.io`, solo `transports: ['websocket']`
- Apps nativas **no envían Origin**; la API las acepta

`SEED` puede omitirse en el primer deploy. Luego `SEED=false`.

### 2. Consola web

| Ajuste | Valor |
| --- | --- |
| Root Directory | `apps/web` |
| Build env | `VITE_API_URL=https://TU-API.vercel.app` (sin `/` final) |

Si cambias la URL de la API, vuelve a desplegar la consola para hornear el nuevo valor.

### Sockets desde un móvil

```js
io('https://TU-API.vercel.app', {
  auth: { token },
  path: '/socket.io',
  transports: ['websocket'] // obligatorio en Vercel
});
```

Sin `REDIS_URL`, consola y teléfono pueden caer en instancias distintas y no verse. Con Redis, `device:update`, `geofence:event` y `access:event` llegan a todos. En Hobby la función corta a los 60 s; el cliente debe reconectar (la consola ya lo hace).

Comprobación rápida tras el deploy: abre `https://TU-API.vercel.app/api/health` desde el teléfono. Si responde JSON con `"ok": true`, el backend ya es alcanzable.

## Qué hace el sistema

- Operadores y administradores inician sesión con JWT.
- Credenciales (tarjeta, QR o PIN), puntos de acceso y permisos por día y horario.
- La validación concede o niega el paso y siempre escribe la bitácora.
- El horario de los permisos usa `TIME_ZONE` (por defecto `America/Mexico_City`).
- El mapa usa **Leaflet + OpenStreetMap**. No hay recorrido simulado: solo GPS real (`navigator.geolocation` o el sensor del teléfono).
- Los administradores dibujan **geocercas circulares** sobre ese mapa. Cada fix evalúa entradas/salidas y las emite en vivo.
- El panel y la bitácora muestran lecturas de credencial y cruces de geocerca.

## Cliente Android

La app está en `apps/mobile`. Usa el GPS físico del teléfono, dibuja el recorrido y lo publica por WebSocket. El servidor por defecto es `https://controlaccesos-one.vercel.app`. En Vercel el socket solo admite el transporte `websocket`, en la ruta `/socket.io`.

```bash
cd apps/mobile
flutter pub get
flutter build apk --release
```

El APK queda en `apps/mobile/build/app/outputs/flutter-apk/app-release.apk`. El proyecto de Vercel tiene que ser la API (`apps/api`), con Fluid activo y **Attack Challenge Mode desactivado** (si no, el celular recibe HTML 403). Una app nativa no envía `Origin` y el backend la acepta. Define `REDIS_URL` si consola y teléfono deben verse entre instancias.

## Contrato del socket

1. `POST /api/auth/login` con `{ "email", "password" }` y guarda `token`.
2. Conecta Socket.io a `https://controlaccesos-one.vercel.app` con `auth: { "token": "<jwt>" }`, `path: "/socket.io"` y `transports: ["websocket"]`.
3. Lee el GPS del teléfono y emite `device:location` cuando cambie la posición:

```json
{
  "deviceKey": "uuid-estable-del-telefono",
  "name": "Patrulla 2",
  "lat": 19.4326,
  "lng": -99.1332,
  "accuracy": 12,
  "source": "movil"
}
```

4. Escucha `devices:snapshot` al conectar y `device:update` para mover los marcadores.
5. Escucha `geofences:snapshot`, `geofence:update`, `geofence:remove` y `geofence:event` (`enter` / `exit`) para dibujar zonas y reaccionar a cruces.
6. `access:validate` sigue disponible para un lector real: `{ "code", "accessPointId", "source": "movil" }`. El acuse trae `granted` y `reason`. La consola web ya no simula lecturas.

### REST de geocercas

| Método | Ruta | Quién | Uso |
| --- | --- | --- | --- |
| `GET` | `/api/geofences` | autenticado | Listar zonas |
| `POST` / `PATCH` / `DELETE` | `/api/geofences` | admin | Crear, editar o borrar |
| `GET` | `/api/geofence-events` | autenticado | Bitácora de entradas/salidas |
| `GET` | `/api/geofence-events/summary` | autenticado | Contadores del día |
