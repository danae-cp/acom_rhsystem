import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import {
  ETIQUETA_ESTATUS_EMPLEADO,
  type EstatusEmpleado,
} from "@/lib/nomina/estatus-empleado";
import type { FiltrosEmpleados } from "@/lib/empleados/paginacion";

interface BarraFiltrosProps {
  filtros: FiltrosEmpleados;
  plazas: { codigo: string; nombre: string }[];
  estatus: EstatusEmpleado[];
}

/** Formulario GET: los filtros viven en la URL, sin estado en el cliente. */
export function BarraFiltros({ filtros, plazas, estatus }: BarraFiltrosProps) {
  const hayFiltros = Boolean(filtros.q || filtros.plaza || filtros.estatus);

  return (
    <form
      method="get"
      action="/empleados"
      className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_200px_auto] md:items-end"
    >
      <label className="space-y-1.5">
        <span className="text-xs font-medium text-zinc-500">Buscar</span>
        <Input
          name="q"
          defaultValue={filtros.q}
          placeholder="Nombre, CURP, RFC, NSS o No. empleado"
          autoComplete="off"
        />
      </label>

      <label className="space-y-1.5">
        <span className="text-xs font-medium text-zinc-500">Plaza</span>
        <Select name="plaza" defaultValue={filtros.plaza}>
          <option value="">Todas</option>
          {plazas.map((p) => (
            <option key={p.codigo} value={p.codigo}>
              {p.nombre}
            </option>
          ))}
        </Select>
      </label>

      <label className="space-y-1.5">
        <span className="text-xs font-medium text-zinc-500">Estatus</span>
        <Select name="estatus" defaultValue={filtros.estatus}>
          <option value="">Todos</option>
          {estatus.map((e) => (
            <option key={e} value={e}>
              {ETIQUETA_ESTATUS_EMPLEADO[e]}
            </option>
          ))}
        </Select>
      </label>

      <div className="flex gap-2">
        <Button type="submit" variant="primary">
          Aplicar
        </Button>
        {hayFiltros && (
          <Link href="/empleados" className={buttonVariants({ variant: "ghost" })}>
            Limpiar
          </Link>
        )}
      </div>
    </form>
  );
}
