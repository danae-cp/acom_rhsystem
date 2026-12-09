import type { AlertaNoEmpleado } from "@/lib/revision/consulta";

/**
 * Panel de WARNING: el estado codificado en el No. oficial no coincide con la
 * plaza de la relación. No corrige nada; solo avisa para que el usuario decida.
 */
export function AlertasNoEmpleado({ alertas }: { alertas: AlertaNoEmpleado[] }) {
  if (alertas.length === 0) return null;

  return (
    <div
      role="alert"
      className="mb-6 rounded-lg border border-amber-400/40 bg-amber-400/10 p-4"
    >
      <p className="text-sm font-semibold text-amber-300">
        ⚠ Alertas de No. de Empleado ({alertas.length})
      </p>
      <ul className="mt-2 space-y-1 text-xs text-amber-200">
        {alertas.map((alerta) => (
          <li key={alerta.relacionId}>
            <span className="font-mono text-amber-300">{alerta.noEmpleadoOficial}</span>
            {" · "}
            {alerta.nombreCompleto ?? "—"} — {alerta.alerta}
          </li>
        ))}
      </ul>
    </div>
  );
}
