import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { FichaPestanas } from "@/components/empleados/ficha-pestanas";
import { NominaEmpleado } from "@/components/empleados/nomina-empleado";
import { SelectorEstatusEmpleado } from "@/components/empleados/selector-estatus-empleado";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { maskPII } from "@/lib/auth/mask-pii";
import type { RolUsuario } from "@/lib/auth/permisos";
import { requerirUsuario } from "@/lib/auth/sesion";
import { obtenerFicha360 } from "@/lib/empleados/ficha";
import { ETIQUETA_ESTATUS_EMPLEADO, type EstatusEmpleado } from "@/lib/nomina/estatus-empleado";
import {
  etiquetaCambioEstatus,
  formatearFechaCambio,
} from "@/lib/nomina/historial-estatus";
import { cn } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Ficha 360" };

type Props = {
  params: Promise<{ personaId: string }>;
};

function Campo({
  etiqueta,
  valor,
  mono = false,
}: {
  etiqueta: string;
  valor: string | null;
  mono?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <dt className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500">
        {etiqueta}
      </dt>
      <dd className={cn("text-sm text-zinc-200", mono && "font-mono text-xs")}>
        {valor || <span className="text-zinc-600">—</span>}
      </dd>
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return <Campo etiqueta={etiqueta} valor={valor} mono />;
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default async function FichaEmpleadoPage({ params }: Props) {
  const usuario = await requerirUsuario();
  const { personaId } = await params;
  const ficha = await obtenerFicha360(personaId);
  if (!ficha) notFound();

  const rol: RolUsuario = usuario.rol;
  const { persona, relaciones, banco, contacto, domicilios, nomina, historialEstatus } =
    ficha;
  const soloLectura = rol !== "ADMIN" && rol !== "CAPTURISTA";

  // El historial viene ordenado del más reciente al más antiguo: la primera
  // aparición por relación es el cambio vigente.
  const ultimoCambioPorRelacion = new Map<string, string>();
  for (const cambio of historialEstatus) {
    if (!ultimoCambioPorRelacion.has(cambio.relacionLaboralId)) {
      ultimoCambioPorRelacion.set(
        cambio.relacionLaboralId,
        cambio.fechaCambio,
      );
    }
  }

  const varianteEstatus: Record<
    EstatusEmpleado,
    "success" | "warning" | "info" | "neutral"
  > = {
    ACTIVO: "success",
    INACTIVO: "neutral",
    INCAPACIDAD: "warning",
    VACACIONES: "info",
  };

  return (
    <>
      <Link
        href="/empleados"
        className="mb-4 inline-flex text-xs text-zinc-400 underline-offset-4 hover:text-white hover:underline"
      >
        ← Volver a Empleados
      </Link>

      <PageHeader
        titulo={persona.nombreCompleto ?? "Persona sin nombre"}
        descripcion={`Ficha 360 · identidad ${persona.estadoIdentidad} · ${relaciones.length} relación${
          relaciones.length === 1 ? "" : "es"
        } laboral${relaciones.length === 1 ? "" : "es"}`}
      />

      {rol === "LECTURA" && (
        <div className="mb-5 rounded-lg border border-sky-500/25 bg-sky-500/5 px-4 py-3 text-xs text-sky-200">
          Datos sensibles enmascarados por tu nivel de acceso (CURP, RFC, NSS,
          CLABE y cuenta).
        </div>
      )}

      <FichaPestanas
        cantidadNomina={nomina.length}
        nomina={<NominaEmpleado registros={nomina} relaciones={relaciones} />}
        datos={
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              <Seccion titulo="Identidad">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Campo
                    etiqueta="CURP"
                    valor={maskPII(persona.curp, rol)}
                    mono
                  />
                  <Campo
                    etiqueta="RFC"
                    valor={maskPII(persona.rfc, rol)}
                    mono
                  />
                  <Campo
                    etiqueta="NSS"
                    valor={maskPII(persona.nss, rol)}
                    mono
                  />
                  <Campo
                    etiqueta="Fecha de nacimiento"
                    valor={persona.fechaNacimiento}
                    mono
                  />
                  <Campo etiqueta="Sexo" valor={persona.sexo} />
                  <Campo
                    etiqueta="Lugar de nacimiento"
                    valor={persona.lugarNacimiento}
                  />
                  <Campo
                    etiqueta="Apellido paterno"
                    valor={persona.apellidoPaterno}
                  />
                  <Campo
                    etiqueta="Apellido materno"
                    valor={persona.apellidoMaterno}
                  />
                  <Campo etiqueta="Nombres" valor={persona.nombres} />
                </dl>
              </Seccion>

              <Seccion titulo="Contacto">
                {contacto ? (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Dato
                      etiqueta="Teléfono principal"
                      valor={contacto.telefonoPrincipal}
                    />
                    <Dato
                      etiqueta="Teléfono secundario"
                      valor={contacto.telefonoSecundario}
                    />
                    <Dato etiqueta="Correo" valor={contacto.email} />
                    <Dato
                      etiqueta="Correo secundario"
                      valor={contacto.emailSecundario}
                    />
                  </dl>
                ) : (
                  <p className="text-sm text-zinc-500">
                    Sin datos de contacto registrados.
                  </p>
                )}
              </Seccion>

              <Seccion titulo="Datos bancarios">
                {banco ? (
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Dato etiqueta="Banco" valor={banco.banco} />
                    <Dato etiqueta="CLABE" valor={maskPII(banco.clabe, rol)} />
                    <Dato
                      etiqueta="Cuenta"
                      valor={maskPII(banco.cuenta, rol)}
                    />
                  </dl>
                ) : (
                  <p className="text-sm text-zinc-500">
                    Sin datos bancarios registrados.
                  </p>
                )}
              </Seccion>

              <Seccion titulo="Domicilios">
                {domicilios.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    Sin domicilios registrados.
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {domicilios.map((domicilio, indice) => (
                      <li
                        key={`${domicilio.tipo}-${indice}`}
                        className="space-y-2"
                      >
                        <Badge variant="neutral">{domicilio.tipo}</Badge>
                        <dl className="grid gap-3 sm:grid-cols-2">
                          <Dato etiqueta="Calle" valor={domicilio.calle} />
                          <Dato
                            etiqueta="Número"
                            valor={domicilio.numeroExterior}
                          />
                          <Dato etiqueta="Colonia" valor={domicilio.colonia} />
                          <Dato
                            etiqueta="Código postal"
                            valor={domicilio.codigoPostal}
                          />
                          <Dato etiqueta="Ciudad" valor={domicilio.ciudad} />
                          <Dato etiqueta="Estado" valor={domicilio.estado} />
                        </dl>
                      </li>
                    ))}
                  </ul>
                )}
              </Seccion>
            </div>

            <div className="mt-5">
              <Seccion titulo="Relaciones laborales">
                {relaciones.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    Sin relaciones laborales registradas.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <tr>
                          <TableHead>No. empleado</TableHead>
                          <TableHead>Pagadora</TableHead>
                          <TableHead>Plaza</TableHead>
                          <TableHead>Puesto</TableHead>
                          <TableHead>Estatus operativo</TableHead>
                          <TableHead>Estatus empleado</TableHead>
                          <TableHead className="text-right">SDI IDSE</TableHead>
                          <TableHead>Alta</TableHead>
                          <TableHead>Baja</TableHead>
                        </tr>
                      </TableHeader>
                      <TableBody>
                        {relaciones.map((relacion) => (
                          <TableRow key={relacion.id}>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-mono text-xs">
                                  {relacion.noEmpleadoOficial ?? (
                                    <span className="text-zinc-500">
                                      sin número
                                    </span>
                                  )}
                                </span>
                                <span className="font-mono text-[11px] text-zinc-500">
                                  {relacion.noEmpleadoOriginal ?? ""}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {relacion.pagadora ?? (
                                <span className="text-zinc-600">—</span>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {relacion.plaza ?? (
                                <span className="text-zinc-600">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs">
                              {relacion.puesto ?? "—"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  relacion.estatus === "ACTIVO"
                                    ? "success"
                                    : "neutral"
                                }
                              >
                                {relacion.estatus}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <SelectorEstatusEmpleado
                                relacionId={relacion.id}
                                valor={relacion.estatusEmpleado}
                                soloLectura={soloLectura}
                                desde={formatearFechaCambio(
                                  ultimoCambioPorRelacion.get(relacion.id) ??
                                    null,
                                )}
                              />
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs tabular-nums">
                              {relacion.sdiIdse ?? (
                                <span className="text-zinc-600">—</span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs">
                              {relacion.fechaAlta ?? "—"}
                            </TableCell>
                            <TableCell className="text-xs">
                              {relacion.fechaBaja ?? "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Seccion>
            </div>

            <div className="mt-5">
              <Seccion titulo="Historial de estatus">
                {historialEstatus.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    Sin cambios registrados. El historial se llena desde ahora
                    en cada modificación del estatus.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <tr>
                        <TableHead>Fecha del cambio</TableHead>
                        <TableHead>Movimiento</TableHead>
                        <TableHead>Usuario</TableHead>
                        <TableHead>Motivo</TableHead>
                      </tr>
                    </TableHeader>
                    <TableBody>
                      {historialEstatus.map((cambio) => (
                        <TableRow key={cambio.id}>
                          <TableCell className="whitespace-nowrap font-mono text-xs text-zinc-300">
                            {formatearFechaCambio(cambio.fechaCambio)}
                          </TableCell>
                          <TableCell className="text-xs text-white">
                            <span className="flex flex-wrap items-center gap-2">
                              <Badge
                                variant={varianteEstatus[cambio.estatusNuevo]}
                              >
                                {ETIQUETA_ESTATUS_EMPLEADO[cambio.estatusNuevo]}
                              </Badge>
                              <span className="text-zinc-400">
                                {etiquetaCambioEstatus(
                                  cambio.estatusAnterior,
                                  cambio.estatusNuevo,
                                )}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-[11px] text-zinc-400">
                            {cambio.usuarioEmail ?? "sistema"}
                          </TableCell>
                          <TableCell className="text-xs text-zinc-400">
                            {cambio.motivo ?? "Cambio manual desde la Ficha 360"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </Seccion>
            </div>
          </>
        }
      />
    </>
  );
}
