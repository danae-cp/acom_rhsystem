import { NextResponse } from "next/server";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { ROLES_EXPORTACION } from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import {
  cargarTodosLosEmpleados,
  exportarBaseMaestraPorPagadora,
  reporteNoExportablesCsv,
  separarEmpleados,
  slugPagadora,
} from "@/lib/nomina";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Formato = "xlsx" | "csv" | "reporte";

function fechaValida(valor: string | null): string {
  const texto = (valor ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : new Date().toISOString().slice(0, 10);
}

function error(mensaje: string, status: number) {
  return NextResponse.json({ error: mensaje }, { status });
}

/**
 * Descarga de la Base Maestra por pagadora.
 *
 * GET /exportar/descargar?pagadora=MEGON&formato=xlsx
 * GET /exportar/descargar?pagadora=MEGON&formato=csv      (Windows-1252)
 * GET /exportar/descargar?pagadora=MEGON&formato=reporte  (no exportables)
 * GET /exportar/descargar?pagadora=todas&formato=reporte  (reporte global)
 */
export async function GET(request: Request) {
  const usuario = await usuarioConRol(ROLES_EXPORTACION);
  if (!usuario) return error("No autorizado. Se requiere rol ADMIN o CAPTURISTA.", 403);

  const { searchParams } = new URL(request.url);
  const pagadora = (searchParams.get("pagadora") ?? "").trim();
  const formato = (searchParams.get("formato") ?? "xlsx").trim() as Formato;
  const fecha = fechaValida(searchParams.get("fecha"));

  if (!pagadora) return error("Falta el parámetro `pagadora`.", 400);
  if (!["xlsx", "csv", "reporte"].includes(formato)) {
    return error("Formato inválido. Usa xlsx, csv o reporte.", 400);
  }

  const empleados = await cargarTodosLosEmpleados();

  // Reporte global de no exportables (todas las pagadoras en un solo CSV).
  if (pagadora.toLowerCase() === "todas") {
    if (formato !== "reporte") {
      return error("El reporte global solo está disponible en formato `reporte`.", 400);
    }
    const { noExportables } = separarEmpleados(empleados);

    await registrarEventoAuditoria({
      evento: "EXPORTACION",
      email: usuario.email,
      usuarioId: usuario.id,
      detalle: `pagadora=todas; formato=reporte; noExportables=${noExportables.length}`,
    });

    return new NextResponse(reporteNoExportablesCsv(noExportables), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="no_exportables_${fecha}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const paquete = exportarBaseMaestraPorPagadora(empleados, fecha).find(
    (item) => slugPagadora(item.pagadora) === slugPagadora(pagadora),
  );
  if (!paquete) return error("No hay empleados para esa pagadora.", 404);

  const detalle = `pagadora=${paquete.pagadora}; formato=${formato}; exportables=${paquete.exportables.length}; noExportables=${paquete.noExportables.length}`;

  if (formato === "xlsx" || formato === "csv") {
    if (paquete.exportables.length === 0) {
      return error("La pagadora no tiene empleados exportables.", 409);
    }

    await registrarEventoAuditoria({
      evento: "EXPORTACION",
      email: usuario.email,
      usuarioId: usuario.id,
      detalle,
    });

    if (formato === "xlsx") {
      return new NextResponse(new Uint8Array(paquete.archivos.xlsx), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${paquete.nombreBase}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(new Uint8Array(paquete.archivos.txt), {
      headers: {
        "Content-Type": "text/csv; charset=windows-1252",
        "Content-Disposition": `attachment; filename="${paquete.nombreBase}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  await registrarEventoAuditoria({
    evento: "EXPORTACION",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle,
  });

  return new NextResponse(paquete.reporteNoExportables, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="no_exportables_${slugPagadora(
        paquete.pagadora,
      )}_${fecha}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
