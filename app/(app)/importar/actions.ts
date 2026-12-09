"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { ROLES_IMPORTACION } from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";
import { faltantesObligatorios, type CampoCanonico } from "@/lib/importacion/diccionario-canonico";
import { configImportacionSchema, type ConfigImportacion } from "@/lib/importacion/esquemas";
import { leerXlsx, type HojaLeida } from "@/lib/importacion/parser-xlsx";
import { promoverEmpleado } from "@/lib/importacion/promotor";
import { siguienteNoEmpleadoOficial } from "@/lib/nomina/asignacion-no-empleado";
import {
  aplicarSdiPorDefecto,
  analizarColumnas,
  clasificarFila,
  contarRegistros,
  filasDeHoja,
  marcarSinNoEmpleado,
  type ColumnaAnalizada,
  type EstadoFila,
  type FilaDeHoja,
  type MapeoColumnas,
} from "@/lib/importacion/servicio";
import { catalogoSepomexCargado, cpsExistentes } from "@/lib/sepomex/consulta";

/**
 * Server Actions del wizard de importación (Fase 4.5).
 *
 * Flujo: el archivo se envía en cada paso y se vuelve a leer en el servidor;
 * nunca se confían filas ni resultados enviados por el cliente.
 *
 * Control de acceso (Fase 5): solo ADMIN y CAPTURISTA pueden analizar,
 * previsualizar o importar. Cada importación queda en la bitácora.
 */

const TAMANO_MAXIMO_BYTES = 10 * 1024 * 1024;
const MAXIMO_MUESTRA = 100;
/** Tiempo máximo por persona: evita que una conexión caída deje la acción colgada. */
const TIEMPO_LIMITE_FILA_MS = 45_000;

function conTiempoLimite<T>(promesa: Promise<T>, ms: number): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, reject) => {
    temporizador = setTimeout(() => reject(new Error("Tiempo de espera agotado al guardar el registro")), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

export type Respuesta<T> = ({ ok: true } & T) | { ok: false; error: string };

export interface ResumenHoja {
  nombre: string;
  registros: number;
  columnas: ColumnaAnalizada[];
  faltantes: CampoCanonico[];
}

export interface AnalisisArchivo {
  nombre: string;
  hojas: ResumenHoja[];
}

export interface FilaPrevia {
  registro: number;
  nombre: string | null;
  curp: string | null;
  nss: string | null;
  estado: EstadoFila;
  mensajes: string[];
}

export interface Previsualizacion {
  total: number;
  listas: number;
  conAdvertencias: number;
  conErrores: number;
  sepomexCargado: boolean;
  muestra: FilaPrevia[];
}

export interface Omitida {
  registro: number;
  nombre: string | null;
  motivos: string[];
}

export interface Fallida {
  registro: number;
  nombre: string | null;
  error: string;
}

export interface ResultadoImportacion {
  total: number;
  guardadas: number;
  personasNuevas: number;
  personasActualizadas: number;
  omitidas: Omitida[];
  fallidas: Fallida[];
}

type LecturaArchivo = { ok: true; nombre: string; hojas: HojaLeida[] } | { ok: false; error: string };

async function leerArchivo(formData: FormData): Promise<LecturaArchivo> {
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { ok: false, error: "Selecciona un archivo .xlsx." };
  }
  if (!archivo.name.toLowerCase().endsWith(".xlsx")) {
    return { ok: false, error: "Formato no soportado: usa un archivo .xlsx." };
  }
  if (archivo.size > TAMANO_MAXIMO_BYTES) {
    return { ok: false, error: "El archivo supera el límite de 10 MB." };
  }

  try {
    const hojas = leerXlsx(Buffer.from(await archivo.arrayBuffer()));
    return { ok: true, nombre: archivo.name, hojas };
  } catch {
    return { ok: false, error: "No se pudo leer el archivo. Verifica que no esté dañado." };
  }
}

interface EjecucionPreparada {
  ok: true;
  nombre: string;
  hoja: HojaLeida;
  config: ConfigImportacion;
  mapeo: MapeoColumnas;
  filas: FilaDeHoja[];
}

async function prepararEjecucion(formData: FormData): Promise<EjecucionPreparada | { ok: false; error: string }> {
  let configCruda: unknown;
  try {
    configCruda = JSON.parse(String(formData.get("config") ?? "null"));
  } catch {
    return { ok: false, error: "Configuración de importación inválida." };
  }

  const config = configImportacionSchema.safeParse(configCruda);
  if (!config.success) {
    return { ok: false, error: `Configuración inválida: ${config.error.issues[0]?.message ?? "revisa los campos"}.` };
  }

  const lectura = await leerArchivo(formData);
  if (!lectura.ok) return lectura;

  const hoja = lectura.hojas.find((h) => h.nombre === config.data.hoja);
  if (!hoja) return { ok: false, error: `La hoja "${config.data.hoja}" no existe en el archivo.` };

  const mapeo: MapeoColumnas = {};
  for (const [columna, campo] of Object.entries(config.data.mapeo)) {
    mapeo[Number(columna)] = campo;
  }

  const faltantes = faltantesObligatorios(mapeo);
  if (faltantes.length > 0) {
    return {
      ok: false,
      error: `Faltan columnas obligatorias: ${faltantes.map((f) => f.replaceAll("_", " ").toUpperCase()).join(", ")}.`,
    };
  }

  const filas = filasDeHoja(hoja, mapeo);
  aplicarSdiPorDefecto(filas, config.data.sdiPorDefecto);
  marcarSinNoEmpleado(filas, config.data.plaza);

  return {
    ok: true,
    nombre: lectura.nombre,
    hoja,
    config: config.data,
    mapeo,
    filas,
  };
}

/** Paso 1: lee el archivo y propone el mapeo de cada hoja. */
export async function analizarArchivo(formData: FormData): Promise<Respuesta<AnalisisArchivo>> {
  const usuario = await usuarioConRol(ROLES_IMPORTACION);
  if (!usuario) {
    return { ok: false, error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA." };
  }

  const lectura = await leerArchivo(formData);
  if (!lectura.ok) return lectura;

  const hojas: ResumenHoja[] = lectura.hojas.map((hoja) => {
    const columnas = analizarColumnas(hoja.encabezados);
    const mapeo: MapeoColumnas = {};
    for (const c of columnas) mapeo[c.columna] = c.campo;
    return {
      nombre: hoja.nombre,
      registros: contarRegistros(hoja),
      columnas,
      faltantes: faltantesObligatorios(mapeo),
    };
  });

  return { ok: true, nombre: lectura.nombre, hojas };
}

/** Paso 4: clasifica todas las filas sin guardar nada. */
export async function previsualizarImportacion(formData: FormData): Promise<Respuesta<Previsualizacion>> {
  const usuario = await usuarioConRol(ROLES_IMPORTACION);
  if (!usuario) {
    return { ok: false, error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA." };
  }

  const preparado = await prepararEjecucion(formData);
  if (!preparado.ok) return preparado;

  const sepomexCargado = await catalogoSepomexCargado();
  const cps = preparado.filas
    .map((f) => f.fila.domicilio?.codigoPostal)
    .filter((cp): cp is string => Boolean(cp));
  const existentes = sepomexCargado ? await cpsExistentes(cps) : null;

  let listas = 0;
  let conAdvertencias = 0;
  let conErrores = 0;
  const muestra: FilaPrevia[] = [];

  for (const { registro, fila } of preparado.filas) {
    const clasificacion = clasificarFila(fila, existentes);
    if (clasificacion.estado === "OK") listas++;
    else if (clasificacion.estado === "ADVERTENCIA") conAdvertencias++;
    else conErrores++;

    if (muestra.length < MAXIMO_MUESTRA) {
      muestra.push({
        registro,
        nombre: fila.nombreCompleto,
        curp: fila.curp,
        nss: fila.nss,
        estado: clasificacion.estado,
        mensajes: clasificacion.mensajes,
      });
    }
  }

  return {
    ok: true,
    total: preparado.filas.length,
    listas,
    conAdvertencias,
    conErrores,
    sepomexCargado,
    muestra,
  };
}

/**
 * Paso 5: guarda las filas sin ERROR. Cada persona se promueve en su propia
 * transacción, así un fallo no afecta a las demás filas.
 */
export async function importarHoja(formData: FormData): Promise<Respuesta<ResultadoImportacion>> {
  const usuario = await usuarioConRol(ROLES_IMPORTACION);
  if (!usuario) {
    return { ok: false, error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA." };
  }

  const preparado = await prepararEjecucion(formData);
  if (!preparado.ok) return preparado;
  const { nombre, hoja, config, filas } = preparado;
  const lote = `importacion:${nombre}:${hoja.nombre}`;

  const [pagadora] = await db
    .select({ id: schema.contextos.id })
    .from(schema.contextos)
    .where(eq(schema.contextos.codigo, config.pagadora))
    .limit(1);
  if (!pagadora) return { ok: false, error: `La pagadora ${config.pagadora} no existe en el catálogo.` };

  if (config.plaza) {
    const [plaza] = await db
      .select({ id: schema.plazas.id })
      .from(schema.plazas)
      .where(eq(schema.plazas.codigo, config.plaza))
      .limit(1);
    if (!plaza) return { ok: false, error: `La plaza ${config.plaza} no existe en el catálogo.` };
  }

  // El staging refleja siempre la última importación de esta hoja.
  await db.delete(schema.registrosRevision).where(eq(schema.registrosRevision.lote, lote));

  const resultado: ResultadoImportacion = {
    total: filas.length,
    guardadas: 0,
    personasNuevas: 0,
    personasActualizadas: 0,
    omitidas: [],
    fallidas: [],
  };

  for (const { registro, fila } of filas) {
    if (fila.errores.length > 0) {
      resultado.omitidas.push({ registro, nombre: fila.nombreCompleto, motivos: fila.errores });
      await db
        .insert(schema.registrosRevision)
        .values({
          lote,
          filaOrigen: fila.filaOrigen,
          pagadoraCodigo: config.pagadora,
          datos: fila,
          motivos: JSON.stringify(fila.errores),
        })
        .onConflictDoUpdate({
          target: [schema.registrosRevision.lote, schema.registrosRevision.filaOrigen],
          set: {
            pagadoraCodigo: config.pagadora,
            datos: fila,
            motivos: JSON.stringify(fila.errores),
            resuelto: false,
            updatedAt: new Date(),
          },
        });
      continue;
    }

    try {
      const promocion = await conTiempoLimite(
        promoverEmpleado(fila, {
          contextoCodigo: config.pagadora,
          plazaCodigo: config.plaza,
          fuente: lote,
          generarNoEmpleado: (plaza, ejecutor) =>
            siguienteNoEmpleadoOficial(ejecutor, config.linea, plaza),
        }),
        TIEMPO_LIMITE_FILA_MS,
      );
      resultado.guardadas++;
      if (promocion.personaCreada) resultado.personasNuevas++;
      else resultado.personasActualizadas++;
    } catch (error) {
      resultado.fallidas.push({
        registro,
        nombre: fila.nombreCompleto,
        error: error instanceof Error ? error.message : "Error desconocido",
      });
    }
  }

  await registrarEventoAuditoria({
    evento: "IMPORTACION",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle: `lote=${lote}; total=${resultado.total}; guardadas=${resultado.guardadas}; omitidas=${resultado.omitidas.length}; fallidas=${resultado.fallidas.length}`,
  });

  revalidatePath("/", "layout");
  return { ok: true, ...resultado };
}
