"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileDown,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  Upload,
  UserCog,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { cerrarSesion } from "@/lib/auth/actions";
import {
  ETIQUETA_ROL,
  puedeAcceder,
  type RolUsuario,
} from "@/lib/auth/permisos";
import { cn } from "@/lib/utils";

interface ItemNavegacion {
  href: string;
  etiqueta: string;
  icono: LucideIcon;
}

const NAVEGACION: ItemNavegacion[] = [
  { href: "/", etiqueta: "Dashboard", icono: LayoutDashboard },
  { href: "/importar", etiqueta: "Importar", icono: Upload },
  { href: "/empleados", etiqueta: "Empleados", icono: Users },
  { href: "/nomina", etiqueta: "Nómina", icono: WalletCards },
  { href: "/revision", etiqueta: "Revisión", icono: ShieldAlert },
  { href: "/exportar", etiqueta: "Exportar", icono: FileDown },
  { href: "/admin/usuarios", etiqueta: "Usuarios", icono: UserCog },
];

interface UsuarioSidebar {
  nombre: string;
  email: string;
  rol: RolUsuario;
}

export function AppSidebar({ usuario }: { usuario: UsuarioSidebar }) {
  const pathname = usePathname();
  const activo = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const items = NAVEGACION.filter((item) =>
    puedeAcceder(usuario.rol, item.href),
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-zinc-800 bg-zinc-950 md:flex">
        <div className="flex h-16 items-center gap-3 border-b border-zinc-800 px-6">
          <span aria-hidden className="h-3 w-3 rounded-sm bg-red-500" />
          <span className="text-sm font-semibold tracking-tight text-white">
            Nomipaq Hub
          </span>
        </div>

        <nav aria-label="Principal" className="flex-1 space-y-1 p-3">
          {items.map(({ href, etiqueta, icono: Icono }) => (
            <Link
              key={href}
              href={href}
              aria-current={activo(href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                activo(href)
                  ? "bg-zinc-900 font-medium text-white"
                  : "text-zinc-400 hover:bg-zinc-900/60 hover:text-white",
              )}
            >
              <Icono
                className={cn(
                  "h-4 w-4",
                  activo(href) ? "text-sky-400" : "text-zinc-500",
                )}
              />
              {etiqueta}
            </Link>
          ))}
        </nav>

        <div className="border-t border-zinc-800 px-4 py-4">
          <div className="mb-3 space-y-0.5">
            <p
              className="truncate text-xs font-medium text-white"
              title={usuario.nombre}
            >
              {usuario.nombre}
            </p>
            <p
              className="truncate text-[11px] text-zinc-500"
              title={usuario.email}
            >
              {usuario.email}
            </p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-sky-400">
              {ETIQUETA_ROL[usuario.rol]}
            </p>
          </div>

          <form action={cerrarSesion}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-md border border-zinc-800 px-3 py-2 text-xs text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <nav
        aria-label="Principal móvil"
        className="sticky top-0 z-30 flex items-center gap-1 overflow-x-auto border-b border-zinc-800 bg-zinc-950 px-3 py-2 md:hidden"
      >
        {items.map(({ href, etiqueta }) => (
          <Link
            key={href}
            href={href}
            aria-current={activo(href) ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm",
              activo(href) ? "bg-zinc-900 text-white" : "text-zinc-400",
            )}
          >
            {etiqueta}
          </Link>
        ))}
        <form action={cerrarSesion} className="ml-auto">
          <button
            type="submit"
            aria-label="Cerrar sesión"
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-500"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </form>
      </nav>
    </>
  );
}
