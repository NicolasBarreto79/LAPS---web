# Despliegue de L.A.P.S. en Cloudflare Workers Free

Guía operativa para desplegar y mantener la plataforma web oficial de **L.A.P.S.** en **Cloudflare Workers Free** (costo USD \$0/mes) bajo una **cuenta independiente `INOVA - LAPS`** administrada con el correo institucional de **INOVA**, manteniendo el **dominio a nombre del cliente** y la **propiedad total de sus datos**.

---

## 1. Arquitectura resultante

- **Frontend (Static Assets en CDN):** Next.js 15 App Router compilado con `@opennextjs/cloudflare`. Las páginas públicas son shells cliente servidas como *Static Assets* desde el CDN de Cloudflare (**0 ms CPU Worker** y **sin descontar cuota diaria de requests**).
- **Backend (API Routes + Middleware):** Cloudflare Worker (`.open-next/worker.js`) con `nodejs_compat`.
- **Persistencia híbrida:**
  - **Cloudflare KV (`LAPS_KV`):** snapshot público CMS (`laps:cms_snapshot`: campeonatos, historial, banners, textos, WhatsApp, horarios, URLs). Lectura frecuente, tolera consistencia eventual, **sin PII**.
  - **Cloudflare D1 (`LAPS_DB`):** tabla `registrations` (escritura atómica, integridad única por `receipt_code`, protección de datos personales) y tabla `cms_backups` (respaldos automáticos pequeños; los respaldos CMS mayores a 80 KB se guardan en KV en `laps:backup:pre_clear` para respetar el límite de 100 KB por sentencia SQL en D1).
  - **Fallback local automático:** en desarrollo (`npm run dev`) sigue leyendo/escribiendo `.laps-data/store.json`.
- **Live Timing (`38.180.185.183:33999`):** conexión HTTP/1.1 directa sobre **`cloudflare:sockets`** (módulo ESM nativo en `workerd`, evita Error 1003 de `fetch()` a IP literal y puerto no estándar), sin tocar el servidor de rFactor. Incluye caché de corta duración (60 s para récords, 15 s para telemetría en vivo) + Cloudflare Cache API y pausa automática del polling cuando la pestaña está oculta.
- **Autenticación y seguridad:** cookies HMAC-SHA256 vía Web Crypto (`crypto.subtle`), **fail-closed** en producción si faltan secretos, rate limiting en login (10 intentos / 15 min), PII de inscripciones oculto en `GET /api/store` público, validación `zod` y anti open-relay en `send-templates`.

---

## 2. Estrategia de titularidad y creación de la cuenta `INOVA - LAPS`

### 2.1 Modelo de aislamiento por cliente
- **Perfil institucional:** INOVA inicia sesión en [dash.cloudflare.com](https://dash.cloudflare.com/) con su correo institucional (activar **2FA obligatorio**).
- **Cuenta independiente `INOVA - LAPS`:** se crea una cuenta separada dentro del perfil de INOVA (o se renombra la cuenta dedicada) llamada exactamente **`INOVA - LAPS`**.
  - **Beneficios:** aislamiento total de Workers, KV, D1, secretos, logs y cuotas gratuitas (100.000 requests/día exclusivas para L.A.P.S., sin afectar a otros clientes de INOVA).
- **Propiedad del cliente:**
  - El **dominio** permanece registrado a nombre del cliente en su registrador (NIC Argentina, Namecheap, etc.).
  - Los **datos** (campeonatos, historial e inscripciones) pertenecen al cliente y son exportables en cualquier momento mediante `npm run backup:remote` (JSON con checksum SHA-256).

### 2.2 Crear la cuenta independiente
1. Ingresar a [dash.cloudflare.com](https://dash.cloudflare.com/) con el correo institucional de INOVA (si aún no existe el perfil, registrarse en el **plan Free — USD \$0**, **sin cargar tarjeta de crédito**).
2. En el menú superior izquierdo (selector de cuentas) → **Create account** (o en **Manage Account → Account Name**) crear/nombrar la cuenta como **`INOVA - LAPS`**.
3. Activar **Two-Factor Authentication (2FA)** en **My Profile → Authentication**.
4. Copiar el **Account ID** de **`INOVA - LAPS`** (visible en la barra derecha de *Workers & Pages* o en la URL del dashboard).
   - Como el correo institucional de INOVA administrará múltiples cuentas de clientes, **siempre** se debe seleccionar explícitamente `INOVA - LAPS` usando la variable `CLOUDFLARE_ACCOUNT_ID` en la terminal y en GitHub Secrets.

### 2.3 API Token de mínimo privilegio para GitHub Actions
En **My Profile → API Tokens → Create Token → Create Custom Token**:
- **Account Resources:** `Include → Specific account → INOVA - LAPS` *(no usar "All accounts")*.
- **Zone Resources:** `Include → All zones from an account → INOVA - LAPS` *(opcional, solo si se gestiona DNS desde CI)*.
- **Permissions:**
  - `Account → Workers Scripts → Edit`
  - `Account → Workers KV Storage → Edit`
  - `Account → D1 → Edit`
  - `Account → Account Settings → Read`

En el repositorio privado de GitHub (**Settings → Secrets and variables → Actions**), cargar:
- `CLOUDFLARE_API_TOKEN` *(el token creado arriba)*
- `CLOUDFLARE_ACCOUNT_ID` *(el Account ID de `INOVA - LAPS`)*

### 2.4 Procedimiento de transferencia eventual al cliente
Si en el futuro el cliente decide administrar directamente su infraestructura:
- **Opción A (transferencia de cuenta — más simple):** en `INOVA - LAPS → Manage Account → Members → Invite`, invitar al correo del cliente con rol **Super Administrator**, esperar que acepte y luego quitar el usuario de INOVA y rotar `LAPS_ADMIN_SECRET` / `LAPS_ADMIN_PASSWORD` / API Tokens.
- **Opción B (migración a cuenta nueva del cliente):** ejecutar `npm run backup:remote`, entregar el archivo JSON (con SHA-256) y acceso al código fuente, desplegar en la nueva cuenta y actualizar los 2 nameservers en el registrador del dominio del cliente.

---

## 3. Aprovisionamiento de KV y D1 (una sola vez)

Desde la PC autorizada de INOVA, en la carpeta del proyecto:

```powershell
# PowerShell 5.1 (Windows) — apuntar explícitamente a la cuenta INOVA - LAPS
npx wrangler login
$env:CLOUDFLARE_ACCOUNT_ID="<ACCOUNT_ID_DE_INOVA_LAPS>"
npx wrangler whoami
```

Confirmar en la salida de `wrangler whoami` que aparece la cuenta **`INOVA - LAPS`** con su Account ID exacto.

### 3.1 Crear namespace KV (`LAPS_KV`)
```powershell
npx wrangler kv namespace create LAPS_KV
```
Copiar el `id` devuelto y pegarlo en `wrangler.jsonc` reemplazando `REPLACE_WITH_CLIENT_KV_NAMESPACE_ID`.

### 3.2 Crear base D1 (`LAPS_DB`)
```powershell
npx wrangler d1 create laps-simracing-db
```
Copiar el `database_id` devuelto y pegarlo en `wrangler.jsonc` reemplazando `REPLACE_WITH_CLIENT_D1_DATABASE_ID`.

> **Nota:** `LAPS_KV` y `LAPS_DB` en el plan Free no requieren tarjeta de crédito.

---

## 4. Primer despliegue remoto de prueba (`*.workers.dev`)

Antes de conectar el dominio real del cliente, se publica en el subdominio gratuito `https://laps-simracing-web.<subdominio>.workers.dev` para validar todo en el edge real de Cloudflare.

### 4.1 Verificar build local
```powershell
npm run typecheck
npm run lint
npm run cf:build
```

### 4.2 Aplicar migraciones y migrar datos locales sin pérdida
```powershell
# Confirmar que CLOUDFLARE_ACCOUNT_ID sigue apuntando a INOVA - LAPS
npm run db:migrate:remote
npm run store:migrate:remote -- --confirm
```
Verificar que la salida reporte exactamente el total de registros (campeonatos, campeones históricos, estadísticas de pilotos e inscripciones).

### 4.3 Cargar secretos de producción (nunca en Git)
Generar una clave aleatoria segura de 32 bytes (64 chars hex):
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Cargar los secretos obligatorios en el Worker de `INOVA - LAPS` *(el panel Admin permanece bloqueado `fail-closed` con HTTP 503 hasta que estos 3 secretos estén cargados)*:
```powershell
npx wrangler secret put LAPS_ADMIN_EMAIL
npx wrangler secret put LAPS_ADMIN_PASSWORD   # mínimo 10 caracteres
npx wrangler secret put LAPS_ADMIN_SECRET     # mínimo 32 caracteres (hex generado arriba)
```

Opcionales (si se activa envío automático de templates de pintura con Resend):
```powershell
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put LAPS_FROM_EMAIL
```

### 4.4 Publicar el Worker de prueba (requiere autorización previa)
```powershell
npm run cf:deploy
```
*(Si es la primera vez en `INOVA - LAPS`, Cloudflare pedirá elegir un subdominio gratuito `*.workers.dev`, por ejemplo `inova-laps`.)*

### 4.5 Checklist de validación remota en `*.workers.dev`
- [ ] `/`, `/calendario`, `/campeonatos`, `/estadisticas`, `/live-timing`, `/inscripcion` responden `HTTP 200` sin errores de consola.
- [ ] `/resultados` responde `HTTP 404`.
- [ ] `GET /api/store` público devuelve `X-Laps-Store: cloudflare-kv-d1` y `registrations: []` (sin fuga de PII).
- [ ] `PUT /api/store` y `DELETE /api/store` sin cookie devuelven `401`.
- [ ] `GET /api/live-timing` devuelve `X-Laps-Transport: cloudflare-socket`, datos reales de `38.180.185.183:33999` y `X-Laps-Cache: HIT` en la segunda llamada inmediata.
- [ ] `/admin/login` inicia sesión con las credenciales cargadas por `wrangler secret put` y muestra todas las inscripciones migradas desde D1.
- [ ] Monitorear CPU en tiempo real durante pruebas/carrera:
  ```powershell
  npx wrangler tail --format json
  ```
  Revisar `outcome` (debe ser `"ok"`, nunca `"exceededCpuLimit"`) y `cpuTime`.

> **Importante:** después de validar el primer despliegue de prueba, confirmar en GitHub Actions que `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` estén cargados y ejecutar `Deploy Production` únicamente de forma manual escribiendo `DEPLOY`.

---

## 5. Vincular el dominio personalizado del cliente (DNS + SSL)

El dominio sigue **100% a nombre del cliente**; solo se delega el DNS a la zona dentro de `INOVA - LAPS`:

1. En el dashboard de `INOVA - LAPS` → **Add a site** → cargar el dominio del cliente (`tuliga.com.ar` / `.com`) → elegir plan **Free (USD \$0)**.
2. Entregar al cliente los **2 nameservers** asignados por Cloudflare para que los actualice en su registrador (NIC Argentina / Namecheap / etc.).
3. Una vez que el dominio figure **Active** en `INOVA - LAPS`, ir a **Workers & Pages → `laps-simracing-web` → Settings → Domains & Routes → Add → Custom Domain** y agregar:
   - `tuliga.com.ar`
   - `www.tuliga.com.ar`
4. En **SSL/TLS → Overview**, seleccionar **Full (strict)** y en **Edge Certificates** activar **Always Use HTTPS**.

---

## 6. Backup, restauración y rollback

Siempre con `$env:CLOUDFLARE_ACCOUNT_ID="<ACCOUNT_ID_DE_INOVA_LAPS>"` activo:

### Backup manual a archivo local (JSON con SHA-256)
```powershell
# Local (emulación)
npm run backup:local

# Producción (INOVA - LAPS)
npm run backup:remote
```
Los archivos se guardan en `backups/` (ignorado por Git). Se recomienda resguardar una copia cifrada externa y entregar copias periódicas al cliente.

### Restauración
```powershell
# Local
node scripts/restore-cloudflare.mjs --local --file backups/<archivo>.json

# Producción (requiere confirmación explícita)
node scripts/restore-cloudflare.mjs --remote --confirm --file backups/<archivo>.json
```

### Rollback rápido del Worker (código)
```powershell
npx wrangler deployments list
npx wrangler rollback
```

### Rollback de base D1 (Time Travel nativo de Cloudflare)
Cloudflare D1 incluye restauración punto-en-el-tiempo (hasta 7 días en plan Free):
```powershell
npx wrangler d1 time-travel info LAPS_DB
npx wrangler d1 time-travel restore LAPS_DB --timestamp="<ISO-8601>"
```

---

## 7. Límites del plan Cloudflare Workers Free

| Recurso | Límite Free | Consumo estimado L.A.P.S. |
| --- | --- | --- |
| Requests dinámicos Worker | 100.000 / día | ~2.000–8.000 / día (10 espectadores Live Timing con caché 15 s) |
| Static Assets (HTML/CSS/JS/imágenes) | Ilimitados | 0 cuota Worker |
| Tamaño Worker (gzip) | 3.072 KiB (3 MB) | **1.637 KiB** (medido en `wrangler deploy --dry-run`) |
| CPU por request | 10 ms | Monitorear en prod con `npx wrangler tail` |
| KV lecturas / escrituras | 100.000 lec/día · 1.000 esc/día · 1 GB | < 500 lec/día · < 50 esc/día · ~108 KB |
| D1 lecturas / escrituras | 5 M filas/día · 100 K esc/día · 5 GB | < 100 filas/día · < 20 esc/día · < 1 MB |

> **Nota sobre costos:** la infraestructura completa se mantiene en **USD \$0/mes** dentro del plan Free. Si en picos de carrera `wrangler tail` llegara a reportar `exceededCpuLimit` (límite 10 ms), el único upgrade opcional sería Workers Paid (**USD \$5/mes**, 30 s CPU), que nunca debe contratarse sin autorización previa.
