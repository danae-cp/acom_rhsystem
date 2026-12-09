"use client";

import { useState, useTransition } from "react";
import {
  descartarRevision,
  resolverRevision,
  type RespuestaRevision,
} from "@/app/(app)/revision/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface OpcionPlaza {
  codigo: string;
  nombre: string;
}

interface RegistroRevisionProp {
  id: string;
  lote: string;
  filaOrigen: number;
  errores: string[];
  datos: {
    nombreCompleto: string | null;
    curp: string | null;
    rfc: string | null;
    nss: string | null;
    fechaNacimiento: string | null;
    plazaCodigo: string | null;
  };
}

interface FormularioRevisionProps {
  registro: RegistroRevisionProp;
  plazas: OpcionPlaza[];
  soloLectura?: boolean;
}

function aplicarResultado(
  respuesta: RespuestaRevision,
  setEstado: (estado: { tipo: "ok" | "error"; texto: string } | null) => void,
) {
  if (respuesta.ok) setEstado({ tipo: "ok", texto: respuesta.mensaje });
  else setEstado({ tipo: "error", texto: respuesta.error });
}

/** Formulario de corrección de una fila rechazada por la importación. */
export function FormularioRevision({
  registro,
  plazas,
  soloLectura = false,
}: FormularioRevisionProps) {
  const [pendiente, startTransition] = useTransition();
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const sinNombre = !registro.datos.nombreCompleto;

  function guardar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (soloLectura) return;
    const datos = new FormData(evento.currentTarget);
    setEstado(null);

    startTransition(async () => {
      const respuesta = await resolverRevision({
        id: registro.id,
        curp: String(datos.get("curp") ?? ""),
        rfc: String(datos.get("rfc") ?? ""),
        nss: String(datos.get("nss") ?? ""),
        fechaNacimiento: String(datos.get("fechaNacimiento") ?? ""),
        plazaCodigo: String(datos.get("plazaCodigo") ?? ""),
      });
      aplicarResultado(respuesta, setEstado);
    });
  }

  function descartar() {
    if (soloLectura) return;
    setEstado(null);
    startTransition(async () => {
      const respuesta = await descartarRevision(registro.id);
      aplicarResultado(respuesta, setEstado);
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{registro.datos.nombreCompleto ?? "Sin nombre"}</CardTitle>
            <CardDescription>
              Fila {registro.filaOrigen} · {registro.lote}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {soloLectura && <Badge variant="info">Solo lectura</Badge>}
            <Badge variant="error">
              {registro.errores.length} error{registro.errores.length === 1 ? "" : "es"}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={guardar} className="space-y-4">
          <ul className="space-y-1 rounded-md border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-300">
            {registro.errores.map((error, indice) => (
              <li key={`${error}-${indice}`}>• {error}</li>
            ))}
          </ul>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">CURP</span>
              <Input
                name="curp"
                defaultValue={registro.datos.curp ?? ""}
                placeholder="18 caracteres"
                maxLength={18}
                autoComplete="off"
                disabled={soloLectura}
                className="font-mono text-xs"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">RFC</span>
              <Input
                name="rfc"
                defaultValue={registro.datos.rfc ?? ""}
                placeholder="13 caracteres"
                maxLength={13}
                autoComplete="off"
                disabled={soloLectura}
                className="font-mono text-xs"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">NSS</span>
              <Input
                name="nss"
                defaultValue={registro.datos.nss ?? ""}
                placeholder="11 dígitos"
                maxLength={11}
                autoComplete="off"
                disabled={soloLectura}
                className="font-mono text-xs"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">Fecha nacimiento</span>
              <Input
                name="fechaNacimiento"
                type="date"
                defaultValue={registro.datos.fechaNacimiento ?? ""}
                disabled={soloLectura}
                className="text-xs"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">Plaza</span>
              <Select
                name="plazaCodigo"
                defaultValue={registro.datos.plazaCodigo ?? ""}
                disabled={soloLectura}
              >
                <option value="">— Sin plaza —</option>
                {plazas.map((plaza) => (
                  <option key={plaza.codigo} value={plaza.codigo}>
                    {plaza.codigo} · {plaza.nombre}
                  </option>
                ))}
              </Select>
            </label>
          </div>

          {sinNombre && (
            <p className="text-xs text-amber-300">
              Este registro no tiene nombre. Si es una leyenda del archivo, descártalo.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {!soloLectura && (
              <>
                <Button type="submit" disabled={pendiente}>
                  {pendiente ? "Guardando…" : "Guardar y reintentar"}
                </Button>
                <Button type="button" variant="ghost" onClick={descartar} disabled={pendiente}>
                  Descartar
                </Button>
              </>
            )}
            {estado && (
              <span
                className={cn(
                  "text-xs",
                  estado.tipo === "error" ? "text-red-400" : "text-emerald-300",
                )}
              >
                {estado.texto}
              </span>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
