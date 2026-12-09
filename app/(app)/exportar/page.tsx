import { asc } from "drizzle-orm";
import { AlertTriangle, Download, FileSpreadsheet, FileText } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requerirRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";
import { cargarTodosLosEmpleados, resumirExportacion } from "@/lib/nomina";
import { cn } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Exportar" };

function urlDescarga(pagadora: string, formato: "xlsx" | "csv" | "reporte", fecha: string) {
  return `/exportar/descargar?pagadora=${encodeURIComponent(pagadora)}&formato=${formato}&fecha=${fecha}`;
}

const ETIQUETA_MOTIVO: Record<string, string> = {
  falta_no_empleado_oficial: "Falta No. empleado",
  falta_apellido_paterno: "Falta apellido paterno",
  falta_nombres: "Falta nombre",
  falta_nss: "Falta NSS",
  nss_invalido: "NSS inválido",
  falta_rfc: "Falta RFC",
  rfc_invalido: "RFC inválido",
  falta_curp: "Falta CURP",
  curp_invalida: "CURP inválida",
  falta_fecha_nacimiento: "Falta fecha de nacimiento",
  fecha_nacimiento_invalida: "Fecha de nacimiento inválida",
  sdi_idse_invalido: "SDI IDSE inválido",
  cp_fiscal_faltante: "Falta CP fiscal",
  cp_fiscal_invalido: "CP fiscal inválido",
  clabe_invalida: "CLABE inválida",
};

function etiquetaMotivo(codigo: string): string {
  return ETIQUETA_MOTIVO[codigo] ?? codigo;
}

export default async function ExportarPage() {
  await requerirRol("ADMIN", "CAPTURISTA");

  const fecha = new Date().toISOString().slice(0, 10);
  const [empleados, contextos] = await Promise.all([
    cargarTodosLosEmpleados(),
    db
      .select({ codigo: schema.contextos.codigo, nombre: schema.contextos.nombre })
      .from(schema.contextos)
      .orderBy(asc(schema.contextos.nombre)),
  ]);

  const nombres = Object.fromEntries(contextos.map((contexto) => [contexto.codigo, contexto.nombre]));
  const resumen = resumirExportacion(empleados, nombres);
  const noExportables = resumen.pagadoras.flatMap((pagadora) =>
    pagadora.detalleNoExportables.map((item) => ({ ...item, pagadora: pagadora.nombre })),
  );

  return (
    <>
      <PageHeader
        titulo="Exportar"
        descripcion="Genera la Base Maestra Nomipaq por pagadora: XLSX para revisión, CSV en Windows-1252 para carga y reporte de no exportables."
        acciones={
          <a
            href={urlDescarga("todas", "reporte", fecha)}
            className={buttonVariants({ variant: "secondary" })}
          >
            <AlertTriangle className="h-4 w-4" />
            Reporte global
          </a>
        }
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-3" aria-label="Resumen de exportación">
        <StatCard
          etiqueta="Empleados exportables"
          valor={resumen.totalExportables}
          detalle="Listos para la Base Maestra"
          tono="success"
        />
        <StatCard
          etiqueta="Con errores"
          valor={resumen.totalNoExportables}
          detalle="Requieren corrección antes de exportar"
          tono={resumen.totalNoExportables > 0 ? "warning" : "neutral"}
        />
        <StatCard
          etiqueta="Pagadoras"
          valor={resumen.pagadoras.length}
          detalle="Un archivo independiente por pagadora"
        />
      </section>

      {resumen.pagadoras.length === 0 ? (
        <Card className="p-6">
          <p className="text-sm font-medium text-white">Todavía no hay datos para exportar</p>
          <p className="mt-2 text-sm text-zinc-400">
            Importa un archivo fuente y resuelve la bandeja de revisión para construir la Base
            Maestra.
          </p>
        </Card>
      ) : (
        <section className="grid gap-5 lg:grid-cols-2" aria-label="Archivos por pagadora">
          {resumen.pagadoras.map((pagadora) => {
            const puedeDescargar = pagadora.exportables > 0;
            return (
              <Card key={pagadora.pagadora} className="flex flex-col">
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle>{pagadora.nombre}</CardTitle>
                    <CardDescription className="font-mono">{pagadora.pagadora}</CardDescription>
                  </div>
                  <Badge variant={puedeDescargar ? "success" : "neutral"}>
                    {puedeDescargar ? "Lista para exportar" : "Sin exportables"}
                  </Badge>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-md border border-emerald-400/20 bg-emerald-400/5 px-3 py-2">
                      <p className="text-2xl font-semibold tabular-nums text-emerald-300">
                        {pagadora.exportables}
                      </p>
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                        Exportables
                      </p>
                    </div>
                    <div
                      className={cn(
                        "rounded-md border px-3 py-2",
                        pagadora.noExportables > 0
                          ? "border-amber-400/25 bg-amber-400/5"
                          : "border-zinc-800 bg-zinc-950/40",
                      )}
                    >
                      <p
                        className={cn(
                          "text-2xl font-semibold tabular-nums",
                          pagadora.noExportables > 0 ? "text-amber-300" : "text-zinc-400",
                        )}
                      >
                        {pagadora.noExportables}
                      </p>
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                        Con errores
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-2">
                    {puedeDescargar ? (
                      <>
                        <a
                          href={urlDescarga(pagadora.pagadora, "xlsx", fecha)}
                          className={buttonVariants({ variant: "primary", size: "sm" })}
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          XLSX
                        </a>
                        <a
                          href={urlDescarga(pagadora.pagadora, "csv", fecha)}
                          className={buttonVariants({ variant: "secondary", size: "sm" })}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          CSV Windows-1252
                        </a>
                      </>
                    ) : (
                      <>
                        <span
                          aria-disabled
                          className={cn(
                            buttonVariants({ variant: "primary", size: "sm" }),
                            "pointer-events-none opacity-40",
                          )}
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          XLSX
                        </span>
                        <span
                          aria-disabled
                          className={cn(
                            buttonVariants({ variant: "secondary", size: "sm" }),
                            "pointer-events-none opacity-40",
                          )}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          CSV Windows-1252
                        </span>
                      </>
                    )}

                    {pagadora.noExportables > 0 && (
                      <a
                        href={urlDescarga(pagadora.pagadora, "reporte", fecha)}
                        className={buttonVariants({ variant: "ghost", size: "sm" })}
                      >
                        <Download className="h-3.5 w-3.5" />
                        No exportables
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      )}

      {noExportables.length > 0 && (
        <section className="mt-8" aria-labelledby="titulo-no-exportables">
          <div className="mb-4">
            <h2 id="titulo-no-exportables" className="text-sm font-semibold text-white">
              Empleados no exportables
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Corrige estos datos en el archivo fuente y vuelve a importar; hasta entonces no se
              incluyen en los archivos de la pagadora.
            </p>
          </div>
          <Table>
            <TableHeader>
              <tr>
                <TableHead>Pagadora</TableHead>
                <TableHead>No. empleado</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Motivos</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {noExportables.map((item, indice) => (
                <TableRow key={`${item.pagadora}-${item.noEmpleado}-${indice}`}>
                  <TableCell className="text-xs text-zinc-400">{item.pagadora}</TableCell>
                  <TableCell className="font-mono text-xs">{item.noEmpleado}</TableCell>
                  <TableCell className="min-w-[180px] font-medium text-white">
                    {item.nombre}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {item.motivos.map((motivo) => (
                        <Badge key={motivo} variant="warning" title={motivo}>
                          {etiquetaMotivo(motivo)}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      <p className="mt-6 text-xs text-zinc-500">
        Los archivos se generan al momento de la descarga. El CSV usa Windows-1252 porque es el
        formato que espera Nomipaq; el XLSX es para revisión visual.
      </p>
    </>
  );
}
