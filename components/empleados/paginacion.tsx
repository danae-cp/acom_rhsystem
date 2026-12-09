import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { construirQuery, TAMANO_PAGINA, type FiltrosEmpleados } from "@/lib/empleados/paginacion";
import { cn } from "@/lib/utils";

interface PaginacionProps {
  filtros: FiltrosEmpleados;
  total: number;
  totalPaginas: number;
}

export function Paginacion({ filtros, total, totalPaginas }: PaginacionProps) {
  const pagina = Math.min(filtros.pagina, totalPaginas);
  const desde = total === 0 ? 0 : (pagina - 1) * TAMANO_PAGINA + 1;
  const hasta = Math.min(pagina * TAMANO_PAGINA, total);
  const hrefPagina = (p: number) => `/empleados${construirQuery({ ...filtros, pagina: p })}`;
  const estiloBoton = buttonVariants({ variant: "secondary", size: "sm" });

  return (
    <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span className="tabular-nums text-zinc-400">
        Mostrando {desde}–{hasta} de {total.toLocaleString("es-MX")}
      </span>
      <div className="flex items-center gap-2">
        {pagina > 1 ? (
          <Link href={hrefPagina(pagina - 1)} className={estiloBoton}>
            Anterior
          </Link>
        ) : (
          <span aria-disabled className={cn(estiloBoton, "pointer-events-none opacity-50")}>
            Anterior
          </span>
        )}
        <span className="px-2 tabular-nums text-zinc-400">
          Página {pagina} de {totalPaginas}
        </span>
        {pagina < totalPaginas ? (
          <Link href={hrefPagina(pagina + 1)} className={estiloBoton}>
            Siguiente
          </Link>
        ) : (
          <span aria-disabled className={cn(estiloBoton, "pointer-events-none opacity-50")}>
            Siguiente
          </span>
        )}
      </div>
    </div>
  );
}
