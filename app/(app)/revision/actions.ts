"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { ROLES_ESCRITURA } from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";
import { promoverEmpleado } from "@/lib/importacion/promotor";
import {
  LINEA_NO_EMPLEADO_POR_DEFECTO,
  siguienteNoEmpleadoOficial,
} from "@/lib/nomina/asignacion-no-empleado";
import { aplicarCorreccionesRevision } from "@/lib/revision/corregir";

/**
 * Server Actions de la bandeja `/revision` (Fase 4.6).
 *
 * El usuario corrige CURP/RFC/NSS/fecha/plaza de una fila que la importación
 * rechazó. Se revalidan los datos con los mismos saneadores de la Fase 2; si
 * ya no hay ERROR, la fila se promueve a la Base Maestra y se marca resuelta.
 *
 * Control de acceso (Fase 5): solo ADMIN y CAPTURISTA pueden resolver o
 * descartar registros; AUDITOR únicamente consulta.
 */

export type RespuestaRevision =
  | { ok: true; mensaje: string; pendiente?: boolean }
  | { ok: false; error: string };

export interface EntradaRevision {
  id: string;
  curp?: string | null;
  rfc?: string | null;
  nss?: string | null;
  fechaNacimiento?: string | null;
  plazaCodigo?: string | null;
}

export async function resolverRevision(input: EntradaRevision): Promise<RespuestaRevision> {
  const usuario = await usuarioConRol(ROLES_ESCRITURA);
  if (!usuario) {
    return { ok: false, error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA." };
  }

  const [registro] = await db
    .select()
    .from(schema.registrosRevision)
    .where(eq(schema.registrosRevision.id, input.id))
    .limit(1);

  if (!registro) return { ok: false, error: "El registro de revisión ya no existe." };
  if (registro.resuelto) return { ok: true, mensaje: "El registro ya estaba resuelto." };

  const corregida = aplicarCorreccionesRevision(registro.datos, {
    curp: input.curp,
    rfc: input.rfc,
    nss: input.nss,
    fechaNacimiento: input.fechaNacimiento,
    plazaCodigo: input.plazaCodigo,
  });

  if (corregida.plazaCodigo) {
    const [plaza] = await db
      .select({ id: schema.plazas.id })
      .from(schema.plazas)
      .where(eq(schema.plazas.codigo, corregida.plazaCodigo))
      .limit(1);
    if (!plaza) {
      return { ok: false, error: `La plaza ${corregida.plazaCodigo} no existe en el catálogo.` };
    }
  }

  // Mientras queden ERROR, se guardan las correcciones para no perderlas.
  if (corregida.errores.length > 0) {
    await db
      .update(schema.registrosRevision)
      .set({
        datos: corregida,
        motivos: JSON.stringify(corregida.errores),
        updatedAt: new Date(),
      })
      .where(eq(schema.registrosRevision.id, input.id));

    revalidatePath("/revision");
    return {
      ok: false,
      error: `Todavía hay datos por corregir: ${corregida.errores.join(" · ")}`,
    };
  }

  try {
    await promoverEmpleado(corregida, {
      contextoCodigo: registro.pagadoraCodigo,
      plazaCodigo: corregida.plazaCodigo,
      fuente: registro.lote,
      generarNoEmpleado: (plaza, ejecutor) =>
        siguienteNoEmpleadoOficial(ejecutor, LINEA_NO_EMPLEADO_POR_DEFECTO, plaza),
    });

    await db
      .update(schema.registrosRevision)
      .set({ datos: corregida, motivos: "[]", resuelto: true, updatedAt: new Date() })
      .where(eq(schema.registrosRevision.id, input.id));

    await registrarEventoAuditoria({
      evento: "REVISION_RESUELTA",
      email: usuario.email,
      usuarioId: usuario.id,
      detalle: `lote=${registro.lote}; fila=${registro.filaOrigen}; curp=${corregida.curp ?? "sin CURP"}`,
    });

    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Registro corregido e importado a la Base Maestra." };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo importar el registro corregido.",
    };
  }
}

export async function descartarRevision(id: string): Promise<RespuestaRevision> {
  const usuario = await usuarioConRol(ROLES_ESCRITURA);
  if (!usuario) {
    return { ok: false, error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA." };
  }

  const [registro] = await db
    .select({
      id: schema.registrosRevision.id,
      lote: schema.registrosRevision.lote,
      filaOrigen: schema.registrosRevision.filaOrigen,
    })
    .from(schema.registrosRevision)
    .where(eq(schema.registrosRevision.id, id))
    .limit(1);
  if (!registro) return { ok: false, error: "El registro de revisión ya no existe." };

  await db
    .update(schema.registrosRevision)
    .set({
      resuelto: true,
      motivos: JSON.stringify(["descartado_manualmente"]),
      updatedAt: new Date(),
    })
    .where(eq(schema.registrosRevision.id, id));

  await registrarEventoAuditoria({
    evento: "REVISION_DESCARTADA",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle: `lote=${registro.lote}; fila=${registro.filaOrigen}`,
  });

  revalidatePath("/revision");
  return { ok: true, mensaje: "Registro descartado de la bandeja." };
}
