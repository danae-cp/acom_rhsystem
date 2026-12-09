import { PageHeader } from "@/components/layout/page-header";
import { TablaSkeleton } from "@/components/ui/esqueletos";

export default function CargaEmpleados() {
  return (
    <>
      <PageHeader
        titulo="Empleados"
        descripcion="Relaciones laborales consolidadas, con validación de identidad en vivo."
      />
      <TablaSkeleton />
    </>
  );
}
