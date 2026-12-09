"use client";

import { useEffect, useState, useTransition } from "react";
import { actualizarPlazaRelacion } from "@/app/(app)/empleados/actions";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface OpcionPlaza {
  codigo: string;
  nombre: string;
}

interface SelectorPlazaProps {
  relacionId: string;
  valor: string | null;
  plazas: OpcionPlaza[];
  soloLectura?: boolean;
}

/**
 * Dropdown de plaza con guardado inmediato. Al asignar plaza a una relación
 * sin No. oficial, la Server Action lo genera y lo devuelve para mostrarlo.
 */
export function SelectorPlaza({ relacionId, valor, plazas, soloLectura = false }: SelectorPlazaProps) {
  const [actual, setActual] = useState(valor ?? "");
  const [pendiente, startTransition] = useTransition();
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  useEffect(() => {
    setActual(valor ?? "");
  }, [valor]);

  function cambiar(nuevo: string) {
    setAviso(null);
    startTransition(async () => {
      const respuesta = await actualizarPlazaRelacion({
        relacionId,
        plazaCodigo: nuevo || null,
      });

      if (!respuesta.ok) {
        setActual(valor ?? "");
        setAviso({ tipo: "error", texto: respuesta.error });
        return;
      }

      setActual(nuevo);
      setAviso({
        tipo: "ok",
        texto: respuesta.noEmpleadoOficial
          ? `No. ${respuesta.noEmpleadoOficial}`
          : "Guardado",
      });
    });
  }

  if (soloLectura) {
    return (
      <span className="font-mono text-xs text-zinc-300">
        {valor ?? <span className="text-zinc-600">—</span>}
      </span>
    );
  }

  return (
    <div className="space-y-1">
      <Select
        aria-label="Plaza"
        value={actual}
        disabled={pendiente}
        onChange={(evento) => cambiar(evento.target.value)}
        className="h-8 w-[120px] text-xs"
      >
        <option value="">— Sin plaza —</option>
        {plazas.map((plaza) => (
          <option key={plaza.codigo} value={plaza.codigo}>
            {plaza.codigo}
          </option>
        ))}
      </Select>
      {pendiente && <span className="block text-[11px] text-zinc-500">Guardando…</span>}
      {!pendiente && aviso && (
        <span
          className={cn(
            "block text-[11px]",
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
