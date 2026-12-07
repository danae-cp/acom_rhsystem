# ADRs Aprobados — Decisiones de Arquitectura (No Re-decidir)

> **Instrucción para la IA:** estos ADRs están aprobados por el arquitecto. 
> NO propongas alternativas salvo que detectes un bloqueo técnico real, 
> y en ese caso documéntalo como "ADR-000-X: revisión solicitada".

---

## ADR-001: Driver PostgreSQL en Vercel Serverless

**Decisión:** `@neondatabase/serverless` como driver principal, con fallback documentado a `pg` + PgBouncer si se migra de proveedor.

**Contexto:** La app corre en Vercel Functions (Node runtime) y conecta a PostgreSQL externo vía `DATABASE_URL`.

**Justificación:**
- `@neondatabase/serverless` usa HTTP/WebSocket, no mantiene conexiones TCP persistentes → ideal para cold starts.
- Compatible con Drizzle ORM sin cambios de código.
- Si se migra a Supabase: usar `pg` + connection string con `?pgbouncer=true&connection_limit=1`.

**Reglas derivadas (obligatorias):**
- **Runtime:** todas las rutas que toquen DB usan `export const runtime = 'nodejs'` (nunca Edge).
- **Conexión por función:** `max: 1` en el pool. Vercel escala horizontalmente; no necesitamos pool grande por instancia.
- **Timeout:** `statement_timeout = 15s` en la conexión.
- **Migraciones:** ejecutadas desde CI o script local, **nunca** desde una Vercel Function (evita bloqueos).
- **Health check:** endpoint `/api/health/db` con query trivial (`SELECT 1`), separado del health check de app.

**Consecuencias aceptadas:**
- Latencia ligeramente mayor vs conexión TCP directa (~5-10ms por query), compensada por eliminación de cold-start de pool.
- Si en el futuro se requiere transacción larga (>15s) → mover a job en cola, no a request.

---

## ADR-002: Estrategia de Colas y Jobs Largos

**Decisión:** **Inngest** como orquestador principal. Fallback: **QStash** si Inngest no cumple SLA.

**Contexto:** Importar un XLSX de 50k filas excede el timeout de Vercel Functions. Se requiere chunking con reintentos y visibilidad.

**Justificación:**
- Inngest tiene SDK nativo para Next.js (Route Handler en `/api/inngest`), maneja retries, idempotencia y `step.run()` con estado persistente.
- UI de monitoreo incluida (crítico para operación).
- QStash es más simple pero menos observable.
- **Cron de Vercel** solo para jobs triviales (limpieza, recálculo de vistas); no para importaciones.

**Reglas derivadas:**
- **Endpoint de importación** (`/api/importar`) solo recibe `{ blobUrl, hash, hojaOrigen }` y **encola** el trabajo; retorna `loteId` inmediatamente.
- **Job `procesar-lote`** en Inngest: ejecuta `step.run('parse-chunk', ...)` por cada chunk de 500-1000 filas con `step.sleep()` entre chunks si hay rate limits de DB.
- **Idempotencia:** el job usa `loteId` como idempotency key; reejecutar no duplica.
- **UI:** suscripción a estado del lote vía polling cada 2s o Server-Sent Events (SSE) en `/api/importar/lotes/[id]/stream`.
- **Dead letter:** lotes en `ERROR` tras 3 reintentos quedan visibles en `/importar/lotes` con acción "reintentar".

**Consecuencias aceptadas:**
- Dependencia de servicio externo (Inngest). Si falla, las importaciones se pausan pero los datos ya promovidos no se corrompen.
- Se requiere cuenta con límite de steps/ejecuciones monitoreado.

---

## ADR-003: Motor de Mapeo de Columnas

**Decisión:** **Enfoque híbrido:** diccionario canónico con autodetección + UI de confirmación obligatoria.

**Contexto:** Las hojas tienen esquemas distintos (`LEON` 21 cols, `COLIMA` 23, `GDL` 24, `TEPIC` 23) y sinónimos (`USUARIO`/`ESTATUS`/`NO EMPLEADO`).

**Justificación:**
- **Mapeo 100% automático por heurística:** rápido pero frágil → riesgo de importar `USUARIO` como `curp` por error.
- **Mapeo 100% manual:** seguro pero tedioso → fricción operativa.
- **Híbrido:** la IA autodetecta por sinónimos, pero el usuario **confirma o ajusta** en el Wizard antes de procesar. Balance entre velocidad y control.

**Reglas derivadas:**
- Diccionario en `lib/importacion/diccionario-canonico.ts` con sinónimos por campo:
  ```ts
  {
    no_empleado_original: ['USUARIO','ESTATUS','NO EMPLEADO','NO. EMPLEADO','USUARIO/ESTATUS'],
    email: ['CORREO PERSONAL','CORREO ELECTRONICO','EMAIL'],
    nombre_completo_raw: ['NOMBRE COMPLETO','NOMBRE'],
    // ...
  }
  ```
- **Normalización de encabezados:** trim → uppercase → strip acentos (`NFD` + regex `\p{Diacritic}`) → colapsar espacios.
- **Score de confianza:** si el match es por sinónimo exacto → `confianza: ALTA`; si es parcial (Levenshtein < 3) → `confianza: MEDIA` (requiere confirmación); si no hay match → `confianza: NINGUNA` (campo vacío, usuario elige).
- **Persistencia:** cada confirmación se guarda en `mapeos_importacion(contexto_id, hoja_origen, campo_canonico, columna_origen, version)`.
- **Versionado:** si el usuario cambia un mapeo, se crea nueva `version`; los lotes viejos conservan su versión original.
- **Nunca** silenciar columnas faltantes: si un campo obligatorio (`nombre_completo_raw`) no tiene columna asignada → bloqueo en Wizard.

**Consecuencias aceptadas:**
- Requiere UI de mapeo cuidada (Fase 4). En la primera importación de cada hoja, el usuario invierte ~2-3 min; luego es "Guardar plantilla" → reutilizable.
- Si la fuente cambia de columnas, el mapeo guardado falla visiblemente (mejor que fallar silenciosamente).

---

## ADR-004: Estrategia de Identidad de Persona (Deduplicación)

**Decisión:** **CURP como llave primaria de identidad**. Fallback en cascada: CURP → (RFC + fecha_nacimiento) → (NSS + nombre completo normalizado) → persona nueva marcada "PROVISIONAL".

**Contexto:** Los datos vienen de fuentes con calidad variable; hay CURPs inválidas o faltantes, NSS con `.0`, nombres invertidos.

**Justificación:**
- **CURP:** es el identificador oficial único en México, validable por regex y dígito verificador.
- **RFC + fecha_nacimiento:** el RFC de persona física contiene fecha de nacimiento, permite verificación cruzada.
- **NSS:** único por persona pero puede cambiar al cambiar de patrón (aunque IMSS mantiene el mismo NSS de por vida), válido como fallback.
- **Ningún match:** crear persona PROVISIONAL que debe consolidarse manualmente (nunca auto-fusionar por nombre solo).

**Reglas derivadas:**
- `UNIQUE(curp)` en `personas` (nullable si se permite provisional).
- Al importar, orden de búsqueda:
  1. `SELECT * FROM personas WHERE curp = $1` → si hay match, usar.
  2. Si no hay CURP válida: `SELECT * FROM personas WHERE rfc = $1 AND fecha_nacimiento = $2`.
  3. Si no hay RFC: `SELECT * FROM personas WHERE nss = $1 AND nombre_normalizado = $2`.
  4. Si no hay match: `INSERT personas (estado = 'PROVISIONAL')`.
- **Normalización de nombre para comparación:** uppercase, strip acentos, colapsar espacios, ordenar tokens alfabéticamente (para tolerar nombres invertidos).
- **UI de conciliación** (`/conciliacion`): muestra personas PROVISIONAL candidatas a fusionar con personas completas, con diff lado a lado. La fusión es **manual y auditada** (nunca automática).
- **Función `fusionar_personas(id_a, id_b, motivo)`:** mueve relaciones, movimientos, contactos; marca `id_b` como `FUSIONADA_EN: id_a`; registra en `audit_log`.
- **PROHIBIDO:** auto-fusionar por nombre solo.

**Consecuencias aceptadas:**
- Habrá personas PROVISIONAL que requieren trabajo manual. Se asume como costo de calidad de datos.
- Si una fuente trae CURP incorrecta (ej. `SAEJ931020BEA`), esa persona no se puede fusionar automáticamente → se reporta en conciliación.

---

## ADR-005: Autenticación y Roles

**Decisión:** **NextAuth.js v5 (Auth.js)** con provider **Credentials + Google Workspace** (opcional). Roles en tabla propia, no en JWT únicamente.

**Contexto:** App interna con roles ADMIN, CAPTURISTA, AUDITOR, LECTURA. PII sensible requiere control fino.

**Justificación:**
- **Clerk:** excelente UX pero costoso por MAU y menos control sobre el flujo de datos PII.
- **Supabase Auth:** atado a Supabase; si se usa Neon, no aplica.
- **NextAuth:** open source, autocontenido, compatible con cualquier Postgres, sesiones controlables.
- **Roles en tabla:** permite cambios sin re-login (crítico para revocar acceso urgente).

**Reglas derivadas:**
- **Tabla `usuarios`** (separada de `personas`): `id, email, nombre, rol, activo, created_at`.
- **Tabla `sesiones_auditoria`:** registra login/logout con IP y user_agent.
- **Sesión JWT** con `rol` en claims; middleware revalida contra tabla cada 5 min (o en acciones críticas).
- **Middleware Next.js** (`middleware.ts`): protege rutas por rol.
  - `/admin/*` → solo ADMIN
  - `/auditoria/*` → ADMIN, AUDITOR
  - `/importar/*`, `/exportar` → ADMIN, CAPTURISTA
  - `/empleados`, `/conciliacion`, `/vacaciones` → todos los roles autenticados
- **Enmascaramiento PII por rol:**
  - LECTURA: `CURP → ****1234`, `CLABE → ****5678`.
  - CAPTURISTA: ve completo en su contexto, enmascarado en otros.
  - AUDITOR: ve completo (read-only).
  - ADMIN: ve completo.
- **Función helper `maskPII(valor, rol)`** compartida cliente/servidor.
- **Endpoints críticos** (exportación, fusión, promoción) registran `usuario_id` en `audit_log`.
- **Rate limiting** con `@upstash/ratelimit` en `/api/auth/*` y `/api/exportar/*`.
- **No usar Edge middleware para queries DB**; el middleware solo valida JWT y redirige; la query a `usuarios` se hace en server components o API.

**Consecuencias aceptadas:**
- Autogestión de usuarios (sin self-signup). ADMIN crea cuentas.
- Si se requiere SSO empresarial futuro → se agrega provider sin cambiar el modelo.

---

## ADR-006: Almacenamiento de Archivos Fuente

**Decisión:** **Vercel Blob** para archivos subidos, con retención de 90 días y hash SHA256 persistido en `lotes_importacion`.

**Contexto:** Vercel Functions tienen límite ~4.5MB en body. Los XLSX pueden excederlo.

**Justificación:**
- Vercel Blob: integrado, sin configurar S3 aparte, URL firmadas de subida directa desde el cliente.
- Retención 90 días cubre casos de auditoría operativa sin acumular costos.
- Hash SHA256 como idempotency key incluso si el blob se borra.

**Reglas derivadas:**
- **Flujo de upload:**
  1. Cliente solicita `POST /api/importar/presigned-url` → retorna URL firmada de Vercel Blob.
  2. Cliente sube el archivo **directo a Blob** (no pasa por Vercel Function).
  3. Cliente notifica `POST /api/importar/lote` con `{ blobUrl, hash, nombreArchivo }`.
  4. Función valida hash, crea lote y encola job (ADR-002).
- **Cálculo de hash:** SHA256 calculado en el cliente antes de subir, validado en el servidor descargando el blob.
- **Retención:** cron semanal elimina blobs >90 días **solo si** el lote está en `PROMOVIDO` o `CANCELADO`. Los lotes en `ERROR` retienen archivo indefinidamente.
- **Reemplazo:** si el hash ya existe en `lotes_importacion`, la API retorna el lote existente con warning; el usuario puede forzar con `?force=true` (queda auditado).
- **Backup:** los `raw_json` en `staging_importacion` son el respaldo permanente de los datos; el blob es solo el archivo fuente.

**Consecuencias aceptadas:**
- Costo de storage de Vercel Blob monitoreado.
- Si Vercel Blob falla, las importaciones se bloquean pero los datos ya importados no se afectan.

---

## ADR-007: Estrategia de Testing

**Decisión:** **Vitest para unitarios/integración** + **Playwright para e2e de rutas críticas**. Cobertura mínima 80% en `lib/importacion/` y `lib/nomina/`.

**Contexto:** Las reglas de negocio son el activo principal; un bug en saneamiento de NSS puede corromper nómina.

**Justificación:**
- Vitest: rápido, compatible con Next.js, permite testing de funciones puras sin levantar DB.
- Playwright: e2e real (auth, importación completa, exportación) → detecta regresiones de UI.
- **No TDD estricto** en UI exploratoria, pero **TDD obligatorio** en reglas críticas.

**Reglas derivadas:**
- **Reglas con test obligatorio (no negociable):**
  1. `sanitizarNSS`, `sanitizarCURP`, `sanitizarRFC`, `sanitizarCLABE`, `sanitizarCP`.
  2. `parsearFecha` (con casos `12//05/2029`, `-`, `MEGON`).
  3. `splitEstatus` (con `MEGM4OCCT0102 //MEGE3COLT0181`).
  4. `generarNoEmpleadoOficial` (unicidad, concurrencia).
  5. `calcularSaldoVacaciones` (con ledger real).
  6. `buscarPersonaPorIdentificadores` (cascada CURP→RFC+Nac→NSS+Nombre).
  7. `mapearColumnas` (con sinónimos reales de la plantilla).
  8. `construirLayoutNomipaq` (con golden file de layout esperado).
- **Fixtures:** `/test/fixtures/plantilla-general.xlsx` (tu archivo real) + `/test/fixtures/nomipaq-expected.xlsx` (golden file).
- **Integración:** tests contra Postgres local (docker-compose) con migraciones aplicadas.
- **CI:** GitHub Actions corre Vitest + Playwright + lint + typecheck en cada PR.

**Consecuencias aceptadas:**
- Más tiempo en setup inicial, pero el costo de un bug en producción es mayor.

---

## ADR-008: Observabilidad y Errores

**Decisión:** **Sentry** para tracking de errores + **Axiom** (o Vercel Logs) para logs estructurados. **Nunca loggear PII completa.**

**Contexto:** Auditable + serverless requiere trazabilidad de fallos sin exponer datos sensibles.

**Justificación:**
- Sentry: integración con Next.js, captura de stack traces, breadcrumbs.
- Axiom: búsqueda en logs de alta cardinalidad (lote_id, usuario_id).
- Vercel Logs: fallback nativo, retención corta.

**Reglas derivadas:**
- **Enmascaramiento obligatorio en logs:**
  - CURP: `XXXX######XXXXXX` + solo últimos 2 chars.
  - RFC: primeros 4 chars + `***`.
  - NSS: `****1234` (últimos 4).
  - CLABE/CUENTA: `****5678`.
- **Función `loggerSafe(obj)`** que aplica enmascaramiento antes de `console.log`/Sentry.
- **Contexto de log obligatorio:** `lote_id`, `usuario_id`, `request_id` en cada log.
- **Sentry filters:** scrubbing de PII configurado en `sentry.config.ts`.
- **Alertas:** errores en `procesar-lote` y `exportar-nomipaq` → notificación Slack.

**Consecuencias aceptadas:**
- Costo de Sentry/Axiom monitoreado. Para MVP: Sentry free + Vercel Logs.

---

## 📌 Tabla resumen de ADRs

| ADR | Decisión | Impacto |
|---|---|---|
| 001 | `@neondatabase/serverless` + Node runtime | Infra DB |
| 002 | Inngest para jobs largos | Importación |
| 003 | Mapeo híbrido (autodetect + confirmación) | Wizard |
| 004 | CURP como llave + cascada fallback | Identidad |
| 005 | NextAuth + roles en tabla | Seguridad |
| 006 | Vercel Blob + SHA256 | Storage |
| 007 | Vitest + Playwright, TDD en reglas críticas | Calidad |
| 008 | Sentry + Axiom, enmascaramiento PII en logs | Observabilidad |

> **Instrucción final para la IA:** estos ADRs son contratos. Si al ejecutar una fase detectas que un ADR no es viable (ej. Inngest no soporta X), **detente y reporta** con propuesta de revisión (`ADR-002-rev`). No cambies la decisión unilateralmente.