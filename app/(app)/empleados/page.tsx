import Link from "next/link";
import { BarraFiltros } from "@/components/empleados/barra-filtros";
import { Paginacion } from "@/components/empleados/paginacion";
import { TablaEmpleados } from "@/components/empleados/tabla-empleados";
import { PageHeader } from "@/components/layout/page-header";
import { AlertasNoEmpleado } from "@/components/revision/alertas-no-empleado";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listarEmpleados, obtenerOpcionesFiltro } from "@/lib/empleados/consulta";
import { leerFiltros, totalPaginas } from "@/lib/empleados/paginacion";
import { listarAlertasNoEmpleado } from "@/lib/revision/consulta";
import { puedeImportar } from "@/lib/auth/permisos";
import { requerirUsuario } from "@/lib/auth/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Empleados" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EmpleadosPage({ searchParams }: Props) {
  const usuario = await requerirUsuario();
  const filtros = leerFiltros(await searchParams);
  const [{ filas, total }, opciones, alertas] = await Promise.all([
    listarEmpleados(filtros),
    obtenerOpcionesFiltro(),
    listarAlertasNoEmpleado(),
  ]);
  const paginas = totalPaginas(total);
  const sinFiltros = !filtros.q && !filtros.plaza && !filtros.estatus;

  return (
    <>
      <PageHeader
        titulo="Empleados"
        descripcion="Relaciones laborales consolidadas, con edición en línea de SDI y plaza."
        acciones={
          puedeImportar(usuario.rol) ? (
            <Link href="/importar" className={buttonVariants({ variant: "secondary" })}>
              Importar archivo
            </Link>
          ) : undefined
        }
      />

      {usuario.rol === "LECTURA" && (
        <div className="mb-5 rounded-lg border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-xs text-sky-200">
          Tu rol <span className="font-medium">Solo lectura</span> muestra CURP, RFC y NSS
          enmascarados. Solicita un rol con más permisos si necesitas verlos completos.
        </div>
      )}

      <AlertasNoEmpleado alertas={alertas} />

      <Card>
        <CardContent className="space-y-5">
          <BarraFiltros filtros={filtros} plazas={opciones.plazas} estatus={opciones.estatus} />

          {filas.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 px-6 py-12 text-center">
              <p className="text-sm font-medium text-white">
                {sinFiltros ? "Todavía no hay empleados" : "Ningún resultado"}
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                {sinFiltros
                  ? "Importa un archivo fuente para comenzar a construir la Base Maestra."
                  : "Ajusta la búsqueda o los filtros para ver otros registros."}
              </p>
            </div>
          ) : (
            <>
              <TablaEmpleados filas={filas} plazas={opciones.plazas} rol={usuario.rol} />
              <Paginacion filtros={filtros} total={total} totalPaginas={paginas} />
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
