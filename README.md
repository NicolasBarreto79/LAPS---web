# L.A.P.S. — Liga Argentina de Pilotos de Simulators

Aplicación web oficial de **L.A.P.S.** construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion** y **Supabase** (PostgreSQL, Auth y Storage) para las plataformas **rFactor** y **Automobilista**.

## Reglas de Negocio Implementadas

- **Competencia exclusivamente individual**: toda la estructura de datos (SQL, tipos TypeScript, seeds, tablas, estadísticas, inscripción y panel administrativo) funciona por piloto individual. No existen tablas ni secciones de escuderías o equipos.
- **Método de pago único**: todas las inscripciones utilizan únicamente **Transferencia Bancaria** (`payment_method = 'transfer'` con comprobante en `receipt_url` y referencia en `transfer_reference`).
- **Animaciones de alto rendimiento**: Framer Motion configurado con `<MotionConfig reducedMotion="user">`, transiciones basadas en `transform` y `opacity`, y `layoutId` para filtros y pestañas.

## Arquitectura de Carpetas

```text
src/
  app/
    page.tsx                # Inicio (Hero, cuenta regresiva, calendario Lunes C1 / Martes C2)
    campeonatos/page.tsx    # Campeonatos Actuales, Proximos y Finalizados
    posiciones/page.tsx     # Tabla de posiciones individual por clase
    resultados/page.tsx     # Resultados semanales, vuelta rapida y sanciones
    estadisticas/page.tsx   # ROC League, Silver League, TP, maximos ganadores y titulos
    inscripcion/page.tsx    # Inscripcion + Transferencia Bancaria + WhatsApp Deep Link
    admin/
      login/page.tsx        # Acceso protegido al panel administrativo
      page.tsx              # CRUD campeonatos, resultados/sanciones, transferencias e historial
    layout.tsx
    globals.css
  components/
    branding/LapsCrest.tsx
    layout/Navbar.tsx
    layout/Footer.tsx
    motion/                 # MotionProvider, PageTransition, FadeIn, AnimatedTabs, Modal
    providers/StoreProvider.tsx
    home/ campeonatos/ posiciones/ resultados/ estadisticas/ inscripcion/ admin/
  config/league.ts          # Constantes de la liga, datos bancarios y calendario semanal
  data/                     # Datasets seed iniciales (T1-T57)
  lib/
    repository.ts           # Repositorio unificado (Supabase + fallback localStorage)
    utils.ts                # Utilidades, Deep Link WhatsApp y proxima fecha dinamica
    supabase/               # Clientes browser, server y storage de comprobantes
  types/laps.ts             # Contratos TypeScript estrictos
  middleware.ts             # Proteccion de ruta /admin
supabase/
  schema.sql                # Esquema PostgreSQL, RLS y bucket privado 'comprobantes'
  seed.sql                  # Datos iniciales para Supabase
```

## Requisitos y Variables de Entorno

- Node.js 20+
- npm 10+

Copiar `.env.example` a `.env.local` y completar según corresponda:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_LAPS_WHATSAPP=5491138452090
NEXT_PUBLIC_LAPS_BANK_ALIAS=LAPS.SIMRACING.ARG
NEXT_PUBLIC_LAPS_BANK_CBU=0000003100084920175632
NEXT_PUBLIC_LAPS_BANK_HOLDER=Liga Argentina de Pilotos de Simulators
NEXT_PUBLIC_LAPS_BANK_NAME=Banco Galicia / Cuenta Corriente en Pesos
NEXT_PUBLIC_LAPS_INSTAGRAM=https://instagram.com/lapssimracing
NEXT_PUBLIC_LAPS_YOUTUBE=https://youtube.com/@lapssimracing
NEXT_PUBLIC_LAPS_FACEBOOK=https://facebook.com/lapssimracing
```

### Doble Modo (Supabase / Demo Local)

- **Con Supabase configurado**: los datos, autenticación de `/admin` y subida de comprobantes al bucket privado `comprobantes` operan contra Supabase.
- **Sin credenciales de Supabase**: la aplicación inicia con los datos seed completos (`T1–T56` históricos, `T57` vigente, inscripciones de ejemplo) y persiste cambios en `localStorage` para probar el flujo completo, incluyendo `/inscripcion` y `/admin` en modo demo local.

## Configuración de Supabase

1. Crear un proyecto en Supabase.
2. En el SQL Editor, ejecutar `supabase/schema.sql`.
3. Ejecutar `supabase/seed.sql` para cargar los datos iniciales.
4. En **Authentication > Users**, crear el usuario administrador.
5. Registrar ese `user_id` en la tabla `public.admin_users`:

```sql
insert into public.admin_users (user_id, email, role)
values ('UUID-DEL-USUARIO', 'admin@tu-dominio.com', 'admin');
```

## Comandos

```bash
npm install
npm run dev        # Servidor de desarrollo en http://localhost:3000
npm run typecheck  # Verificacion estricta de TypeScript
npm run lint       # Analisis estatico ESLint
npm run build      # Compilacion de produccion
npm run start      # Servidor de produccion
```
