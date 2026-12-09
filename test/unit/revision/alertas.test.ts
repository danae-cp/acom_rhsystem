import { describe, expect, it } from "vitest";
import { alertaNoEmpleadoPlaza, type MapaEstados } from "../../../lib/revision/alertas";

const MAPA: MapaEstados = {
  estadoPorPlaza: new Map([
    ["COLIMA", 9],
    ["LEON", 12],
    ["GDL", 15],
    ["TEPIC", 18],
    ["VER", 30],
  ]),
  nombrePorEstado: new Map([
    [7, "Ciudad de México"],
    [9, "Colima"],
    [15, "Jalisco"],
  ]),
};

describe("alertaNoEmpleadoPlaza", () => {
  it("emite WARNING cuando el estado del número no corresponde a la plaza", () => {
    expect(alertaNoEmpleadoPlaza("27-00001", "GDL", MAPA)).toBe(
      "El No. de Empleado dice Ciudad de México (07) pero la plaza es GDL. Revisar.",
    );
  });

  it("no emite alerta cuando el estado coincide con la plaza", () => {
    expect(alertaNoEmpleadoPlaza("115-00007", "GDL", MAPA)).toBeNull();
    expect(alertaNoEmpleadoPlaza("109-00019", "COLIMA", MAPA)).toBeNull();
  });

  it("no evalúa sin número, sin plaza o con plaza desconocida", () => {
    expect(alertaNoEmpleadoPlaza(null, "GDL", MAPA)).toBeNull();
    expect(alertaNoEmpleadoPlaza("115-00007", null, MAPA)).toBeNull();
    expect(alertaNoEmpleadoPlaza("115-00007", "OTRA", MAPA)).toBeNull();
  });

  it("ignora números que no tienen formato oficial", () => {
    expect(alertaNoEmpleadoPlaza("MEGE3COLT0149", "GDL", MAPA)).toBeNull();
  });
});
