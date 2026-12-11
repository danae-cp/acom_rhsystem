"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  importarNomina,
  type RespuestaImportacionNomina,
} from "@/app/(app)/nomina/actions";
import { Dropzone } from "@/components/importacion/dropzone";
import { Notificacion } from "@/components/importacion/notificacion";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/** Carga directa de la hoja DESGLOSE; no requiere mapeo manual. */
export function ImportadorNomina() {
  const router = useRouter();
  const [ocupado, startTransition] = useTransition();
  const [resultado, setResultado] = useState<RespuestaImportacionNomina | null>(
    null,
  );

  function cargar(archivo: File) {
    setResultado(null);
    const formData = new FormData();
    formData.append("archivo", archivo, archivo.name);

    startTransition(async () => {
      const respuesta = await importarNomina(formData);
      setResultado(respuesta);
      if (respuesta.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Dropzone onArchivo={cargar} deshabilitado={ocupado} />
      {ocupado && (
        <p className="text-sm text-zinc-400">
          Importando y actualizando periodos…
        </p>
      )}

      {resultado && !resultado.ok && (
        <Notificacion tipo="error" titulo="No se pudo importar la nómina">
          {resultado.error}
        </Notificacion>
      )}

      {resultado?.ok && (
        <div className="space-y-4">
          <Notificacion tipo="exito" titulo="Nómina procesada">
            {resultado.nombreArchivo} · hoja {resultado.hoja}. Los periodos
            existentes se actualizaron sin crear duplicados.
          </Notificacion>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              etiqueta="Guardados / actualizados"
              valor={resultado.importados}
              detalle="UPSERT por relación y periodo"
              tono="success"
            />
            <StatCard
              etiqueta="Omitidos"
              valor={resultado.omitidos.length}
              detalle="Sin identidad o datos inválidos"
              tono={resultado.omitidos.length > 0 ? "warning" : "neutral"}
            />
            <StatCard
              etiqueta="Repetidos en Excel"
              valor={resultado.duplicados}
              detalle="Se conservó la última captura"
              tono={resultado.duplicados > 0 ? "warning" : "neutral"}
            />
          </div>

          {resultado.omitidos.length > 0 && (
            <div className="max-h-72 overflow-auto rounded-lg border border-zinc-800">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Fila</TableHead>
                    <TableHead>Empleado</TableHead>
                    <TableHead>Motivo</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {resultado.omitidos.map((omitido, indice) => (
                    <TableRow key={`${omitido.fila}-${indice}`}>
                      <TableCell className="font-mono text-xs">
                        {omitido.fila}
                      </TableCell>
                      <TableCell className="text-xs">
                        {omitido.nombre ?? (
                          <Badge variant="neutral">Sin identidad</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-zinc-400">
                        {omitido.motivo}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
