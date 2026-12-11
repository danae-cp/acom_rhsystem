import { z } from "zod";
import { ESTATUS_EMPLEADO, type EstatusEmpleado } from "./estatus-empleado";

/**
 * Esquemas de validación para el control de nómina.
 *
 * La validación de estatus es crítica: el cliente puede enviar cualquier texto
 * y la Server Action debe rechazarlo antes de tocar la base de datos.
 */

const ESTATUS_TUPLA = ESTATUS_EMPLEADO as unknown as [EstatusEmpleado, ...EstatusEmpleado[]];

export const estatusEmpleadoSchema = z.enum(ESTATUS_TUPLA);

export const actualizarEstatusEmpleadoSchema = z.object({
  relacionId: z.string().uuid("Relación laboral inválida"),
  estatus: estatusEmpleadoSchema,
});

export type ActualizarEstatusEmpleadoInput = z.infer<typeof actualizarEstatusEmpleadoSchema>;

const fechaISOSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (formato esperado YYYY-MM-DD)");

const montoNominaSchema = z
  .string()
  .regex(/^-?\d+(\.\d{1,4})?$/, "Monto inválido (máximo 4 decimales)");

/** Datos de una fila del desglose de nómina, ya normalizados. */
export const registroNominaDatosSchema = z
  .object({
    periodoDe: fechaISOSchema,
    periodoA: fechaISOSchema,
    periodicidadPago: z.string().trim().min(1).max(30),
    diasPagados: montoNominaSchema,
    nDf: montoNominaSchema,
    nDt: montoNominaSchema,
    nFaltas: montoNominaSchema,
    salarioReal: montoNominaSchema,
    descansoTrabajado: montoNominaSchema,
    diaFestivo: montoNominaSchema,
    rally: montoNominaSchema,
    ventas: montoNominaSchema,
    bonoTpQiora: montoNominaSchema,
    referido: montoNominaSchema,
    totalPercepcion: montoNominaSchema,
    sd: montoNominaSchema,
    faltas: montoNominaSchema,
    medioDia: montoNominaSchema,
    incapacidadEnfermedad: montoNominaSchema,
    incapacidadAccidente: montoNominaSchema,
    infonavit: montoNominaSchema,
    ajusteInfonavit: montoNominaSchema,
    fonacot: montoNominaSchema,
    prontoPago: montoNominaSchema,
    herramienta: montoNominaSchema,
    vehiculo: montoNominaSchema,
    almacen: montoNominaSchema,
    prestamos: montoNominaSchema,
    totalDeduccion: montoNominaSchema,
    total: montoNominaSchema,
  })
  .refine((datos) => datos.periodoDe <= datos.periodoA, {
    message: "El periodo inicial no puede ser posterior al periodo final",
    path: ["periodoDe"],
  });

export type RegistroNominaDatos = z.infer<typeof registroNominaDatosSchema>;
