import { BarrasDistribucion } from "@/components/dashboard/barras-distribucion";
import {
  GraficaCostoNomina,
  GraficaPercepcionesDeducciones,
} from "@/components/dashboard/graficas-nomina";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { obtenerEstadisticas } from "@/lib/dashboard/estadisticas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const e = await obtenerEstadisticas();

  return (
    <>
      <PageHeader
        titulo="Dashboard"
        descripcion="Estado de la Base Maestra: volumen, calidad de datos y distribución por pagadora."
      />

      <section
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        aria-label="Indicadores"
      >
        <StatCard
          etiqueta="Personas"
          valor={e.personas}
          detalle="Identidades únicas (CURP)"
        />
        <StatCard
          etiqueta="Relaciones laborales"
          valor={e.relaciones}
          detalle="Una persona puede tener varias"
        />
        <StatCard
          etiqueta="Activos"
          valor={e.activos}
          detalle="Solo estatus ACTIVO; incapacidad no cuenta"
          tono="success"
        />
        <StatCard
          etiqueta="Incapacitados"
          valor={e.incapacitados}
          detalle="Estatus INCAPACIDAD sin contar como activos"
          tono={e.incapacitados > 0 ? "warning" : "neutral"}
        />
        <StatCard
          etiqueta="Con errores"
          valor={e.conErrores}
          detalle="CURP, RFC o NSS inválidos o sin llave de identidad"
          tono={e.conErrores > 0 ? "error" : "neutral"}
        />
        <StatCard
          etiqueta="NSS duplicados"
          valor={e.nssDuplicados}
          detalle="NSS compartido por más de una persona"
          tono={e.nssDuplicados > 0 ? "warning" : "neutral"}
        />
        <StatCard
          etiqueta="Sin CURP"
          valor={e.sinCurp}
          detalle="Identidad provisional, pendiente de completar"
          tono={e.sinCurp > 0 ? "warning" : "neutral"}
        />
      </section>

      <section className="mt-8" aria-labelledby="titulo-nomina">
        <div className="mb-4">
          <h2 id="titulo-nomina" className="text-sm font-semibold text-white">
            Nómina
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Últimos ocho periodos registrados en el desglose de nómina.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <GraficaCostoNomina items={e.nomina} />
          <GraficaPercepcionesDeducciones items={e.nomina} />
        </div>
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <BarrasDistribucion
          titulo="Relaciones por pagadora"
          descripcion="Distribución de relaciones laborales por contexto."
          items={e.porPagadora}
        />
        <BarrasDistribucion
          titulo="Relaciones por estatus"
          descripcion="Estatus operativo de cada relación laboral."
          items={e.porEstatus}
        />
      </section>
    </>
  );
}
