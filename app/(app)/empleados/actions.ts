"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { ROLES_ESCRITURA } from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import { db, dbTransaccional, schema } from "@/lib/db";
import { normalizarMonto } from "@/lib/importacion/promotor";
import {
  LINEA_NO_EMPLEADO_POR_DEFECTO,
  siguienteNoEmpleadoOficial,
} from "@/lib/nomina/asignacion-no-empleado";
import { ETIQUETA_ESTATUS_EMPLEADO } from "@/lib/nomina/estatus-empleado";
import { actualizarEstatusEmpleadoSchema } from "@/lib/nomina/esquemas";

/**
 * Acciones de edición en línea de `/empleados` (Fase 4.6).
 *
 * - SDI: se actualiza `sdi` y `sdi_idse` (mismo valor) para que la exportación
 *   y la ficha muestren el dato capturado.
 * - Plaza: si la relación aún no tiene No. oficial, se genera automáticamente
 *   con la Línea por defecto (1). Si ya tiene número, NO se reasigna: el
 *   sistema solo emite el WARNING de estado/plaza.
 *
 * Control de acceso (Fase 5): solo ADMIN y CAPTURISTA pueden editar.
 */

export type RespuestaEmpleado =
  | { ok: true; mensaje: string; noEmpleadoOficial?: string | null }
  | { ok: false; error: string };

export async function actualizarSdiRelacion(input: {
  relacionId: string;
  sdi: string;
}): Promise<RespuestaEmpleado> {
  const usuario = await usuarioConRol(ROLES_ESCRITURA);
  if (!usuario) {
    return {
      ok: false,
      error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA.",
    };
  }

  const texto = (input.sdi ?? "").trim();
  let valor: string | null = null;

  if (texto !== "") {
    valor = normalizarMonto(texto);
    if (valor === null || Number(valor) < 0) {
      return {
        ok: false,
        error: "SDI inválido: captura un número mayor o igual a 0.",
      };
    }
  }

  const [actualizada] = await db
    .update(schema.relacionesLaborales)
    .set({ sdi: valor, sdiIdse: valor, updatedAt: new Date() })
    .where(eq(schema.relacionesLaborales.id, input.relacionId))
    .returning({ id: schema.relacionesLaborales.id });

  if (!actualizada)
    return { ok: false, error: "La relación laboral ya no existe." };

  await registrarEventoAuditoria({
    evento: "EDICION_SDI",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle: `relacion=${input.relacionId}; sdi=${valor ?? "vacío"}`,
  });

  // Sin revalidatePath: el input ya muestra el valor capturado. Evita que la
  // revalidación remonte el componente y pierda el aviso "Guardado".
  return {
    ok: true,
    mensaje: valor === null ? "SDI vaciado" : `SDI actualizado a ${valor}`,
  };
}

/**
 * Cambia el estatus editable del empleado (Ficha 360).
 *
 * Solo acepta los cuatro valores del dominio; cualquier otro texto se rechaza
 * antes de consultar o escribir en la base de datos.
 */
export async function actualizarEstatusEmpleado(input: {
  relacionId: string;
  estatus: string;
}): Promise<RespuestaEmpleado> {
  const usuario = await usuarioConRol(ROLES_ESCRITURA);
  if (!usuario) {
    return {
      ok: false,
      error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA.",
    };
  }

  const validacion = actualizarEstatusEmpleadoSchema.safeParse(input);
  if (!validacion.success) {
    return {
      ok: false,
      error:
        validacion.error.issues[0]?.message ??
        "Estatus o relación laboral inválidos.",
    };
  }

  const { relacionId, estatus } = validacion.data;

  const resultado = await dbTransaccional.transaction(async (tx) => {
    const [actual] = await tx
      .select({
        id: schema.relacionesLaborales.id,
        estatusEmpleado: schema.relacionesLaborales.estatusEmpleado,
      })
      .from(schema.relacionesLaborales)
      .where(eq(schema.relacionesLaborales.id, relacionId))
      .for("update")
      .limit(1);

    if (!actual) return { tipo: "no_existe" } as const;
    if (actual.estatusEmpleado === estatus) {
      return { tipo: "sin_cambio", estatus } as const;
    }

    await tx
      .update(schema.relacionesLaborales)
      .set({ estatusEmpleado: estatus, updatedAt: new Date() })
      .where(eq(schema.relacionesLaborales.id, relacionId));

    await tx.insert(schema.historialEstatusEmpleado).values({
      relacionLaboralId: relacionId,
      estatusAnterior: actual.estatusEmpleado,
      estatusNuevo: estatus,
      usuarioId: usuario.id,
      usuarioEmail: usuario.email,
    });

    return {
      tipo: "actualizado",
      anterior: actual.estatusEmpleado,
      estatus,
    } as const;
  });

  if (resultado.tipo === "no_existe") {
    return { ok: false, error: "La relación laboral ya no existe." };
  }

  if (resultado.tipo === "sin_cambio") {
    return {
      ok: true,
      mensaje: `El estatus ya era ${ETIQUETA_ESTATUS_EMPLEADO[estatus]}`,
    };
  }

  await registrarEventoAuditoria({
    evento: "CAMBIO_ESTATUS_EMPLEADO",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle: `relacion=${relacionId}; anterior=${resultado.anterior}; nuevo=${estatus}`,
  });

  revalidatePath("/", "layout");

  return {
    ok: true,
    mensaje: `Estatus actualizado a ${ETIQUETA_ESTATUS_EMPLEADO[estatus]}`,
  };
}

export async function actualizarPlazaRelacion(input: {
  relacionId: string;
  plazaCodigo: string | null;
}): Promise<RespuestaEmpleado> {
  const usuario = await usuarioConRol(ROLES_ESCRITURA);
  if (!usuario) {
    return {
      ok: false,
      error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA.",
    };
  }

  const plazaCodigo = (input.plazaCodigo ?? "").trim().toUpperCase() || null;

  try {
    const resultado = await dbTransaccional.transaction(async (tx) => {
      const [relacion] = await tx
        .select({
          id: schema.relacionesLaborales.id,
          noEmpleadoOficial: schema.relacionesLaborales.noEmpleadoOficial,
        })
        .from(schema.relacionesLaborales)
        .where(eq(schema.relacionesLaborales.id, input.relacionId))
        .limit(1);

      if (!relacion) throw new Error("La relación laboral ya no existe.");

      let plazaId: string | null = null;
      if (plazaCodigo) {
        const [plaza] = await tx
          .select({ id: schema.plazas.id })
          .from(schema.plazas)
          .where(eq(schema.plazas.codigo, plazaCodigo))
          .limit(1);
        if (!plaza)
          throw new Error(`La plaza ${plazaCodigo} no existe en el catálogo.`);
        plazaId = plaza.id;
      }

      let oficial = relacion.noEmpleadoOficial;
      if (!oficial && plazaCodigo) {
        oficial = await siguienteNoEmpleadoOficial(
          tx,
          LINEA_NO_EMPLEADO_POR_DEFECTO,
          plazaCodigo,
        );
      }

      await tx
        .update(schema.relacionesLaborales)
        .set({ plazaId, noEmpleadoOficial: oficial, updatedAt: new Date() })
        .where(eq(schema.relacionesLaborales.id, input.relacionId));

      return { oficial };
    });

    revalidatePath("/", "layout");

    await registrarEventoAuditoria({
      evento: "ASIGNACION_PLAZA",
      email: usuario.email,
      usuarioId: usuario.id,
      detalle: `relacion=${input.relacionId}; plaza=${plazaCodigo ?? "sin plaza"}; oficial=${resultado.oficial ?? "sin número"}`,
    });

    return {
      ok: true,
      mensaje: plazaCodigo
        ? `Plaza asignada a ${plazaCodigo}`
        : "Plaza eliminada de la relación",
      noEmpleadoOficial: resultado.oficial,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la plaza.",
    };
  }
}
