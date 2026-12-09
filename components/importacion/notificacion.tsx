import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TipoAviso = "exito" | "error" | "aviso";

const ESTILOS: Record<TipoAviso, { contenedor: string; titulo: string; marca: string }> = {
  exito: {
    contenedor: "border-emerald-400/40 bg-emerald-400/5",
    titulo: "text-emerald-300",
    marca: "bg-emerald-400",
  },
  error: {
    contenedor: "border-red-500/40 bg-red-500/5",
    titulo: "text-red-400",
    marca: "bg-red-500",
  },
  aviso: {
    contenedor: "border-amber-400/40 bg-amber-400/5",
    titulo: "text-amber-300",
    marca: "bg-amber-400",
  },
};

interface NotificacionProps {
  tipo: TipoAviso;
  titulo: string;
  children?: ReactNode;
}

/** Notificación en línea: éxito (verde), error (rojo) o aviso (ámbar). */
export function Notificacion({ tipo, titulo, children }: NotificacionProps) {
  const estilo = ESTILOS[tipo];
  return (
    <div
      role={tipo === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-lg border p-4", estilo.contenedor)}
    >
      <span aria-hidden className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", estilo.marca)} />
      <div className="space-y-1">
        <p className={cn("text-sm font-semibold", estilo.titulo)}>{titulo}</p>
        {children && <div className="text-sm text-zinc-300">{children}</div>}
      </div>
    </div>
  );
}
