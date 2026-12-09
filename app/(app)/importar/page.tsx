import { asc, eq } from "drizzle-orm";
import { WizardImportacion } from "@/components/importacion/wizard-importacion";
import { PageHeader } from "@/components/layout/page-header";
import { requerirRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = { title: "Importar" };

export default async function ImportarPage() {
  await requerirRol("ADMIN", "CAPTURISTA");

  const [contextos, plazas] = await Promise.all([
    db
      .select({ codigo: schema.contextos.codigo, nombre: schema.contextos.nombre })
      .from(schema.contextos)
      .where(eq(schema.contextos.activo, true))
      .orderBy(asc(schema.contextos.nombre)),
    db
      .select({ codigo: schema.plazas.codigo, nombre: schema.plazas.nombre })
      .from(schema.plazas)
      .orderBy(asc(schema.plazas.nombre)),
  ]);

  return (
    <>
      <PageHeader
        titulo="Importar"
        descripcion="Carga un archivo fuente .xlsx, revisa el mapeo y la vista previa, y guarda solo los registros válidos."
      />
      <WizardImportacion contextos={contextos} plazas={plazas} />
    </>
  );
}
