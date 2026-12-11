"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FichaPestanasProps {
  datos: ReactNode;
  nomina: ReactNode;
  cantidadNomina: number;
}

/** Pestañas de la Ficha 360; el contenido se consulta en el servidor. */
export function FichaPestanas({
  datos,
  nomina,
  cantidadNomina,
}: FichaPestanasProps) {
  const [activa, setActiva] = useState<"datos" | "nomina">("datos");

  return (
    <div>
      <div
        role="tablist"
        aria-label="Secciones de la Ficha 360"
        className="mb-5 flex gap-1 border-b border-zinc-800"
      >
        <button
          type="button"
          role="tab"
          id="tab-datos"
          aria-controls="panel-datos"
          aria-selected={activa === "datos"}
          onClick={() => setActiva("datos")}
          className={cn(
            "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
            activa === "datos"
              ? "border-sky-400 text-white"
              : "border-transparent text-zinc-500 hover:text-zinc-200",
          )}
        >
          Datos del empleado
        </button>
        <button
          type="button"
          role="tab"
          id="tab-nomina"
          aria-controls="panel-nomina"
          aria-selected={activa === "nomina"}
          onClick={() => setActiva("nomina")}
          className={cn(
            "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
            activa === "nomina"
              ? "border-sky-400 text-white"
              : "border-transparent text-zinc-500 hover:text-zinc-200",
          )}
        >
          Nómina
          <span className="ml-2 rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] tabular-nums text-zinc-300">
            {cantidadNomina}
          </span>
        </button>
      </div>

      <div
        role="tabpanel"
        id={activa === "datos" ? "panel-datos" : "panel-nomina"}
        aria-labelledby={activa === "datos" ? "tab-datos" : "tab-nomina"}
      >
        {activa === "datos" ? datos : nomina}
      </div>
    </div>
  );
}
