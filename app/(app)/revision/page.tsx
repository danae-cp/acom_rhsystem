import type { Metadata } from "next";
import { StatCard } from "@/components/dashboard/stat-card";
import { SelectorPlaza } from "@/components/empleados/selector-plaza";
import { PageHeader } from "@/components/layout/page-header";
import { AlertasNoEmpleado } from "@/components/revision/alertas-no-empleado";
import { FormularioRevision } from "@/components/revision/formulario-revision";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { puedeEditar } from "@/lib/auth/permisos";
import { requerirRol } from "@/lib/auth/sesion";
import { obtenerOpcionesFiltro } from "@/lib/empleados/consulta";
import {
  listarAlertasNoEmpleado,
  listarPendientesRevision,
  listarRelacionesSinPlaza,
} from "@/lib/revision/consulta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Revisión",
};

function EstadoVacio({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <div className="rounded-lg border border-dashed border-zinc-800 px-6 py-10 text-center">
      <p className="text-sm font-medium text-emerald-300">{titulo}</p>
      <p className="mt-1 text-sm text-zinc-400">{detalle}</p>
    </div>
  );
}

export default async function RevisionPage() {
  const usuario = await requerirRol("ADMIN", "CAPTURISTA", "AUDITOR");
  const soloLectura = !puedeEditar(usuario.rol);

  const [pendientes, sinPlaza, alertas, opciones] = await Promise.all([
    listarPendientesRevision(),
    listarRelacionesSinPlaza(),
    listarAlertasNoEmpleado(),
    obtenerOpcionesFiltro(),
  ]);

  return (
    <>
      <PageHeader
        titulo="Revisión"
        descripcion="Corrige los registros rechazados por la importación y asigna plaza a quienes la tienen pendiente."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-3" aria-label="Resumen de revisión">
        <StatCard
          etiqueta="Omitidos por validación"
          valor={pendientes.length}
          detalle="Filas rechazadas con ERROR"
          tono="error"
        />
        <StatCard
          etiqueta="Sin plaza"
          valor={sinPlaza.length}
          detalle="Relaciones sin No. oficial"
          tono="warning"
        />
        <StatCard
          etiqueta="Alertas de No. empleado"
          valor={alertas.length}
          detalle="Estado del número ≠ plaza"
          tono="warning"
        />
      </section>

      <AlertasNoEmpleado alertas={alertas} />

      {soloLectura && (
        <div className="mb-6 rounded-lg border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-xs text-sky-200">
          Modo auditoría: puedes consultar la bandeja y los datos, pero no modificar ni
          descartar registros.
        </div>
      )}

      <section className="space-y-4" aria-labelledby="titulo-omitidos">
        <div>
          <h2 id="titulo-omitidos" className="text-lg font-semibold text-white">
            Omitidos por validación
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Completa CURP, RFC, NSS o fecha de nacimiento. Al guardar se revalida la fila y, si ya
            no tiene errores, se importa a la Base Maestra.
          </p>
        </div>

        {pendientes.length === 0 ? (
          <EstadoVacio
            titulo="Sin registros omitidos"
            detalle="Todas las filas de la última importación quedaron resueltas."
          />
        ) : (
          pendientes.map((registro) => (
            <FormularioRevision
              key={registro.id}
              registro={registro}
              plazas={opciones.plazas}
              soloLectura={soloLectura}
            />
          ))
        )}
      </section>

      <section className="mt-10 space-y-4" aria-labelledby="titulo-sin-plaza">
        <div>
          <h2 id="titulo-sin-plaza" className="text-lg font-semibold text-white">
            Empleados sin plaza
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Asigna la plaza desde la tabla. Si la relación no tiene No. oficial, se genera
            automáticamente con la Línea 1.
          </p>
        </div>

        {sinPlaza.length === 0 ? (
          <EstadoVacio
            titulo="Todos tienen plaza"
            detalle="No quedan relaciones laborales sin ubicación."
          />
        ) : (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Nombre</TableHead>
                    <TableHead>CURP</TableHead>
                    <TableHead>No. empleado</TableHead>
                    <TableHead>Pagadora</TableHead>
                    <TableHead>Estatus</TableHead>
                    <TableHead>Plaza</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {sinPlaza.map((fila) => (
                    <TableRow key={fila.relacionId}>
                      <TableCell className="min-w-[220px] font-medium text-white">
                        {fila.nombreCompleto ?? <span className="text-zinc-600">—</span>}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {fila.curp ?? <span className="text-zinc-600">—</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-mono text-xs">
                            {fila.noEmpleadoOficial ?? (
                              <span className="text-zinc-500">se generará</span>
                            )}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-500">
                            {fila.noEmpleadoOriginal ?? ""}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {fila.pagadora ?? <span className="text-zinc-600">—</span>}
                      </TableCell>
                      <TableCell className="text-xs">{fila.estatus}</TableCell>
                      <TableCell>
                        <SelectorPlaza
                          relacionId={fila.relacionId}
                          valor={null}
                          plazas={opciones.plazas}
                          soloLectura={soloLectura}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </section>
    </>
  );
}
