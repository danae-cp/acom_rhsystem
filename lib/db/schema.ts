import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { RolUsuario } from "../auth/permisos";
import type { FilaSaneada } from "../importacion/promotor";
import { ESTATUS_EMPLEADO } from "../nomina/estatus-empleado";

/**
 * ============================================================
 * ESQUEMA CANÓNICO — Nomipaq Hub (Fase 1)
 * ============================================================
 * Reglas de tipado obligatorias (ADR + Prompt Maestro §4.2):
 *  - NSS, CP, CUENTA, CLABE, No. Empleado, FOLIO => VARCHAR/TEXT
 *    (NUNCA enteros; se preservan ceros a la izquierda).
 *  - SDI y salarios => NUMERIC(12,4).
 *  - CURP es la llave de identidad principal; si falta => RFC + fecha_nacimiento.
 *
 * Vocabulario canónico: docs/context/glosario-negocio.md
 * Catálogos (fuente de verdad): docs/context/catalogos-seed.sql
 *
 * NOTA: Las tablas de otros ADRs (usuarios, sesiones_auditoria, audit_log,
 * lotes_importacion, staging_importacion, mapeos_importacion) se agregan en
 * sus fases correspondientes (2, 5 y 6). No pertenecen a la Fase 1.
 * ============================================================
 */

// ---------------------------------------------------------------------------
// CATÁLOGOS (seed: docs/context/catalogos-seed.sql)
// ---------------------------------------------------------------------------

/**
 * Contextos / pagadoras: la entidad que paga la nómina.
 * (Megon, Intela/Anaya, Empleados con pagadora, Otros, Control, Nóminas)
 */
export const contextos = pgTable("contextos", {
  id: uuid("id").primaryKey().defaultRandom(),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
  razonSocial: text("razon_social"),
  rfcPagadora: varchar("rfc_pagadora", { length: 13 }),
  activo: boolean("activo").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Plazas: ubicación operativa (COLIMA, LEON, GDL, TEPIC...). */
export const plazas = pgTable("plazas", {
  id: uuid("id").primaryKey().defaultRandom(),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
});

/** Distritos: subdivisión de plaza (LOPEZ_MATEOS, ESTADIO, BARRANCA...). */
export const distritos = pgTable(
  "distritos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    codigo: text("codigo").notNull(),
    nombre: text("nombre").notNull(),
    plazaId: uuid("plaza_id")
      .notNull()
      .references(() => plazas.id),
  },
  (t) => [
    uniqueIndex("distritos_codigo_plaza_uq").on(t.codigo, t.plazaId),
    index("distritos_plaza_id_idx").on(t.plazaId),
  ],
);

/** Catálogo de estados: abreviatura operativa -> código numérico oficial 1..32. */
export const catalogoCodigosEstado = pgTable("catalogo_codigos_estado", {
  codigoOperativo: text("codigo_operativo").primaryKey(),
  codigoNumerico: smallint("codigo_numerico").notNull().unique(),
  estado: text("estado").notNull(),
});

/**
 * Mapeo de abreviaturas observadas en la plantilla -> estado oficial.
 * (COL->9, LEO->12, GDL->15, TEP->18). Separado porque la abreviatura de la
 * fuente NO siempre coincide con la abreviatura ISO del estado.
 */
export const mapeoAbreviaturaFuente = pgTable("mapeo_abreviatura_fuente", {
  abreviaturaFuente: text("abreviatura_fuente").primaryKey(),
  estadoCodigoNumerico: smallint("estado_codigo_numerico").references(
    () => catalogoCodigosEstado.codigoNumerico,
  ),
  descripcion: text("descripcion"),
});

/** Estatus operativos (catálogo cerrado, glosario). */
export const catalogoEstatusOperativo = pgTable("catalogo_estatus_operativo", {
  codigo: text("codigo").primaryKey(),
  descripcion: text("descripcion").notNull(),
});

// ---------------------------------------------------------------------------
// PERSONA (identidad)
// ---------------------------------------------------------------------------

/**
 * Identidad única de una persona física. CURP como llave de identidad principal.
 * Fallback en cascada (ADR-004): CURP -> (RFC + fecha_nacimiento) ->
 * (NSS + nombre normalizado) -> persona PROVISIONAL.
 */
export const personas = pgTable(
  "personas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // CURP: 18 caracteres. UNIQUE nullable (permite personas PROVISIONAL sin CURP).
    curp: varchar("curp", { length: 18 }).unique(),
    // RFC persona física: 13 caracteres.
    rfc: varchar("rfc", { length: 13 }),
    // NSS: 11 dígitos, SIEMPRE como texto (ceros a la izquierda).
    nss: varchar("nss", { length: 11 }),

    apellidoPaterno: text("apellido_paterno"),
    apellidoMaterno: text("apellido_materno"),
    nombres: text("nombres"),
    nombreCompleto: text("nombre_completo"),
    // Normalización para comparación de identidad (uppercase, sin acentos,
    // tokens ordenados alfabéticamente).
    nombreNormalizado: text("nombre_normalizado"),

    fechaNacimiento: date("fecha_nacimiento"),
    sexo: varchar("sexo", { length: 1 }),
    lugarNacimiento: text("lugar_nacimiento"),

    // CONFIRMADA | PROVISIONAL | EN_REVISION | FUSIONADA
    estadoIdentidad: text("estado_identidad").notNull().default("PROVISIONAL"),
    // Si la persona fue fusionada en otra (ADR-004), apunta a la sobreviviente.
    fusionadaEn: uuid("fusionada_en").references((): any => personas.id, {
      onDelete: "set null",
    }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Índices de soporte a la cascada de identidad (ADR-004).
    index("personas_rfc_nac_idx").on(t.rfc, t.fechaNacimiento),
    index("personas_nss_nombre_idx").on(t.nss, t.nombreNormalizado),
    index("personas_nombre_normalizado_idx").on(t.nombreNormalizado),
  ],
);

// ---------------------------------------------------------------------------
// USUARIOS Y AUDITORÍA (Fase 5 — ADR-005)
// ---------------------------------------------------------------------------

/**
 * Cuentas de acceso al sistema. Separadas de `personas`: un usuario puede no
 * ser un empleado y viceversa.
 *
 * El rol vive en la tabla (no solo en el JWT) para poder revocar/ajustar
 * permisos sin esperar a que expire la sesión; las capas servidor revalidan
 * contra esta tabla.
 */
export const usuarios = pgTable(
  "usuarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 254 }).notNull().unique(),
    nombre: text("nombre").notNull(),
    rol: text("rol").$type<RolUsuario>().notNull().default("LECTURA"),
    activo: boolean("activo").notNull().default(true),
    passwordHash: text("password_hash").notNull(),
    ultimoAcceso: timestamp("ultimo_acceso", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("usuarios_rol_idx").on(t.rol),
    index("usuarios_activo_idx").on(t.activo),
  ],
);

/**
 * Bitácora de login/logout y de acciones críticas. `usuarioId` es nullable
 * porque un intento fallido puede no corresponder a una cuenta existente.
 */
export const sesionesAuditoria = pgTable(
  "sesiones_auditoria",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    email: varchar("email", { length: 254 }).notNull(),
    // LOGIN | LOGOUT | LOGIN_FALLIDO | LOGIN_BLOQUEADO | ALTA_USUARIO |
    // IMPORTACION | EDICION_SDI | ASIGNACION_PLAZA | REVISION_RESUELTA | ...
    evento: text("evento").notNull(),
    exito: boolean("exito").notNull().default(true),
    ip: text("ip"),
    userAgent: text("user_agent"),
    detalle: text("detalle"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("sesiones_auditoria_usuario_idx").on(t.usuarioId, t.createdAt),
    index("sesiones_auditoria_email_idx").on(t.email, t.createdAt),
    index("sesiones_auditoria_evento_idx").on(t.evento, t.createdAt),
  ],
);

// ---------------------------------------------------------------------------
// RELACIÓN LABORAL (vínculo persona <-> pagadora/plaza)
// ---------------------------------------------------------------------------

/** Estatus editable del empleado (Ficha 360 / control de registros). */
export const estatusEmpleadoEnum = pgEnum("estatus_empleado", ESTATUS_EMPLEADO);

export const relacionesLaborales = pgTable(
  "relaciones_laborales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    // Pagadora (contexto).
    contextoId: uuid("contexto_id").references(() => contextos.id, {
      onDelete: "set null",
    }),
    plazaId: uuid("plaza_id").references(() => plazas.id, {
      onDelete: "set null",
    }),
    distritoId: uuid("distrito_id").references(() => distritos.id, {
      onDelete: "set null",
    }),

    // No. Empleado original: inmutable, tal cual viene de la fuente (ej. MEGE3COLT0165).
    noEmpleadoOriginal: varchar("no_empleado_original", { length: 64 }),
    // No. Empleado oficial: <Línea><Estado 1..32>-<Consecutivo 5> (ej. 115-00001).
    noEmpleadoOficial: varchar("no_empleado_oficial", { length: 64 }).unique(),

    // SDI (Salario Diario Integrado) y SDI IDSE: NUMERIC(12,4).
    sdi: numeric("sdi", { precision: 12, scale: 4 }),
    sdiIdse: numeric("sdi_idse", { precision: 12, scale: 4 }),

    puesto: text("puesto"),

    fechaAlta: date("fecha_alta"),
    fechaBaja: date("fecha_baja"),
    fechaReingreso: date("fecha_reingreso"),

    // Estatus operativo (catálogo cerrado: ACTIVO, ESPERA_AUDITORIA, ...).
    estatusOperativo: text("estatus_operativo")
      .notNull()
      .default("ESPERA_AUDITORIA"),
    // Estatus editable y acotado a los cuatro valores operativos de la Ficha 360.
    estatusEmpleado: estatusEmpleadoEnum("estatus_empleado")
      .notNull()
      .default("INACTIVO"),

    // Movimientos IDSE / layout Nomipaq. Se conservan como datos de captura
    // además del ledger append-only `movimientos_imss`.
    folioAlta: varchar("folio_alta", { length: 64 }),
    fechaMovimientoAlta: date("fecha_movimiento_alta"),
    fechaModificacionSalario: date("fecha_modificacion_salario"),
    nuevoSdi: numeric("nuevo_sdi", { precision: 12, scale: 4 }),
    folioModificacion: varchar("folio_modificacion", { length: 64 }),
    fechaMovimientoModificacion: date("fecha_movimiento_modificacion"),
    folioBaja: varchar("folio_baja", { length: 64 }),
    fechaMovimientoBaja: date("fecha_movimiento_baja"),
    sdiActual: numeric("sdi_actual", { precision: 12, scale: 4 }),
    folioReingreso: varchar("folio_reingreso", { length: 64 }),
    fechaMovimientoReingreso: date("fecha_movimiento_reingreso"),

    // Fuente de origen (megon_ingreso_cliente, anaya_ingreso, ...).
    fuente: text("fuente"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("relaciones_persona_idx").on(t.personaId),
    index("relaciones_contexto_idx").on(t.contextoId),
    index("relaciones_plaza_idx").on(t.plazaId),
    index("relaciones_no_empleado_original_idx").on(t.noEmpleadoOriginal),
  ],
);

// ---------------------------------------------------------------------------
// HISTORIAL DE ESTATUS DEL EMPLEADO (ledger append-only)
// ---------------------------------------------------------------------------

/**
 * Cada cambio del estatus editable queda registrado con fecha, usuario y
 * estatus anterior/nuevo. Nunca se actualiza ni se borra: es el historial que
 * responde "desde cuándo" está activo, incapacitado o inactivo.
 */
export const historialEstatusEmpleado = pgTable(
  "historial_estatus_empleado",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    relacionLaboralId: uuid("relacion_laboral_id")
      .notNull()
      .references(() => relacionesLaborales.id, { onDelete: "cascade" }),
    estatusAnterior: estatusEmpleadoEnum("estatus_anterior"),
    estatusNuevo: estatusEmpleadoEnum("estatus_nuevo").notNull(),
    fechaCambio: timestamp("fecha_cambio", { withTimezone: true })
      .notNull()
      .defaultNow(),
    usuarioId: uuid("usuario_id").references(() => usuarios.id, {
      onDelete: "set null",
    }),
    usuarioEmail: text("usuario_email"),
    motivo: text("motivo"),
  },
  (t) => [
    index("historial_estatus_relacion_idx").on(
      t.relacionLaboralId,
      t.fechaCambio,
    ),
  ],
);

// ---------------------------------------------------------------------------
// NÓMINA (registros por periodo, importados desde el desglose de nómina)
// ---------------------------------------------------------------------------

/**
 * Un registro de nómina por relación laboral y periodo.
 *
 * Los campos replican exactamente las columnas del desglose operativo de
 * Nomipaq. No se agregan columnas de identidad: la relación laboral se resuelve
 * al importar (RFC / NSS / nombre) y queda como llave foránea.
 */
export const nominaRegistros = pgTable(
  "nomina_registros",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    relacionLaboralId: uuid("relacion_laboral_id")
      .notNull()
      .references(() => relacionesLaborales.id, { onDelete: "cascade" }),
    periodoDe: date("periodo_de").notNull(),
    periodoA: date("periodo_a").notNull(),
    periodicidadPago: varchar("periodicidad_pago", { length: 30 }).notNull(),
    diasPagados: numeric("dias_pagados", { precision: 8, scale: 2 })
      .notNull()
      .default("0"),
    nDf: numeric("n_df", { precision: 8, scale: 2 }).notNull().default("0"),
    nDt: numeric("n_dt", { precision: 8, scale: 2 }).notNull().default("0"),
    nFaltas: numeric("n_faltas", { precision: 8, scale: 2 })
      .notNull()
      .default("0"),
    salarioReal: numeric("salario_real", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    descansoTrabajado: numeric("descanso_trabajado", {
      precision: 14,
      scale: 4,
    })
      .notNull()
      .default("0"),
    diaFestivo: numeric("dia_festivo", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    rally: numeric("rally", { precision: 14, scale: 4 }).notNull().default("0"),
    ventas: numeric("ventas", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    bonoTpQiora: numeric("bono_tp_qiora", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    referido: numeric("referido", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    totalPercepcion: numeric("total_percepcion", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    sd: numeric("sd", { precision: 14, scale: 4 }).notNull().default("0"),
    faltas: numeric("faltas", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    medioDia: numeric("medio_dia", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    incapacidadEnfermedad: numeric("incapacidad_enfermedad", {
      precision: 14,
      scale: 4,
    })
      .notNull()
      .default("0"),
    incapacidadAccidente: numeric("incapacidad_accidente", {
      precision: 14,
      scale: 4,
    })
      .notNull()
      .default("0"),
    infonavit: numeric("infonavit", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    ajusteInfonavit: numeric("ajuste_infonavit", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    fonacot: numeric("fonacot", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    prontoPago: numeric("pronto_pago", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    herramienta: numeric("herramienta", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    vehiculo: numeric("vehiculo", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    almacen: numeric("almacen", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    prestamos: numeric("prestamos", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    totalDeduccion: numeric("total_deduccion", { precision: 14, scale: 4 })
      .notNull()
      .default("0"),
    total: numeric("total", { precision: 14, scale: 4 }).notNull().default("0"),
  },
  (t) => [
    index("nomina_registros_relacion_idx").on(t.relacionLaboralId),
    index("nomina_registros_periodo_idx").on(t.periodoDe, t.periodoA),
    // Una relación laboral solo tiene un registro por periodo. La reimportación
    // actualiza los importes mediante UPSERT en lugar de duplicar la nómina.
    uniqueIndex("nomina_registros_relacion_periodo_uq").on(
      t.relacionLaboralId,
      t.periodoDe,
      t.periodoA,
    ),
  ],
);

// ---------------------------------------------------------------------------
// STAGING DE REVISIÓN (Fase 4.6)
// ---------------------------------------------------------------------------

/**
 * Filas rechazadas por la importación. Se guardan para que el usuario pueda
 * corregir CURP/RFC/NSS/Plaza desde `/revision` y promoverlas sin volver a
 * subir el archivo.
 *
 * `datos` guarda la `FilaSaneada` completa (jsonb) para conservar domicilio,
 * banco, fechas y demás campos capturados. Al resolver la fila se marca
 * `resuelto = true` (no se borra, para conservar la traza).
 */
export const registrosRevision = pgTable(
  "registros_revision",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lote: text("lote").notNull(),
    filaOrigen: integer("fila_origen").notNull(),
    pagadoraCodigo: text("pagadora_codigo"),
    datos: jsonb("datos").$type<FilaSaneada>().notNull(),
    /** JSON array con los códigos de error que impidieron la importación. */
    motivos: text("motivos").notNull(),
    resuelto: boolean("resuelto").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("registros_revision_lote_fila_uq").on(t.lote, t.filaOrigen),
    index("registros_revision_pendientes_idx").on(t.resuelto),
  ],
);

// ---------------------------------------------------------------------------
// DATOS DE CONTACTO (one-to-one)
// ---------------------------------------------------------------------------

export const datosContacto = pgTable("datos_contacto", {
  id: uuid("id").primaryKey().defaultRandom(),
  personaId: uuid("persona_id")
    .notNull()
    .unique()
    .references(() => personas.id, { onDelete: "cascade" }),
  telefonoPrincipal: varchar("telefono_principal", { length: 20 }),
  telefonoSecundario: varchar("telefono_secundario", { length: 20 }),
  email: varchar("email", { length: 254 }),
  emailSecundario: varchar("email_secundario", { length: 254 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// DOMICILIOS (one-to-many)
// ---------------------------------------------------------------------------

export const domicilios = pgTable(
  "domicilios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    // FISCAL | PARTICULAR
    tipo: text("tipo").notNull().default("PARTICULAR"),
    calle: text("calle"),
    numeroExterior: varchar("numero_exterior", { length: 20 }),
    numeroInterior: varchar("numero_interior", { length: 20 }),
    colonia: text("colonia"),
    // CP: 5 dígitos exactos, SIEMPRE texto (ceros a la izquierda).
    codigoPostal: varchar("codigo_postal", { length: 5 }),
    ciudad: text("ciudad"),
    municipio: text("municipio"),
    estado: text("estado"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("domicilios_persona_idx").on(t.personaId),
    index("domicilios_cp_idx").on(t.codigoPostal),
  ],
);

// ---------------------------------------------------------------------------
// DATOS BANCARIOS (one-to-one)
// ---------------------------------------------------------------------------

export const datosBancarios = pgTable("datos_bancarios", {
  id: uuid("id").primaryKey().defaultRandom(),
  personaId: uuid("persona_id")
    .notNull()
    .unique()
    .references(() => personas.id, { onDelete: "cascade" }),
  banco: text("banco"),
  // CLABE: 18 dígitos exactos, SIEMPRE texto.
  clabe: varchar("clabe", { length: 18 }),
  // CUENTA: solo dígitos, SIEMPRE texto (ceros a la izquierda).
  cuenta: varchar("cuenta", { length: 20 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ---------------------------------------------------------------------------
// IDENTIFICACIONES (one-to-many)
// ---------------------------------------------------------------------------

export const identificaciones = pgTable(
  "identificaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    // INE | PASAPORTE | LICENCIA | CEDULA_PROFESIONAL | OTRO
    tipo: text("tipo").notNull(),
    numero: varchar("numero", { length: 64 }),
    fechaVencimiento: date("fecha_vencimiento"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("identificaciones_persona_idx").on(t.personaId)],
);

// ---------------------------------------------------------------------------
// MOVIMIENTOS IMSS (append-only)
// ---------------------------------------------------------------------------

/**
 * Historial de movimientos de seguridad social (ALTA, BAJA,
 * MODIFICACION_SALARIO, REINGRESO). Append-only: nunca se sobreescriben.
 */
export const movimientosImss = pgTable(
  "movimientos_imss",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    relacionLaboralId: uuid("relacion_laboral_id").references(
      () => relacionesLaborales.id,
      { onDelete: "set null" },
    ),

    // ALTA | BAJA | MODIFICACION_SALARIO | REINGRESO
    tipoMovimiento: text("tipo_movimiento").notNull(),
    // Fecha efectiva del movimiento (YYYY-MM-DD).
    fechaEfectiva: date("fecha_efectiva"),
    // Fecha de presentación/envío (submission_date).
    fechaMovimiento: date("fecha_movimiento"),
    // FOLIO IDSE: SIEMPRE texto (puede traer ceros a la izquierda).
    folioIdse: varchar("folio_idse", { length: 64 }),
    // SDI asociado al movimiento: NUMERIC(12,4).
    sdi: numeric("sdi", { precision: 12, scale: 4 }),

    // Append-only: sin updated_at.
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("movimientos_imss_persona_idx").on(t.personaId),
    index("movimientos_imss_tipo_idx").on(t.tipoMovimiento),
  ],
);

// ---------------------------------------------------------------------------
// MOVIMIENTOS DE VACACIONES (ledger)
// ---------------------------------------------------------------------------

/**
 * Ledger de vacaciones (append-only). `dias` positivo = devengo,
 * negativo = disfrutadas/pagadas (reduce saldo).
 */
export const movimientosVacaciones = pgTable(
  "movimientos_vacaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personaId: uuid("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    relacionLaboralId: uuid("relacion_laboral_id").references(
      () => relacionesLaborales.id,
      { onDelete: "set null" },
    ),

    // DEVENGO_ANIVERSARIO | DISFRUTADA | PAGADA | AJUSTE
    tipoMovimiento: text("tipo_movimiento").notNull(),
    fecha: date("fecha").notNull(),
    dias: numeric("dias", { precision: 6, scale: 2 }).notNull(),
    descripcion: text("descripcion"),

    // Append-only.
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("movimientos_vacaciones_persona_idx").on(t.personaId)],
);

// ---------------------------------------------------------------------------
// CÓDIGOS POSTALES (SEPOMEX)
// ---------------------------------------------------------------------------

/**
 * Catálogo SEPOMEX para validación de CP contra Estado/Municipio (Prompt §4.3).
 * Un mismo CP puede tener múltiples asentamientos.
 */
export const codigosPostales = pgTable(
  "codigos_postales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cp: varchar("cp", { length: 5 }).notNull(),
    estado: text("estado").notNull(),
    municipio: text("municipio").notNull(),
    asentamiento: text("asentamiento").notNull(),
  },
  (t) => [
    index("codigos_postales_cp_idx").on(t.cp),
    index("codigos_postales_estado_mun_idx").on(t.estado, t.municipio),
  ],
);
