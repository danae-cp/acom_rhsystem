import { Download, FileSpreadsheet, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ImportadorNomina } from "@/components/nomina/importador-nomina";
import { TablaNomina } from "@/components/nomina/tabla-nomina";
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
import { cargarRegistrosNomina } from "@/lib/nomina/cargar-registros-nomina";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Nómina" };

export default async function NominaPage() {
  await requerirRol("ADMIN", "CAPTURISTA");
  const fecha = new Date().toISOString().slice(0, 10);
  const filas = await cargarRegistrosNomina();
  const ultimoPeriodo = filas.reduce(
    (maximo, fila) => (fila.registro.periodoA > maximo ? fila.registro.periodoA : maximo),
    "",
  );
  const netoGlobal = filas.reduce((suma, fila) => suma + Number(fila.registro.total), 0);
  const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  });

  return (
    <>
      <PageHeader
        titulo="Nómina"
        descripcion="Importa el desglose, consulta el historial en la Ficha 360 y genera los archivos Excel operativos."
      />

      <section
        className="mb-6 grid gap-4 sm:grid-cols-3"
        aria-label="Resumen de nómina"
      >
        <StatCard
          etiqueta="Registros individuales"
          valor={filas.length}
          detalle="Una fila por trabajador y periodo"
        />
        <StatCard
          etiqueta="Último periodo"
          valor={ultimoPeriodo || "—"}
          detalle="Fecha final más reciente importada"
          tono="success"
        />
        <StatCard
          etiqueta="Neto global"
          valor={formatoMoneda.format(netoGlobal)}
          detalle="Suma del detalle mostrado abajo"
          tono="success"
        />
      </section>

      <section className="mb-8" aria-labelledby="titulo-detalle-nomina">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2 border-b border-zinc-800 pb-3">
          <div>
            <h2 id="titulo-detalle-nomina" className="text-sm font-semibold uppercase tracking-[0.14em] text-white">
              Detalle por trabajador
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Importes individuales, sin agrupar empleados. Selecciona un nombre para abrir su Ficha 360.
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500">{filas.length} filas</span>
        </div>
        <TablaNomina filas={filas} />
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
