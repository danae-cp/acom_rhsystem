import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });

import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { count, eq } from "drizzle-orm";
import { leerArchivoXlsx } from "../../lib/importacion/parser-xlsx";
import type { FilaSaneada } from "../../lib/importacion/promotor";

/**
 * E2E de persistencia (Fase 3.5):
 *   Excel real -> saneado -> INSERT/UPSERT en Neon -> lectura -> Nomipaq.
 *
 * Aislamiento: todo el flujo corre dentro de una transacción que termina con
 * un error centinela => ROLLBACK. Así se prueba la BD real sin dejar basura y
 * sin depender de datos persistentes entre ejecuciones.
 */

const RUTA_FIXTURE = join(process.cwd(), "test", "fixtures", "PLANTILLA GENERAL .xlsx");
const HAY_BD = Boolean(process.env.DATABASE_URL);
const HAY_FIXTURE = existsSync(RUTA_FIXTURE);

let modDb: typeof import("../../lib/db");
let promotor: typeof import("../../lib/importacion/promotor");
let cargar: typeof import("../../lib/nomina/cargar-empleado");
let exportar: typeof import("../../lib/nomina/exportar-nomipaq");
let asignacion: typeof import("../../lib/nomina/asignacion-no-empleado");
let revision: typeof import("../../lib/revision/corregir");
let schema: typeof import("../../lib/db/schema");

describe.skipIf(!HAY_BD || !HAY_FIXTURE)("Persistencia E2E — Excel -> Neon -> Nomipaq", () => {
  beforeAll(async () => {
    modDb = await import("../../lib/db");
    promotor = await import("../../lib/importacion/promotor");
    cargar = await import("../../lib/nomina/cargar-empleado");
    exportar = await import("../../lib/nomina/exportar-nomipaq");
    asignacion = await import("../../lib/nomina/asignacion-no-empleado");
    revision = await import("../../lib/revision/corregir");
    schema = await import("../../lib/db/schema");
  });

  afterAll(async () => {
    await modDb?.cerrarConexionTransaccional();
  });

  function filaColima(): FilaSaneada {
    const libro = leerArchivoXlsx(RUTA_FIXTURE);
    const hoja = libro.hojas.find((h) => h.nombre === "COLIMA");
    expect(hoja).toBeDefined();
    return promotor.construirFilaSaneada(hoja!, hoja!.filas[0], {
      filaOrigen: 2,
      // La plantilla operativa no trae SDI; lo captura nómina en la app.
      datosLaborales: { sdi: "450.00", sdiIdse: "450.00" },
    });
  }

  it("promueve la fila real de COLIMA, la relee desde la BD y genera la Base Maestra", async () => {
    const fila = filaColima();
    expect(fila.errores).toEqual([]);
    expect(fila.curp).toBe("MAAA960510HCMRLL06");
    expect(fila.apellidoPaterno).toBe("MARTINEZ");
    expect(fila.nombres).toBe("ALEXIS JAIR");
    expect(fila.noEmpleadoOriginal).toBe("MEGE3COLT0149");

    const CENTINELA = Symbol("rollback-e2e");
    let salida:
      | { noEmpleadoOficial: string; filaNomipaq: string[]; xlsxPrimerByte: number }
      | undefined;

    try {
      await modDb.dbTransaccional.transaction(async (tx) => {
        const prom = await promotor.promoverEmpleadoEn(tx, fila, {
          contextoCodigo: "MEGON",
          plazaCodigo: "COLIMA",
          fuente: "plantilla_general:COLIMA",
        });

        expect(prom.relacionLaboralIds).toHaveLength(1);
        expect(prom.relacionesCreadas + prom.relacionesActualizadas).toBe(1);
        const relacionId = prom.relacionLaboralIds[0];
        const noEmpleadoOficial = "132-99999";

        // El No. oficial lo asigna la aplicación, no el Excel.
        await tx
          .update(schema.relacionesLaborales)
          .set({ noEmpleadoOficial, updatedAt: new Date() })
          .where(eq(schema.relacionesLaborales.id, relacionId));

        // Lectura desde la BD (misma transacción) + consolidación.
        const empleados = await cargar.consolidarEmpleado(prom.personaId, tx);
        const empleado = empleados.find((e) => e.relacionLaboralId === relacionId);
        expect(empleado).toBeDefined();

        expect(empleado!.curp).toBe("MAAA960510HCMRLL06");
        expect(empleado!.nss).toBe("52139600838");
        expect(empleado!.fechaNacimiento).toBe("1996-05-10");
        expect(empleado!.pagadora).toBe("MEGON");
        expect(empleado!.plaza).toBe("COLIMA");
        expect(empleado!.noEmpleadoOficial).toBe(noEmpleadoOficial);
        expect(empleado!.noEmpleadoOriginal).toBe("MEGE3COLT0149");
        expect(empleado!.sdiIdse).toBe("450.0000");
        expect(empleado!.cpFiscal).toBe("28869");
        expect(empleado!.domicilio).toBe("MAR DE BEAUFORT 57");
        expect(empleado!.clabe).toBe("127180016902079421");

        // Exportación Nomipaq (mismo motor de la Fase 3).
        const { exportables, noExportables } = exportar.separarEmpleados([empleado!]);
        expect(noExportables).toEqual([]);
        expect(exportables).toHaveLength(1);

        const filaNomipaq = exportables[0].fila;
        expect(filaNomipaq[0]).toBe(noEmpleadoOficial);
        expect(filaNomipaq[1]).toBe("MARTINEZ");
        expect(filaNomipaq[2]).toBe("ALVAREZ");
        expect(filaNomipaq[3]).toBe("ALEXIS JAIR");
        expect(filaNomipaq[4]).toBe("52139600838");
        expect(filaNomipaq[5]).toBe("MAAA9605108F2");
        expect(filaNomipaq[6]).toBe("MAAA960510HCMRLL06");
        expect(filaNomipaq[7]).toBe("10/05/1996");
        expect(filaNomipaq[8]).toBe("450.00");
        expect(filaNomipaq[37]).toBe("MEGE3COLT0149");

        const xlsx = exportar.generarXlsxBaseMaestra([filaNomipaq]);
        expect(xlsx[0]).toBe(0x50); // firma ZIP (PK)

        salida = {
          noEmpleadoOficial,
          filaNomipaq,
          xlsxPrimerByte: xlsx[0],
        };

        throw CENTINELA;
      });
    } catch (error) {
      if (error !== CENTINELA) throw error;
    }

    expect(salida).toBeDefined();
    expect(salida!.filaNomipaq[0]).toBe("132-99999");
  });

  it("es idempotente: la misma CURP no duplica la persona ni la relación", async () => {
    const fila = filaColima();
    const CENTINELA = Symbol("rollback-idempotencia");

    try {
      await modDb.dbTransaccional.transaction(async (tx) => {
        const primera = await promotor.promoverEmpleadoEn(tx, fila, {
          contextoCodigo: "MEGON",
          plazaCodigo: "COLIMA",
        });
        const segunda = await promotor.promoverEmpleadoEn(tx, fila, {
          contextoCodigo: "MEGON",
          plazaCodigo: "COLIMA",
        });

        expect(segunda.personaId).toBe(primera.personaId);
        expect(segunda.personaCreada).toBe(false);
        expect(segunda.relacionesCreadas).toBe(0);
        expect(segunda.relacionesActualizadas).toBe(1);

        const [conteo] = await tx
          .select({ n: count() })
          .from(schema.personas)
          .where(eq(schema.personas.curp, fila.curp!));
        expect(conteo.n).toBe(1);

        throw CENTINELA;
      });
    } catch (error) {
      if (error !== CENTINELA) throw error;
    }
  });

  it("guarda el distrito en la relación y genera el No. oficial por plaza", async () => {
    const base = filaColima();
    const fila: FilaSaneada = {
      ...base,
      filaOrigen: 77,
      plazaCodigo: "GDL",
      distritoCodigo: "LOPEZ_MATEOS",
      noEmpleadoOficial: null,
      noEmpleadoOriginal: "TEST-DISTRITO",
      codigosEmpleado: ["TEST-DISTRITO"],
    };
    const CENTINELA = Symbol("rollback-distrito");
    let salida: { plaza: string | null; distrito: string | null; oficial: string | null } | undefined;

    try {
      await modDb.dbTransaccional.transaction(async (tx) => {
        const prom = await promotor.promoverEmpleadoEn(tx, fila, {
          contextoCodigo: "MEGON",
          generarNoEmpleado: (plaza, ejecutor) =>
            asignacion.siguienteNoEmpleadoOficial(ejecutor, 1, plaza),
        });

        const [rel] = await tx
          .select({
            plaza: schema.plazas.codigo,
            distrito: schema.distritos.codigo,
            oficial: schema.relacionesLaborales.noEmpleadoOficial,
          })
          .from(schema.relacionesLaborales)
          .leftJoin(schema.plazas, eq(schema.plazas.id, schema.relacionesLaborales.plazaId))
          .leftJoin(schema.distritos, eq(schema.distritos.id, schema.relacionesLaborales.distritoId))
          .where(eq(schema.relacionesLaborales.id, prom.relacionLaboralIds[0]));

        salida = { plaza: rel?.plaza ?? null, distrito: rel?.distrito ?? null, oficial: rel?.oficial ?? null };
        throw CENTINELA;
      });
    } catch (error) {
      if (error !== CENTINELA) throw error;
    }

    expect(salida?.plaza).toBe("GDL");
    expect(salida?.distrito).toBe("LOPEZ_MATEOS");
    expect(salida?.oficial).toMatch(/^115-\d{5}$/);
  });

  it("promueve una fila corregida en la bandeja de revisión y genera el No. oficial", async () => {
    const base = filaColima();
    const rechazada: FilaSaneada = {
      ...base,
      filaOrigen: 88,
      curp: null,
      rfc: null,
      nss: null,
      fechaNacimiento: null,
      plazaCodigo: "GDL",
      noEmpleadoOficial: null,
      noEmpleadoOriginal: "TEST-REVISION",
      codigosEmpleado: ["TEST-REVISION"],
      errores: ["identidad:sin_llave (se requiere CURP o RFC + fecha de nacimiento)"],
    };

    // El usuario captura la CURP en /revision: se revalida y ya es promovible.
    const corregida = revision.aplicarCorreccionesRevision(rechazada, {
      curp: "MAAA960510HCMRLL06",
    });
    expect(corregida.errores).toEqual([]);

    const CENTINELA = Symbol("rollback-revision");
    let salida: { plaza: string | null; oficial: string | null } | undefined;

    try {
      await modDb.dbTransaccional.transaction(async (tx) => {
        const prom = await promotor.promoverEmpleadoEn(tx, corregida, {
          contextoCodigo: "MEGON",
          fuente: "test:revision",
          generarNoEmpleado: (plaza, ejecutor) =>
            asignacion.siguienteNoEmpleadoOficial(ejecutor, 1, plaza),
        });

        const [rel] = await tx
          .select({
            plaza: schema.plazas.codigo,
            oficial: schema.relacionesLaborales.noEmpleadoOficial,
          })
          .from(schema.relacionesLaborales)
          .leftJoin(schema.plazas, eq(schema.plazas.id, schema.relacionesLaborales.plazaId))
          .where(eq(schema.relacionesLaborales.id, prom.relacionLaboralIds[0]));

        salida = { plaza: rel?.plaza ?? null, oficial: rel?.oficial ?? null };
        throw CENTINELA;
      });
    } catch (error) {
      if (error !== CENTINELA) throw error;
    }

    expect(salida?.plaza).toBe("GDL");
    expect(salida?.oficial).toMatch(/^115-\d{5}$/);
  });

  it("hace ROLLBACK completo si falla un insert posterior (atomicidad)", async () => {
    const base = filaColima();
    const curpSintetica = "XAXX010101HDFXXX01";
    const fila: FilaSaneada = { ...base, filaOrigen: 99, curp: curpSintetica };

    // Contexto inexistente => la relación laboral viola la FK después de que
    // la persona ya se insertó. La transacción debe revertir todo.
    await expect(
      promotor.promoverEmpleado(fila, {
        contextoId: "00000000-0000-0000-0000-000000000000",
      }),
    ).rejects.toThrow();

    const [persona] = await modDb.db
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(eq(schema.personas.curp, curpSintetica))
      .limit(1);

    expect(persona).toBeUndefined();
  });
});
