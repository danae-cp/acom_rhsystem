import { NextResponse } from "next/server";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { ROLES_EXPORTACION } from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import {
  cargarRegistrosNomina,
  cargarTodosLosEmpleados,
  generarXlsxBaseMaestra,
  generarXlsxDesgloseNomina,
  separarEmpleados,
} from "@/lib/nomina";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type TipoArchivo = "nomina" | "layout-largo";

function fechaValida(valor: string | null): string {
  const texto = (valor ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(texto)
    ? texto
    : new Date().toISOString().slice(0, 10);
}

function error(mensaje: string, status: number) {
  return NextResponse.json({ error: mensaje }, { status });
}

function respuestaXlsx(buffer: Buffer, nombreArchivo: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
      "Cache-Control": "no-store",
    },
  });
}

/** Genera al momento el desglose de Nómina o el Layout Largo de Nomipaq. */
export async function GET(request: Request) {
  const usuario = await usuarioConRol(ROLES_EXPORTACION);
  if (!usuario)
    return error("No autorizado. Se requiere rol ADMIN o CAPTURISTA.", 403);

  const { searchParams } = new URL(request.url);
  const tipo = (searchParams.get("tipo") ?? "nomina") as TipoArchivo;
  const fecha = fechaValida(searchParams.get("fecha"));
  if (!(["nomina", "layout-largo"] as const).includes(tipo)) {
    return error("Tipo inválido. Usa nomina o layout-largo.", 400);
  }

  if (tipo === "nomina") {
    const registros = await cargarRegistrosNomina();
    if (registros.length === 0)
      return error("No hay registros de nómina para exportar.", 409);

    const archivo = generarXlsxDesgloseNomina(registros);
    await registrarEventoAuditoria({
      evento: "EXPORTACION",
      email: usuario.email,
      usuarioId: usuario.id,
      detalle: `tipo=nomina; registros=${registros.length}`,
    });
    return respuestaXlsx(archivo, `nomina_${fecha}.xlsx`);
  }

  const empleados = await cargarTodosLosEmpleados();
  const { exportables } = separarEmpleados(empleados);
  if (exportables.length === 0)
    return error("No hay empleados exportables para el Layout Largo.", 409);

  const archivo = generarXlsxBaseMaestra(exportables.map((item) => item.fila));
  await registrarEventoAuditoria({
    evento: "EXPORTACION",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle: `tipo=layout-largo; empleados=${exportables.length}`,
  });
  return respuestaXlsx(archivo, `layout_largo_nomipaq_${fecha}.xlsx`);
}
