"use client";

import { useEffect, useState, useTransition } from "react";
import { actualizarEstatusEmpleado } from "@/app/(app)/empleados/actions";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import {
  ESTATUS_EMPLEADO,
  ETIQUETA_ESTATUS_EMPLEADO,
  type EstatusEmpleado,
} from "@/lib/nomina/estatus-empleado";
import { cn } from "@/lib/utils";

interface SelectorEstatusEmpleadoProps {
  relacionId: string;
  valor: EstatusEmpleado;
  soloLectura?: boolean;
  /** Fecha ya formateada del último cambio, para responder "desde cuándo". */
  desde?: string | null;
}

/** Dropdown de estatus con guardado inmediato y reversa si el servidor falla. */
export function SelectorEstatusEmpleado({
  relacionId,
  valor,
  soloLectura = false,
  desde = null,
}: SelectorEstatusEmpleadoProps) {
  const [actual, setActual] = useState<EstatusEmpleado>(valor);
  const [pendiente, startTransition] = useTransition();
  const [aviso, setAviso] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);

  useEffect(() => {
    setActual(valor);
  }, [valor]);

  function cambiar(nuevo: EstatusEmpleado) {
    if (nuevo === actual) return;
    const anterior = actual;
    setActual(nuevo);
    setAviso(null);

    startTransition(async () => {
      const respuesta = await actualizarEstatusEmpleado({
        relacionId,
        estatus: nuevo,
      });
      if (!respuesta.ok) {
        setActual(anterior);
        setAviso({ tipo: "error", texto: respuesta.error });
        return;
      }
      setAviso({ tipo: "ok", texto: "Guardado" });
    });
  }

  if (soloLectura) {
    const variante =
      valor === "ACTIVO"
        ? "success"
        : valor === "VACACIONES"
          ? "info"
          : valor === "INCAPACIDAD"
            ? "warning"
            : "neutral";
    return (
      <div className="space-y-1">
        <Badge variant={variante}>{ETIQUETA_ESTATUS_EMPLEADO[valor]}</Badge>
        {desde && (
          <span className="block text-[11px] text-zinc-500">Desde {desde}</span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <Select
        aria-label="Estatus del empleado"
        value={actual}
        disabled={pendiente}
        onChange={(evento) => cambiar(evento.target.value as EstatusEmpleado)}
        className="h-8 w-[142px] text-xs"
      >
        {ESTATUS_EMPLEADO.map((estatus) => (
          <option key={estatus} value={estatus}>
            {ETIQUETA_ESTATUS_EMPLEADO[estatus]}
          </option>
        ))}
      </Select>
      {desde && (
        <span className="block max-w-[170px] text-[11px] text-zinc-500">
          Desde {desde}
        </span>
      )}
      {(actual === "INCAPACIDAD" || actual === "INACTIVO") && (
        <span className="block max-w-[170px] text-[11px] text-amber-300/90">
          No cuenta como activo
        </span>
      )}
      {pendiente && (
        <span className="block text-[11px] text-zinc-500">Guardando…</span>
      )}
      {!pendiente && aviso && (
        <span
          role={aviso.tipo === "error" ? "alert" : "status"}
          className={cn(
            "block max-w-[170px] text-[11px]",
            aviso.tipo === "error" ? "text-red-400" : "text-emerald-300",
          )}
          title={aviso.texto}
        >
          {aviso.texto}
        </span>
      )}
    </div>
  );
}
