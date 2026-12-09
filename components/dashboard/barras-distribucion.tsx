import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Distribucion } from "@/lib/dashboard/estadisticas";

interface BarrasDistribucionProps {
  titulo: string;
  descripcion?: string;
  items: Distribucion[];
}

/** Gráfica de barras horizontales en CSS (sin dependencias). */
export function BarrasDistribucion({ titulo, descripcion, items }: BarrasDistribucionProps) {
  const maximo = Math.max(1, ...items.map((i) => i.valor));
  const total = items.reduce((suma, i) => suma + i.valor, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {descripcion && <CardDescription>{descripcion}</CardDescription>}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">Sin datos todavía.</p>
        ) : (
          <ul className="space-y-4">
            {items.map((item) => {
              const porcentaje = total > 0 ? Math.round((item.valor / total) * 100) : 0;
              return (
                <li key={item.etiqueta}>
                  <div className="mb-1.5 flex items-baseline justify-between text-sm">
                    <span className="font-mono text-xs text-zinc-200">{item.etiqueta}</span>
                    <span className="tabular-nums text-zinc-400">
                      {item.valor.toLocaleString("es-MX")} · {porcentaje}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800">
                    <div
                      className="h-1.5 rounded-full bg-sky-400"
                      style={{ width: `${(item.valor / maximo) * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
