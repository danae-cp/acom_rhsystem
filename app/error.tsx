"use client";

import { Button } from "@/components/ui/button";

export default function ErrorDeRuta({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-lg border border-red-500/40 bg-red-500/5 p-6">
      <p className="text-sm font-semibold text-red-400">No se pudieron cargar los datos</p>
      <p className="mt-1 text-sm text-zinc-400">
        Revisa la conexión con la base de datos (DATABASE_URL) e inténtalo de nuevo.
      </p>
      <Button variant="secondary" className="mt-4" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}
