# Nomipaq Hub

Centraliza, sanea, valida y exporta las bases de empleados dispersas de la
organización para generar la **Base Maestra** que se carga en Nomipaq.

La aplicación importa archivos XLSX, consolida identidad y relación laboral,
resuelve revisiones, permite editar SDI/plaza en línea y descarga un archivo
por pagadora en XLSX y CSV (Windows-1252), además del reporte de empleados no
exportables.

## Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS** con estilo “Swiss Dark Elegant”
- **PostgreSQL** (Neon) + **Drizzle ORM**
- **Auth.js v5** (`next-auth`) con Credentials y sesión JWT
- **xlsx** + **iconv-lite** para la exportación Nomipaq
- **Vitest** para pruebas unitarias/integración y **Playwright** para E2E
- Despliegue previsto en **Vercel**

## Requisitos

- Node.js **20 o superior**
- npm 10+
- Una base PostgreSQL (Neon recomendado)

## Inicio local

```powershell
# 1. Instalar dependencias
npm install

# 2. Crear el archivo de entorno local
Copy-Item .env.example .env.local

# 3. Completar DATABASE_URL y AUTH_SECRET en .env.local
#    AUTH_SECRET se puede generar con:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# 4. Aplicar migraciones y catálogos
npm run db:migrate
npm run db:seed

# 5. Crear el primer usuario ADMIN
npm run create-admin

# 6. Levantar la aplicación
npm run dev
```

Abre <http://localhost:3000/login>.

## Variables de entorno

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL/Neon. |
| `AUTH_SECRET` | Sí | Secreto de Auth.js. Genera 32 bytes aleatorios en base64. |
| `AUTH_URL` | No | URL pública de la app. En Vercel se detecta automáticamente. |
| `NEXTAUTH_URL` | No | Compatibilidad con versiones anteriores de NextAuth. |
| `NEXTAUTH_SECRET` | No | Fallback de `AUTH_SECRET`; se recomienda usar solo `AUTH_SECRET`. |
| `NEXT_PUBLIC_APP_ENV` | No | `development` o `production`. |
| `BLOB_READ_WRITE_TOKEN` | No | Reservado para Vercel Blob. |
| `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY` | No | Reservado para jobs. |
| `SENTRY_DSN` | No | Observabilidad. |
| `AXIOM_TOKEN` / `AXIOM_DATASET` | No | Observabilidad. |

Nunca subas `.env.local` ni secretos al repositorio. `.env.example` sí se
versiona como plantilla.

## Base de datos y migraciones

El esquema vive en `lib/db/schema.ts` y las migraciones en `drizzle/`.

```powershell
# Generar una migración después de cambiar el esquema
npm run db:generate

# Aplicar migraciones pendientes
npm run db:migrate

# Insertar catálogos base (pagadoras, plazas, distritos, etc.)
npm run db:seed

# Limpiar datos de desarrollo conservando catálogos, usuarios y auditoría
npm run db:clean-dev
```

## Crear el primer ADMIN

Modo interactivo (la contraseña no se muestra en pantalla):

```powershell
npm run create-admin
```

Modo con argumentos:

```powershell
npm run create-admin -- --email admin@empresa.com --nombre "Administrador" --password "ClaveSegura123" --rol ADMIN
```

Opciones:

- `--email`, `--nombre`, `--password`, `--rol`
- `--actualizar` para cambiar nombre, rol o contraseña de una cuenta existente
- Roles válidos: `ADMIN`, `CAPTURISTA`, `AUDITOR`, `LECTURA`

La contraseña se almacena con hash **scrypt**; no es recuperable en texto plano.

## Roles y permisos

| Rol | Dashboard / Empleados | Importar / Exportar | Revisión | Usuarios | PII |
| --- | --- | --- | --- | --- | --- |
| `ADMIN` | Sí | Sí | Sí (edita) | Sí | Completa |
| `CAPTURISTA` | Sí | Sí | Sí (edita) | No | Completa |
| `AUDITOR` | Sí | No | Sí (solo lectura) | No | Completa |
| `LECTURA` | Sí | No | No | No | Enmascarada (`****1234`) |

El rol se revalida contra la base de datos en cada petición; desactivar o
cambiar el rol de una cuenta surte efecto sin esperar a que expire el JWT.

## Scripts

```powershell
npm run dev            # Servidor de desarrollo
npm run build          # Build de producción
npm run start          # Servir el build
npm run typecheck      # TypeScript sin emitir
npm run lint           # ESLint
npm run test           # Vitest en modo watch
npm run test:unit      # Pruebas unitarias
npm run test:integration
npm run format         # Prettier
npm run create-admin   # Alta/actualización de usuarios por CLI
```

## Pruebas

```powershell
npx tsc --noEmit
npx vitest run
npm run build
```

Las pruebas de integración usan `test/fixtures/*.xlsx` y `.env.local`. Los
fixtures con datos reales están ignorados por Git.

## Despliegue en Vercel

### 1. Preparar el repositorio

```powershell
git add .
git commit -m "feat: MVP Nomipaq Hub (fases 1-6)"
git branch -M main
git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
git push -u origin main
```

Antes del primer push verifica que `.env.local` **no** aparezca en
`git status`. El `.gitignore` ya excluye `.env*` y solo permite `.env.example`.

### 2. Importar el proyecto en Vercel

1. Entra a <https://vercel.com/new> e importa el repositorio de GitHub.
2. Framework Preset: **Next.js** (se detecta solo).
3. Build Command: `npm run build`.
4. Output Directory: dejar vacío (`.next` es el valor por defecto).
5. Install Command: `npm install`.
6. Node.js Version: **20.x** o superior.

### 3. Configurar variables de entorno en Vercel

En **Project Settings → Environment Variables** agrega para `Production`,
`Preview` y `Development`:

| Variable | Valor |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión de Neon (con `sslmode=require`). |
| `AUTH_SECRET` | Secreto de 32 bytes en base64 (distinto al local). |
| `AUTH_URL` | `https://<tu-dominio>.vercel.app` (opcional; Vercel lo detecta). |
| `NEXT_PUBLIC_APP_ENV` | `production` |

Genera un `AUTH_SECRET` nuevo para producción:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

No reutilices el secreto de desarrollo.

### 4. Ejecutar migraciones en producción

Vercel **no** ejecuta migraciones automáticamente. Aplícalas una vez contra la
base de producción desde tu máquina (o desde Neon SQL Editor):

```powershell
# Sobrescribe temporalmente DATABASE_URL para apuntar a producción.
# dotenv no pisa variables ya definidas, así que este valor tiene prioridad.
$env:DATABASE_URL="postgresql://usuario:password@host/db?sslmode=require"
npm run db:migrate
```

Si prefieres no exponer la cadena en la terminal, ejecuta los archivos
`drizzle/*.sql` en el SQL Editor de Neon en orden.

### 5. Crear el ADMIN de producción

Con la misma `DATABASE_URL` de producción:

```powershell
npm run create-admin -- --email admin@empresa.com --nombre "Administrador" --password "ClaveSegura123" --rol ADMIN
```

### 6. Primer acceso

1. Abre `https://<tu-dominio>.vercel.app/login`.
2. Inicia sesión con el correo y la contraseña del paso anterior.
3. Verifica el menú según el rol y que `LECTURA` vea la PII enmascarada.

### Notas de despliegue

- El driver de Neon requiere **Node runtime**. Las páginas y rutas que tocan
  base de datos declaran `export const runtime = "nodejs"`.
- Las sesiones son JWT de 8 horas; el rol se revalida contra la BD.
- Los archivos de exportación se generan en memoria y se descargan; no se
  persisten en el servidor.
- Si usas el plan gratuito de Neon, considera el cold start en la primera
  petición.

## Estructura del proyecto

```text
app/
  (app)/                 Área autenticada (sidebar + main)
    admin/usuarios/      Gestión de usuarios (solo ADMIN)
    empleados/           Tabla y ficha 360
    exportar/            UI + endpoint de descarga
    importar/            Wizard de importación
    revision/            Bandeja de revisión
  api/auth/              Endpoint de Auth.js
  login/                 Pantalla pública
components/              UI por dominio (admin, empleados, exportar, …)
lib/
  auth/                  Sesión, roles, PII, contraseñas, auditoría
  db/                    Esquema Drizzle y clientes Neon
  empleados/             Consultas de tabla y ficha
  importacion/           Motor de importación y saneamiento
  nomina/                Layout y exportación Nomipaq
drizzle/                 Migraciones SQL
scripts/                 Seed, limpieza, bootstrap de admin
test/                    Unitarias e integración
```

## Seguridad

- Contraseñas con `scrypt` (Node nativo) y comparación en tiempo constante.
- Rate limiting de login: 8 fallos por correo/IP en 15 minutos.
- Auditoría de login/logout, importación, exportación, edición de SDI/plaza,
  revisión y gestión de usuarios en `sesiones_auditoria`.
- PII enmascarada para `LECTURA` en tabla y ficha 360.
- Middleware edge-safe (solo JWT) + revalidación de rol en servidor.
