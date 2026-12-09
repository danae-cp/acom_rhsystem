import { z } from "zod";
import { CAMPOS_CANONICOS, type CampoCanonico } from "./diccionario-canonico";

const CAMPOS_TUPLA = CAMPOS_CANONICOS as unknown as [CampoCanonico, ...CampoCanonico[]];

/**
 * Configuración enviada por el wizard. Viene del cliente: no es confiable,
 * por eso se valida antes de usarla.
 */
export const configImportacionSchema = z.object({
  hoja: z.string().min(1).max(64),
  mapeo: z.record(z.string().regex(/^\d+$/), z.enum(CAMPOS_TUPLA).nullable()),
  pagadora: z.string().regex(/^[A-Z0-9_]{1,40}$/, "Código de pagadora inválido"),
  plaza: z
    .string()
    .regex(/^[A-Z0-9_]{1,30}$/)
    .nullable(),
  /** SDI aplicado a las filas que no lo traen. Vacío = no aplicar. */
  sdiPorDefecto: z
    .string()
    .regex(/^\d{1,8}(\.\d{1,4})?$/, "SDI inválido")
    .refine((valor) => Number(valor) > 0, "El SDI debe ser mayor a 0")
    .nullable(),
  /** Línea (1 dígito) del No. empleado oficial generado. */
  linea: z.number().int().min(0).max(9),
});

export type ConfigImportacion = z.infer<typeof configImportacionSchema>;
