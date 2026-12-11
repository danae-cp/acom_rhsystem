import { describe, expect, it } from "vitest";
import {
  construirSeriesNomina,
  etiquetaPeriodo,
} from "../../../lib/dashboard/series-nomina";

describe("series de nómina", () => {
  it("suma percepciones, deducciones y neto del mismo periodo", () => {
    const series = construirSeriesNomina([
      {
        periodoDe: "2026-11-16",
        periodoA: "2026-11-30",
        percepciones: "1000.2500",
        deducciones: "200.0000",
        total: "800.2500",
      },
      {
        periodoDe: "2026-11-16",
        periodoA: "2026-11-30",
        percepciones: "500.0000",
        deducciones: "100.5000",
        total: "399.5000",
      },
    ]);

    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({
      etiqueta: "16–30 nov 2026",
      percepciones: 1500.25,
      deducciones: 300.5,
      total: 1199.75,
    });
  });

  it("ordena cronológicamente y conserva los ocho periodos más recientes", () => {
    const series = construirSeriesNomina(
      Array.from({ length: 10 }, (_, indice) => ({
        periodoDe: `2026-${String(indice + 1).padStart(2, "0")}-01`,
        periodoA: `2026-${String(indice + 1).padStart(2, "0")}-15`,
        percepciones: 100,
        deducciones: 20,
        total: 80,
      })).reverse(),
    );

    expect(series).toHaveLength(8);
    expect(series[0]?.periodoDe).toBe("2026-03-01");
    expect(series.at(-1)?.periodoDe).toBe("2026-10-01");
  });

  it("convierte nulos o importes inválidos en cero", () => {
    const [serie] = construirSeriesNomina([
      {
        periodoDe: "2026-12-01",
        periodoA: "2026-12-15",
        percepciones: null,
        deducciones: "no-numero",
        total: 0,
      },
    ]);
    expect(serie).toMatchObject({ percepciones: 0, deducciones: 0, total: 0 });
  });

  it("etiqueta periodos que cruzan meses sin depender de la zona horaria", () => {
    expect(etiquetaPeriodo("2026-11-16", "2026-12-15")).toBe(
      "16 nov 2026 – 15 dic 2026",
    );
  });
});
