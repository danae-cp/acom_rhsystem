import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";

export function StatSkeletonGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <Card key={i} className="p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-8 w-16" />
          <Skeleton className="mt-3 h-3 w-32" />
        </Card>
      ))}
    </div>
  );
}

export function TablaSkeleton({ filas = 8 }: { filas?: number }) {
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_200px_auto]">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10 w-24" />
        </div>
        <div className="overflow-hidden rounded-lg border border-zinc-800">
          <div className="grid grid-cols-6 gap-4 border-b border-zinc-800 bg-zinc-900 px-4 py-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-3 w-20" />
            ))}
          </div>
          {Array.from({ length: filas }, (_, fila) => (
            <div key={fila} className="grid grid-cols-6 gap-4 border-b border-zinc-800 px-4 py-4 last:border-0">
              {Array.from({ length: 6 }, (_, c) => (
                <Skeleton key={c} className="h-3.5 w-full max-w-[140px]" />
              ))}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
