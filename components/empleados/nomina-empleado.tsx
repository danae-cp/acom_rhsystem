import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Ficha360Relacion } from "@/lib/empleados/ficha";
import type { RegistroNomina } from "@/lib/nomina/tipos";

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numero = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 });

function importe(valor: string): string {
  const parsed = Number(valor);
  return moneda.format(Number.isFinite(parsed) ? parsed : 0);
}

function cantidad(valor: string): string {
  const parsed = Number(valor);
  return numero.format(Number.isFinite(parsed) ? parsed : 0);
}

function Monto({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-800/70 py-1.5 last:border-0">
      <dt className="text-xs text-zinc-500">{etiqueta}</dt>
      <dd className="text-right font-mono text-xs tabular-nums text-zinc-300">
        {importe(valor)}
      </dd>
    </div>
  );
}

interface NominaEmpleadoProps {
  registros: RegistroNomina[];
  relaciones: Ficha360Relacion[];
}

/** Historial de nómina de una persona, con el detalle completo por periodo. */
export function NominaEmpleado({ registros, relaciones }: NominaEmpleadoProps) {
  const relacionesPorId = new Map(
    relaciones.map((relacion) => [relacion.id, relacion]),
  );
  const totalNeto = registros.reduce(
    (suma, registro) => suma + Number(registro.total),
    0,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Historial de Nómina</CardTitle>
        <CardDescription>
          {registros.length === 0
            ? "Todavía no hay periodos importados para esta persona."
            : `${registros.length} periodo${registros.length === 1 ? "" : "s"} · neto acumulado ${moneda.format(totalNeto)}`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {registros.length === 0 ? (
          <p className="text-sm text-zinc-500">
            Los periodos aparecerán aquí después de importar la hoja DESGLOSE
            desde el módulo Nómina.
          </p>
        ) : (
          <div className="space-y-4">
            {registros.map((registro) => {
              const relacion = relacionesPorId.get(registro.relacionLaboralId);
              return (
                <article
                  key={registro.id}
                  className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        {registro.periodoDe} — {registro.periodoA}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {relacion?.noEmpleadoOficial ??
                          relacion?.noEmpleadoOriginal ??
                          "Sin número"}
                        {relacion?.pagadora ? ` · ${relacion.pagadora}` : ""}
                        {relacion?.plaza ? ` · ${relacion.plaza}` : ""}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Badge variant="info">{registro.periodicidadPago}</Badge>
                      <Badge variant="neutral">
                        {cantidad(registro.diasPagados)} días
                      </Badge>
                    </div>
                  </div>

                  <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-md bg-emerald-400/5 px-3 py-2">
                      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Percepciones
                      </dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-emerald-300">
                        {importe(registro.totalPercepcion)}
                      </dd>
                    </div>
                    <div className="rounded-md bg-amber-400/5 px-3 py-2">
                      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Deducciones
                      </dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-amber-300">
                        {importe(registro.totalDeduccion)}
                      </dd>
                    </div>
                    <div className="rounded-md bg-sky-400/5 px-3 py-2">
                      <dt className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Neto
                      </dt>
                      <dd className="mt-1 text-sm font-semibold tabular-nums text-sky-300">
                        {importe(registro.total)}
                      </dd>
                    </div>
                  </dl>

                  <details className="mt-4 group">
                    <summary className="cursor-pointer text-xs font-medium text-sky-300 hover:text-sky-200">
                      Ver desglose completo
                    </summary>
                    <div className="mt-4 grid gap-5 lg:grid-cols-3">
                      <section>
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Control
                        </h4>
                        <dl>
                          <Monto
                            etiqueta="Salario real"
                            valor={registro.salarioReal}
                          />
                          <div className="flex justify-between py-1.5 text-xs text-zinc-500">
                            <dt>N DF / N DT / N faltas</dt>
                            <dd className="font-mono text-zinc-300">
                              {cantidad(registro.nDf)} /{" "}
                              {cantidad(registro.nDt)} /{" "}
                              {cantidad(registro.nFaltas)}
                            </dd>
                          </div>
                        </dl>
                      </section>
                      <section>
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Percepciones
                        </h4>
                        <dl>
                          <Monto
                            etiqueta="Descanso trabajado"
                            valor={registro.descansoTrabajado}
                          />
                          <Monto
                            etiqueta="Día festivo"
                            valor={registro.diaFestivo}
                          />
                          <Monto etiqueta="Rally" valor={registro.rally} />
                          <Monto etiqueta="Ventas" valor={registro.ventas} />
                          <Monto
                            etiqueta="Bono TP/Qiora"
                            valor={registro.bonoTpQiora}
                          />
                          <Monto
                            etiqueta="Referido"
                            valor={registro.referido}
                          />
                        </dl>
                      </section>
                      <section>
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Deducciones
                        </h4>
                        <dl>
                          <Monto etiqueta="SD" valor={registro.sd} />
                          <Monto etiqueta="Faltas" valor={registro.faltas} />
                          <Monto
                            etiqueta="Medio día"
                            valor={registro.medioDia}
                          />
                          <Monto
                            etiqueta="Incapacidad enfermedad"
                            valor={registro.incapacidadEnfermedad}
                          />
                          <Monto
                            etiqueta="Incapacidad accidente"
                            valor={registro.incapacidadAccidente}
                          />
                          <Monto
                            etiqueta="Infonavit"
                            valor={registro.infonavit}
                          />
                          <Monto
                            etiqueta="Ajuste Infonavit"
                            valor={registro.ajusteInfonavit}
                          />
                          <Monto etiqueta="Fonacot" valor={registro.fonacot} />
                          <Monto
                            etiqueta="Pronto pago"
                            valor={registro.prontoPago}
                          />
                          <Monto
                            etiqueta="Herramienta"
                            valor={registro.herramienta}
                          />
                          <Monto
                            etiqueta="Vehículo"
                            valor={registro.vehiculo}
                          />
                          <Monto etiqueta="Almacén" valor={registro.almacen} />
                          <Monto
                            etiqueta="Préstamos"
                            valor={registro.prestamos}
                          />
                        </dl>
                      </section>
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
