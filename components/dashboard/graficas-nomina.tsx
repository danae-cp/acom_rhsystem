import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { PuntoSerieNomina } from "@/lib/dashboard/series-nomina";

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function porcentaje(valor: number, maximo: number): number {
  return Math.max(0, Math.min(100, (Math.abs(valor) / maximo) * 100));
}

export function GraficaCostoNomina({ items }: { items: PuntoSerieNomina[] }) {
  const maximo = Math.max(1, ...items.map((item) => Math.abs(item.total)));
  const total = items.reduce((suma, item) => suma + item.total, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Costo de Nómina</CardTitle>
        <CardDescription>
          Neto pagado por periodo · {moneda.format(total)} en los periodos
          visibles.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Importa un desglose de nómina para ver el costo.
          </p>
        ) : (
          <ul className="space-y-4" aria-label="Costo neto por periodo">
            {items.map((item) => (
              <li key={item.clave}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-xs text-zinc-300">{item.etiqueta}</span>
                  <span className="whitespace-nowrap font-medium tabular-nums text-zinc-200">
                    {moneda.format(item.total)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-800">
                  <div
                    className="h-2 rounded-full bg-sky-400"
                    style={{ width: `${porcentaje(item.total, maximo)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function GraficaPercepcionesDeducciones({
  items,
}: {
  items: PuntoSerieNomina[];
}) {
  const maximo = Math.max(
    1,
    ...items.flatMap((item) => [
      Math.abs(item.percepciones),
      Math.abs(item.deducciones),
    ]),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Percepciones vs Deducciones</CardTitle>
        <CardDescription>
          Comparativo de importes brutos por periodo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Sin registros de percepciones o deducciones.
          </p>
        ) : (
          <>
            <div className="mb-5 flex gap-4 text-xs text-zinc-400" aria-hidden>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />{" "}
                Percepciones
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-400" />{" "}
                Deducciones
              </span>
            </div>
            <ul
              className="space-y-5"
              aria-label="Percepciones y deducciones por periodo"
            >
              {items.map((item) => (
                <li key={item.clave}>
                  <p className="mb-2 text-xs text-zinc-300">{item.etiqueta}</p>
                  <div className="space-y-2">
                    <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                      <div className="h-2 rounded-full bg-zinc-800">
                        <div
                          className="h-2 rounded-full bg-emerald-400"
                          style={{
                            width: `${porcentaje(item.percepciones, maximo)}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs tabular-nums text-emerald-300">
                        {moneda.format(item.percepciones)}
                      </span>
                    </div>
                    <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                      <div className="h-2 rounded-full bg-zinc-800">
                        <div
                          className="h-2 rounded-full bg-amber-400"
                          style={{
                            width: `${porcentaje(item.deducciones, maximo)}%`,
                          }}
                        />
                      </div>
                      <span className="text-xs tabular-nums text-amber-300">
                        {moneda.format(item.deducciones)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
