import { headers } from "next/headers";
import { db, schema } from "@/lib/db";

/**
 * Auditoría de autenticación y acciones críticas (ADR-005).
 *
 * La escritura nunca debe romper el flujo principal: si falla el insert, se
 * registra en consola y se continúa.
 */

export type EventoAuditoria =
  | "LOGIN"
  | "LOGOUT"
  | "LOGIN_FALLIDO"
  | "LOGIN_BLOQUEADO"
  | "ALTA_USUARIO"
  | "CAMBIO_ROL_USUARIO"
  | "RESET_PASSWORD"
  | "IMPORTACION"
  | "IMPORTACION_NOMINA"
  | "EXPORTACION"
  | "EDICION_SDI"
  | "CAMBIO_ESTATUS_EMPLEADO"
  | "ASIGNACION_PLAZA"
  | "REVISION_RESUELTA"
  | "REVISION_DESCARTADA";

export interface EntradaAuditoria {
  evento: EventoAuditoria;
  email: string;
  usuarioId?: string | null;
  exito?: boolean;
  request?: Request;
  detalle?: string | null;
}

function primeraIp(headersLike: Headers): string | null {
  const reenviada = headersLike.get("x-forwarded-for");
  if (reenviada) return reenviada.split(",")[0]?.trim() || null;
  return headersLike.get("x-real-ip");
}

export async function registrarEventoAuditoria(entrada: EntradaAuditoria): Promise<void> {
  try {
    const cabeceras = entrada.request?.headers ?? (await headers());
    await db.insert(schema.sesionesAuditoria).values({
      usuarioId: entrada.usuarioId ?? null,
      email: entrada.email.trim().toLowerCase(),
      evento: entrada.evento,
      exito: entrada.exito ?? true,
      ip: primeraIp(cabeceras),
      userAgent: cabeceras.get("user-agent"),
      detalle: entrada.detalle ?? null,
    });
  } catch (error) {
    console.error("No se pudo registrar el evento de auditoría:", error);
  }
}
