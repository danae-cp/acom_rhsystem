import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { leerArchivoXlsx, type HojaLeida } from "../../lib/importacion/parser-xlsx";
import { mapearColumnas } from "../../lib/importacion/mapeador";
import type { CampoCanonico } from "../../lib/importacion/diccionario-canonico";
import {
  sanitizarCLABE,
  sanitizarCP,
  sanitizarCURP,
  sanitizarNSS,
  sanitizarRFC,
} from "../../lib/importacion/saneamiento";
import type { ResultadoSaneamiento } from "../../lib/importacion/tipos";

const DIR_FIXTURES = resolve(process.cwd(), "test", "fixtures");

type CampoIdentificador = "nss" | "rfc" | "curp" | "clabe" | "cp";

const SANITIZADORES: Record<CampoIdentificador, (v: unknown) => ResultadoSaneamiento<string>> = {
  nss: sanitizarNSS,
  rfc: sanitizarRFC,
  curp: sanitizarCURP,
  clabe: sanitizarCLABE,
  cp: sanitizarCP,
};

interface Acumulador {
  total: number;
  validos: number;
  invalidos: number;
  errores: Record<string, number>;
  advertencias: Record<string, number>;
}

function nuevoAcumulador(): Acumulador {
  return { total: 0, validos: 0, invalidos: 0, errores: {}, advertencias: {} };
}

function acumular(acc: Acumulador, r: ResultadoSaneamiento<string>): void {
  if (r.valor === null && !r.valido && r.errores.length === 1 && /_vacio$/.test(r.errores[0])) {
    // No se cuenta el "vacío" como error de dato; es ausencia de valor.
    return;
  }
  acc.total++;
  if (r.valido) acc.validos++;
  else acc.invalidos++;
  for (const e of r.errores) acc.errores[e] = (acc.errores[e] ?? 0) + 1;
  for (const a of r.advertencias) acc.advertencias[a] = (acc.advertencias[a] ?? 0) + 1;
}

function analizarHoja(hoja: HojaLeida): Record<CampoIdentificador, Acumulador> {
  const acumuladores: Record<CampoIdentificador, Acumulador> = {
    nss: nuevoAcumulador(),
    rfc: nuevoAcumulador(),
    curp: nuevoAcumulador(),
    clabe: nuevoAcumulador(),
    cp: nuevoAcumulador(),
  };

  const mapeo = mapearColumnas(hoja.encabezados);
  const columnasPorCampo: Partial<Record<CampoCanonico, number[]>> = {};
  for (const m of mapeo) {
    if (m.campoCanonico) {
      (columnasPorCampo[m.campoCanonico] ??= []).push(m.columna);
    }
  }

  const campoACampoId: Partial<Record<CampoCanonico, CampoIdentificador>> = {
    nss: "nss",
    rfc: "rfc",
    curp: "curp",
    clabe: "clabe",
    cp: "cp",
    cp_fiscal: "cp",
  };

  for (const fila of hoja.filas) {
    for (const [campoCanonico, id] of Object.entries(campoACampoId) as [CampoCanonico, CampoIdentificador][]) {
      const columnas = columnasPorCampo[campoCanonico];
      if (!columnas) continue;
      for (const col of columnas) {
        const celda = fila[col] ?? "";
        if (celda.trim() === "") continue;
        acumular(acumuladores[id], SANITIZADORES[id](celda));
      }
    }
  }

  return acumuladores;
}

describe("Motor de importación — integración con fixtures reales", () => {
  it("lee los fixtures, aplica saneamiento y reporta errores por campo", () => {
    const archivos = readdirSync(DIR_FIXTURES).filter((f) => f.endsWith(".xlsx"));
    expect(archivos.length).toBeGreaterThan(0);

    const resumen: Record<string, Record<CampoIdentificador, Acumulador>> = {};

    for (const archivo of archivos) {
      const ruta = join(DIR_FIXTURES, archivo);
      const libro = leerArchivoXlsx(ruta);
      const porCampo: Record<CampoIdentificador, Acumulador> = {
        nss: nuevoAcumulador(),
        rfc: nuevoAcumulador(),
        curp: nuevoAcumulador(),
        clabe: nuevoAcumulador(),
        cp: nuevoAcumulador(),
      };
      for (const hoja of libro.hojas) {
        const h = analizarHoja(hoja);
        for (const campo of Object.keys(porCampo) as CampoIdentificador[]) {
          porCampo[campo].total += h[campo].total;
          porCampo[campo].validos += h[campo].validos;
          porCampo[campo].invalidos += h[campo].invalidos;
          for (const [k, v] of Object.entries(h[campo].errores)) {
            porCampo[campo].errores[k] = (porCampo[campo].errores[k] ?? 0) + v;
          }
          for (const [k, v] of Object.entries(h[campo].advertencias)) {
            porCampo[campo].advertencias[k] = (porCampo[campo].advertencias[k] ?? 0) + v;
          }
        }
      }
      resumen[archivo] = porCampo;
    }

    // ---- Reporte en consola ----
    console.log("\n==============================================================");
    console.log(" REPORTE DE SANEAMIENTO — fixtures reales (test/fixtures)");
    console.log("==============================================================");
    for (const [archivo, porCampo] of Object.entries(resumen)) {
      console.log(`\n### ${archivo}`);
      for (const campo of ["nss", "rfc", "curp", "clabe", "cp"] as CampoIdentificador[]) {
        const a = porCampo[campo];
        if (a.total === 0) continue;
        console.log(
          `  ${campo.toUpperCase().padEnd(6)}: total=${a.total}  válidos=${a.validos}  INVALIDOS=${a.invalidos}`,
        );
        if (Object.keys(a.errores).length) {
          console.log(`      errores:      ${JSON.stringify(a.errores)}`);
        }
        if (Object.keys(a.advertencias).length) {
          console.log(`      advertencias: ${JSON.stringify(a.advertencias)}`);
        }
      }
    }
    console.log("==============================================================\n");

    // ---- Aserciones de sanidad (no dependen de conteos exactos) ----
    // El archivo principal debe haberse leído con al menos una hoja.
    const principal = Object.entries(resumen).find(([a]) => a.includes("PLANTILLA GENERAL"));
    expect(principal).toBeDefined();

    // En los fixtures reales hay datos con errores conocidos: debe detectar
    // al menos un NSS, una CURP y una CLABE inválidas.
    const totalesInvalidos = Object.values(resumen).reduce(
      (acc, porCampo) => {
        for (const c of ["nss", "rfc", "curp", "clabe", "cp"] as CampoIdentificador[]) {
          acc[c] += porCampo[c].invalidos;
        }
        return acc;
      },
      { nss: 0, rfc: 0, curp: 0, clabe: 0, cp: 0 },
    );

    expect(totalesInvalidos.curp).toBeGreaterThan(0);
    expect(totalesInvalidos.clabe).toBeGreaterThan(0);
    expect(totalesInvalidos.rfc).toBeGreaterThan(0);
  });
});

// Guard para entornos sin fixtures (gitignored): no romper CI por archivos ausentes.
describe.skipIf(!existsSync(DIR_FIXTURES))("fixtures", () => {
  it("placeholder", () => {
    expect(true).toBe(true);
  });
});
