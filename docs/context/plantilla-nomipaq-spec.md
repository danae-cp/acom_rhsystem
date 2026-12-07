# Especificación de Plantilla y Reglas de Negocio: PLANTILLA GENERAL.xlsx (Nomipaq / IDSE)

## 1. Contexto Operativo y Fuentes a Unificar
El sistema unifica y controla los datos maestros de empleados, movimientos de seguridad social (IMSS/IDSE) y nóminas provenientes de múltiples fuentes:
- **Fuentes de origen:** `Megon (ingreso_cliente)`, `Anaya (ingreso)`, `Registro Control`, y `Nóminas`.
- **Pagadoras / Razones Sociales:**
  - `Intela` (opera bajo la razón social de **Anaya**).
  - `Anaya`.
  - `Megon` *(confirmar si opera con razón social propia o bajo otra pagadora)*.
- **Regla de Inmutabilidad (Append-Only):** Los movimientos en los seguros sociales (`Alta`, `Modificación de Salario`, `Baja`, `Reingreso`) **NUNCA se sobreescriben**. Cada movimiento de instalación/subida y su respectivo **Folio IDSE** deben registrarse como eventos históricos independientes para mantener trazabilidad completa ante el IMSS.
- **Vacaciones y Antigüedad:** Se respeta la **fecha de ingreso original (antigüedad acumulada)** para el cálculo de días de vacaciones pagadas, incluso si el empleado cambia de pagadora o tiene movimientos de baja/reingreso administrativos.

---

## 2. Regla de Nomenclatura: `No. EMPLEADO`
El identificador `No. EMPLEADO` (Columna A) sigue la estructura: **`[L][EE]-[CCCCC]`** (o sin guion según formato de celda, validar en archivo):

1. **1er dígito (`L`):** Línea asignada.
2. **2do segmento (`EE`):** Código numérico de **Estado de ubicación** (1 al 32, orden alfabético oficial INEGI/México):
   - `1`: Aguascalientes | `2`: Baja California | `3`: Baja California Sur | `4`: Campeche | `5`: Chiapas | `6`: Chihuahua | `7`: Ciudad de México | `8`: Coahuila | `9`: Colima | `10`: Durango | `11`: Estado de México | `12`: Guanajuato | `13`: Guerrero | `14`: Hidalgo | `15`: Jalisco | `16`: Michoacán | `17`: Morelos | `18`: Nayarit | `19`: Nuevo León | `20`: Oaxaca | `21`: Puebla | `22`: Querétaro | `23`: Quintana Roo | `24`: San Luis Potosí | `25`: Sinaloa | `26`: Sonora | `27`: Tabasco | `28`: Tamaulipas | `29`: Tlaxcala | `30`: Veracruz | `31`: Yucatán | `32`: Zacatecas.
3. **Separador:** `-` (guion medio).
4. **5 dígitos (`CCCCC`):** Consecutivo asignado de acuerdo a la fecha de ingreso (ej. `00001`).

> **Nota para el parser:** Debido a que los estados del 10 al 32 tienen 2 dígitos, la longitud total varía entre 8 y 9 caracteres (`11-00045` vs `115-00045`). Extraer usando el guion `-` como delimitador.

---

## 3. Catálogo de Columnas (`PLANTILLA GENERAL.xlsx` — 37 Columnas: A – AK)
*El parser debe leer por índice de columna (`0..36`) para evitar colisiones con los encabezados repetidos (`FOLIO`, `FECHA MOVIMIENTO`, `SDI`).*

### Bloque 1: Identificación General y Salario Base (Fondo Blanco)
| Col | Encabezado Excel | Campo Destino (BD) | Tipo | Obligatorio | Regla de Limpieza / Validación |
|---|---|---|---|---|---|
| A | `No. EMPLEADO` | `employee_number` | string | Sí | Validar formato `^[0-9]([1-9]|[12][0-9]|3[0-2])-[0-9]{5}$` |
| B | `APELLIDO PATERNO` | `paternal_last_name` | string | Sí | Uppercase, trim, sin dobles espacios |
| C | `APELLIDO MATERNO` | `maternal_last_name` | string | No | Uppercase, trim; `null` si no aplica |
| D | `NOMBRE (S)` | `first_name` | string | Sí | Uppercase, trim, sin dobles espacios |
| E | `NSS` | `nss` | string | Sí | Exactamente 11 dígitos (leer como texto) |
| F | `RFC` | `rfc` | string | Sí | 13 caracteres alfanuméricos, sin guiones ni espacios |
| G | `CURP` | `curp` | string | Sí | 18 caracteres alfanuméricos, uppercase |
| H | `FECHA DE NACIMIENTO` | `birth_date` | date | Sí | `YYYY-MM-DD` en BD |
| I | `SDI IDSE` | `sdi_idse` | decimal(10,2) | Sí | Mayor a `0.00`; quitar `$` y comas |

### Bloque 2: Datos Demográficos Complementarios (Fondo Gris)
| Col | Encabezado Excel | Campo Destino (BD) | Tipo | Obligatorio | Regla de Limpieza / Validación |
|---|---|---|---|---|---|
| J | `SEXO` | `gender` | string | No | Normalizar (`M`/`F` o `H`/`M`) |
| K | `LUGAR DE NACIMIENTO` | `birth_place` | string | No | Uppercase, trim |
| L | `CODIGO POSTAL` | `fiscal_zip_code` | string | No | 5 dígitos exactos (CP fiscal SAT) |
| M | `ESTADO CIVIL` | `marital_status` | string | No | Uppercase, trim |

### Bloque 3 al 6: Historial de Movimientos IMSS / IDSE (Tabla `imss_movements` — Append-Only)
*Cada bloque con datos genera un registro inmutable en la tabla `imss_movements` asociado al `employee_id`, `pagadora` y `folio`.*

| Col | Bloque (Color) | Encabezado Excel | Tipo Movimiento | Campo en `imss_movements` |
|---|---|---|---|---|
| N | Verde | `FECHA ALTA` | `ALTA` | `effective_date` (`YYYY-MM-DD`) |
| O | Verde | `FOLIO` | `ALTA` | `idse_folio` (string, obligatorio si hay movimiento) |
| P | Verde | `FECHA MOVIMIENTO` | `ALTA` | `submission_date` (`YYYY-MM-DD`) |
| Q | Amarillo | `FECHA MODIFICACION DE SALARIO` | `MODIFICACION_SALARIO` | `effective_date` (`YYYY-MM-DD`) |
| R | Amarillo | `NUEVO SDI` | `MODIFICACION_SALARIO` | `sdi_amount` (`decimal(10,2)`) |
| S | Amarillo | `FOLIO` | `MODIFICACION_SALARIO` | `idse_folio` (string) |
| T | Amarillo | `FECHA MOVIMIENTO` | `MODIFICACION_SALARIO` | `submission_date` (`YYYY-MM-DD`) |
| U | Rojo | `FECHA BAJA` | `BAJA` | `effective_date` (`YYYY-MM-DD`) |
| V | Rojo | `FOLIO` | `BAJA` | `idse_folio` (string) |
| W | Rojo | `FECHA MOVIMIENTO` | `BAJA` | `submission_date` (`YYYY-MM-DD`) |
| X | Azul | `SDI` | `REINGRESO` | `sdi_amount` (`decimal(10,2)`) |
| Y | Azul | `FECHA REINGRESO` | `REINGRESO` | `effective_date` (`YYYY-MM-DD`) |
| Z | Azul | `FOLIO` | `REINGRESO` | `idse_folio` (string) |
| AA | Azul | `FECHA MOVIMIENTO` | `REINGRESO` | `submission_date` (`YYYY-MM-DD`) |

### Bloque 7: Domicilio, Infonavit, Datos Bancarios y Puesto (Fondo Blanco)
| Col | Encabezado Excel | Campo Destino (BD) | Tipo | Obligatorio | Regla de Limpieza / Validación |
|---|---|---|---|---|---|
| AB | `DOMICILIO` | `address` | string | No | Trim, reemplazar saltos de línea por espacio |
| AC | `CP` | `address_zip_code` | string | No | 5 dígitos exactos (CP del domicilio) |
| AD | `CREDITO INFONAVIT` | `infonavit_credit_number` | string | No | 10 dígitos; `null` si vacío, `"NO"` o `"N/A"` |
| AE | `V.S.M CUOTA FIJA` | `infonavit_discount_value` | decimal(10,4) | No | Valor de descuento Infonavit |
| AF | `CUENTA` | `bank_account` | string | No | Solo dígitos, leer como texto |
| AG | `CLABE INTERBANCARIA` | `clabe` | string | No | 18 dígitos exactos, leer como texto |
| AH | `BANCO` | `bank_name` | string | No | Uppercase, trim |
| AI | `PUESTO` | `job_title` | string | No | Uppercase, trim |
| AJ | `CIUDAD` | `city` | string | No | Uppercase, trim |
| AK | `ESTADO` | `state` | string | No | Uppercase, trim |

---

## 4. Reglas de Exportación a Nomipaq
- **Empleados no exportables:** Si falta cualquier campo obligatorio (`No. EMPLEADO`, `APELLIDO PATERNO`, `NOMBRE (S)`, `NSS`, `RFC`, `CURP`, `FECHA DE NACIMIENTO`, `SDI IDSE`) o falla una validación crítica → **excluir** del archivo de carga Nomipaq y registrar en `empleados_no_exportables_<YYYY-MM-DD>.csv` indicando fila, `No. EMPLEADO`, nombre y el motivo exacto.
- **Agrupación por Pagadora / Razón Social:** Se exporta **un archivo independiente por razón social / pagadora** (ej. `nomipaq_anaya_intela_<fecha>.txt`, `nomipaq_megon_<fecha>.txt`), dado que Nomipaq opera con bases de datos separadas por empresa/registro patronal. *(Confirmar si Intela y Anaya comparten el mismo registro patronal/BD en Nomipaq o van en archivos separados).*
- **Formato de Fechas en Exportación:** `DD/MM/YYYY` (estándar de importación en CONTPAQi Nomipaq).
- **Decimales:** `SDI` con 2 decimales fijos (`0.00`), punto `.` como separador decimal, sin signos de moneda ni comas.
- **Encoding:** Verificar en primera prueba de importación a Nomipaq si la versión instalada requiere `ISO-8859-1` (`Windows-1252`) para conservar `Ñ` y acentos sin caracteres corruptos (CONTPAQi suele preferir `Windows-1252` sobre `UTF-8` en layouts `.txt`/`.csv`).

---

## 5. Casos de Rechazo Conocidos (Nomipaq & IDSE)
- **CURP inválida:** Longitud distinta de 18 caracteres o estructura inválida → rechazo por Nomipaq.
- **NSS inválido:** Menor o mayor a 11 dígitos, o dígito verificador incorrecto → rechazo en IDSE/Nomipaq.
- **RFC inválido:** Longitud distinta de 13 caracteres (personas físicas) o homoclave faltante → rechazo en timbrado CFDI 4.0.
- **SDI = 0 o nulo:** Salario Diario Integrado igual o menor a `0.00` (o menor al salario mínimo vigente de la zona/frontera) → rechazo.
- **Código Postal fiscal inválido:** `CODIGO POSTAL` (col `L`) distinto de 5 dígitos o no coincidente con la Constancia de Situación Fiscal → rechazo al timbrar nómina CFDI 4.0.
- **CLABE interbancaria inválida:** Distinta de 18 dígitos cuando el método de pago es transferencia → rechazo en dispersión bancaria.
- **Movimiento sin Folio IDSE:** Intentar cerrar/confirmar un movimiento de seguridad social en el historial sin capturar su `FOLIO` de acuse correspondiente.
