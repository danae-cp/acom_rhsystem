import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requerirUsuario } from "@/lib/auth/sesion";
import { ETIQUETA_ROL } from "@/lib/auth/permisos";

export const metadata = { title: "Sin acceso" };

export default async function SinAccesoPage() {
  const usuario = await requerirUsuario();

  return (
    <>
      <PageHeader
        titulo="Acceso restringido"
        descripcion="Tu cuenta no tiene permiso para abrir esta sección."
      />
      <Card>
        <CardContent className="space-y-4">
          <p className="text-sm text-zinc-300">
            Sesión iniciada como <span className="font-medium text-white">{usuario.email}</span> con
            el rol <span className="font-medium text-sky-300">{ETIQUETA_ROL[usuario.rol]}</span>.
          </p>
          <p className="text-sm text-zinc-400">
            Si necesitas acceso adicional, solicita al administrador que ajuste tu rol.
          </p>
          <Link href="/" className={buttonVariants({ variant: "secondary" })}>
            Volver al Dashboard
          </Link>
        </CardContent>
      </Card>
    </>
  );
}
