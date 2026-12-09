import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatSkeletonGrid } from "@/components/ui/esqueletos";

export default function CargaDashboard() {
  return (
    <>
      <PageHeader
        titulo="Dashboard"
        descripcion="Estado de la Base Maestra: volumen, calidad de datos y distribución por pagadora."
      />
      <StatSkeletonGrid />
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </>
  );
}
