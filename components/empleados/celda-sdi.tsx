"use client";

import { useEffect, useState, useTransition } from "react";
import { actualizarSdiRelacion } from "@/app/(app)/empleados/actions";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CeldaSdiProps {
  relacionId: string;
  valor: string | null;
}

/** Campo SDI editable en línea: guarda al salir del input o con Enter. */
export function CeldaSdi({ relacionId, valor }: CeldaSdiProps) {
  const [texto, setTexto] = useState(valor ?? "");
  const [ultimoGuardado, setUltimoGuardado] = useState(valor ?? "");
  const [pendiente, startTransition] = useTransition();
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  useEffect(() => {
    setTexto(valor ?? "");
    setUltimoGuardado(valor ?? "");
  }, [valor]);

  function guardar() {
    if (texto.trim() === ultimoGuardado.trim()) return;
    setAviso(null);
    startTransition(async () => {
      const respuesta = await actualizarSdiRelacion({ relacionId, sdi: texto });
      if (!respuesta.ok) {
        setAviso({ tipo: "error", texto: respuesta.error });
        return;
      }
      setUltimoGuardado(texto);
      setAviso({ tipo: "ok", texto: "Guardado" });
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Input
        aria-label="SDI IDSE"
        type="text"
        inputMode="decimal"
        value={texto}
        disabled={pendiente}
        onChange={(evento) => setTexto(evento.target.value)}
        onBlur={guardar}
        onKeyDown={(evento) => {
          if (evento.key === "Enter") evento.currentTarget.blur();
          if (evento.key === "Escape") {
            setTexto(valor ?? "");
            evento.currentTarget.blur();
          }
        }}
        title="Editar SDI"
        className="h-8 w-24 border-zinc-700 bg-zinc-950/60 text-right text-xs tabular-nums hover:border-sky-400/60"
      />
      {pendiente && <span className="text-[11px] text-zinc-500">Guardando…</span>}
      {!pendiente && aviso && (
        <span
          className={cn(
            "text-[11px]",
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
