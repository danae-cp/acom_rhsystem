import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type TonoEstadistica = "neutral" | "error" | "warning" | "success";

const TONOS: Record<TonoEstadistica, { valor: string; borde: string }> = {
  neutral: { valor: "text-white", borde: "border-l-zinc-600" },
  error: { valor: "text-red-400", borde: "border-l-red-500" },
  warning: { valor: "text-amber-300", borde: "border-l-amber-400" },
  success: { valor: "text-emerald-300", borde: "border-l-emerald-400" },
};

interface StatCardProps {
  etiqueta: string;
  valor: number | string;
  detalle?: string;
  tono?: TonoEstadistica;
}

export function StatCard({
  etiqueta,
  valor,
  detalle,
  tono = "neutral",
}: StatCardProps) {
  return (
    <Card className={cn("border-l-2 p-5", TONOS[tono].borde)}>
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
        {etiqueta}
      </p>
      <p
        className={cn(
          "mt-3 text-3xl font-semibold tabular-nums",
          TONOS[tono].valor,
        )}
      >
        {typeof valor === "number" ? valor.toLocaleString("es-MX") : valor}
      </p>
      {detalle && <p className="mt-1 text-xs text-zinc-400">{detalle}</p>}
    </Card>
  );
}
