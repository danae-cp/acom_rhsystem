import { Badge } from "@/components/ui/badge";
import type { Hallazgo } from "@/lib/revision/validar-persona";

/** Badges de validación: rojo para ERROR, amarillo para WARNING, verde si no hay hallazgos. */
export function HallazgosBadges({ hallazgos }: { hallazgos: Hallazgo[] }) {
  if (hallazgos.length === 0) {
    return <Badge variant="success">OK</Badge>;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {hallazgos.map((h, i) => (
        <Badge
          key={`${h.campo}-${h.codigo}-${i}`}
          variant={h.nivel === "ERROR" ? "error" : "warning"}
          title={h.codigo}
        >
          {h.nivel} · {h.campo.toUpperCase()}
        </Badge>
      ))}
    </div>
  );
}
