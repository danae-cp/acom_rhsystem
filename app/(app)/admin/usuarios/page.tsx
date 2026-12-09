import { asc } from "drizzle-orm";
import { FormularioCrearUsuario } from "@/components/admin/formulario-crear-usuario";
import { TablaUsuarios, type UsuarioAdmin } from "@/components/admin/tabla-usuarios";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { normalizarRol } from "@/lib/auth/permisos";
import { requerirRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Usuarios" };

export default async function AdminUsuariosPage() {
  const admin = await requerirRol("ADMIN");

  const filas = await db
    .select({
      id: schema.usuarios.id,
      email: schema.usuarios.email,
      nombre: schema.usuarios.nombre,
      rol: schema.usuarios.rol,
      activo: schema.usuarios.activo,
      ultimoAcceso: schema.usuarios.ultimoAcceso,
      createdAt: schema.usuarios.createdAt,
    })
    .from(schema.usuarios)
    .orderBy(asc(schema.usuarios.nombre));

  const usuarios: UsuarioAdmin[] = filas.map((fila) => ({
    ...fila,
    rol: normalizarRol(fila.rol),
    ultimoAcceso: fila.ultimoAcceso?.toISOString() ?? null,
    createdAt: fila.createdAt.toISOString(),
  }));

  const activos = usuarios.filter((usuario) => usuario.activo).length;
  const administradores = usuarios.filter((usuario) => usuario.rol === "ADMIN").length;

  return (
    <>
      <PageHeader
        titulo="Usuarios"
        descripcion="Crea cuentas, ajusta roles y restablece contraseñas. Solo el rol Administrador puede acceder a esta sección."
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-3" aria-label="Resumen de usuarios">
        <StatCard etiqueta="Cuentas" valor={usuarios.length} detalle="Usuarios registrados" />
        <StatCard
          etiqueta="Activas"
          valor={activos}
          detalle="Pueden iniciar sesión"
          tono="success"
        />
        <StatCard
          etiqueta="Administradores"
          valor={administradores}
          detalle="Acceso total al sistema"
          tono="neutral"
        />
      </section>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Nueva cuenta</CardTitle>
          <CardDescription>
            La contraseña se guarda con hash scrypt y debe tener al menos 10 caracteres, una letra
            y un número.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormularioCrearUsuario />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cuentas existentes</CardTitle>
          <CardDescription>
            Cambia el rol o restablece la contraseña. Los cambios aplican en la siguiente petición
            del usuario.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TablaUsuarios usuarios={usuarios} usuarioActualId={admin.id} />
        </CardContent>
      </Card>
    </>
  );
}
