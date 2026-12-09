import type { ReactNode } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { requerirUsuario } from "@/lib/auth/sesion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Shell del área autenticada. Revalida la cuenta contra la base de datos en
 * cada petición; el middleware ya filtró por rol, esto es defensa en profundidad.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const usuario = await requerirUsuario();

  return (
    <>
      <AppSidebar usuario={usuario} />
      <div className="md:pl-60">
        <main className="mx-auto max-w-7xl px-6 py-8 md:py-10">{children}</main>
      </div>
    </>
  );
}
