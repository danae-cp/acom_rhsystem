import { count, max } from "drizzle-orm";
import { Download, FileSpreadsheet, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ImportadorNomina } from "@/components/nomina/importador-nomina";
import { StatCard } from "@/components/dashboard/stat-card";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requerirRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Nómina" };

export default async function NominaPage() {
  await requerirRol("ADMIN", "CAPTURISTA");
  const fecha = new Date().toISOString().slice(0, 10);
  const [[registros], [ultimoPeriodo]] = await Promise.all([
    db.select({ valor: count() }).from(schema.nominaRegistros),
    db
      .select({ valor: max(schema.nominaRegistros.periodoA) })
      .from(schema.nominaRegistros),
  ]);

  return (
    <>
      <PageHeader
        titulo="Nómina"
        descripcion="Importa el desglose, consulta el historial en la Ficha 360 y genera los archivos Excel operativos."
      />

      <section
        className="mb-6 grid gap-4 sm:grid-cols-2"
        aria-label="Resumen de nómina"
      >
        <StatCard
          etiqueta="Registros de nómina"
          valor={registros?.valor ?? 0}
          detalle="Uno por relación laboral y periodo"
        />
        <StatCard
          etiqueta="Último periodo"
          valor={ultimoPeriodo?.valor ?? "—"}
          detalle="Fecha final más reciente importada"
          tono="success"
        />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Importar desglose</CardTitle>
            <CardDescription>
              Usa la hoja DESGLOSE con las 34 columnas operativas. No requiere
              mapeo manual.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ImportadorNomina />
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Archivos Excel</CardTitle>
              <CardDescription>
                Generados al momento con los datos actuales.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <a
                href={`/nomina/descargar?tipo=nomina&fecha=${fecha}`}
                className={buttonVariants({
                  variant: "primary",
                  className: "w-full",
                })}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Descargar Nómina.xlsx
              </a>
              <p className="text-xs text-zinc-500">
                Desglose completo por empleado y periodo, listo para revisión o
                reimportación.
              </p>
              <a
                href={`/nomina/descargar?tipo=layout-largo&fecha=${fecha}`}
                className={buttonVariants({
                  variant: "secondary",
                  className: "w-full",
                })}
              >
                <Download className="h-4 w-4" />
                Descargar Layout Largo.xlsx
              </a>
              <p className="text-xs text-zinc-500">
                Base Maestra Nomipaq con los bloques Alta, Modificación, Baja y
                Reingreso.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-sky-400" />
                Reimportación segura
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-6 text-zinc-400">
              La llave única es relación laboral + periodo inicial + periodo
              final. Al volver a subir el mismo periodo se actualizan los
              importes; no se duplican registros ni se modifica el estatus
              manual del empleado.
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
