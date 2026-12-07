\# Glosario de Negocio (usar estos términos literalmente en código y UI)



\## Entidades

\- \*\*Persona:\*\* identidad única de una persona física (CURP como llave). Vive en `personas`.

\- \*\*Relación laboral:\*\* vínculo entre una persona y una pagadora/plaza en un momento dado. 

&#x20; Una persona puede tener N relaciones. Vive en `relaciones\_laborales`.

\- \*\*Contexto / Pagadora:\*\* la entidad que paga la nómina (Megon, Intela/Anaya, etc.).

\- \*\*Plaza:\*\* ubicación operativa (COLIMA, LEON, GDL, TEPIC...).

\- \*\*Distrito:\*\* subdivisión de plaza (LOPEZ MATEOS, ESTADIO, BARRANCA, PRIMAVERA...).

\- \*\*Lote de importación:\*\* una carga de archivo. Vive en `lotes\_importacion`.

\- \*\*Movimiento IMSS:\*\* evento reportado al IMSS (ALTA, BAJA, MODIFICACION\_SALARIO, REINGRESO). 

&#x20; Append-only.

\- \*\*Movimiento de vacaciones:\*\* evento del ledger (DEVENGO\_ANIVERSARIO, DISFRUTADA, PAGADA, AJUSTE). 

&#x20; Append-only.

\- \*\*No. Empleado original:\*\* código operativo tal cual viene de la fuente (`MEGE3COLT0165`). 

&#x20; Inmutable.

\- \*\*No. Empleado oficial:\*\* código generado por el sistema con formato `<Línea><Estado 1..32>-<Consecutivo 5>` 

&#x20; (ej. `115-00001`), usado para Nomipaq.

\- \*\*Base Maestra:\*\* exportación consolidada lista para Nomipaq.

\- \*\*Provision:\*\* lote que se sube a Nomipaq para timbrado.



\## Estados operativos (catálogo cerrado)

\- `ACTIVO`: empleado vigente con código asignado.

\- `ESPERA\_AUDITORIA`: pendiente de validación.

\- `ESPERA\_BAJA`: baja en proceso.

\- `INCAPACITADO`: incapacidad temporal.

\- `INDETERMINADO`: contrato indeterminado (código asignado pero sin fecha definida).

\- `DETERMINADO`: contrato determinado.

\- `DE\_TERCERO\_ESPERA\_CURSO`: tercero, pendiente de curso.

\- `BAJA\_PENDIENTE`: baja solicitada, no efectiva.

\- `PROVISIONAL`: persona creada sin validación completa (solo en `personas`).



\## Reglas de dominio

\- \*\*SDI:\*\* Salario Diario Integrado. `NUMERIC(12,4)`.

\- \*\*SDI IDSE:\*\* SDI reportado en el sistema IDSE del IMSS.

\- \*\*V.SM Cuota Fija:\*\* Valor en Salarios Mínimos de la Cuota Fija (crédito Infonavit).

\- \*\*FFM:\*\* Fecha Fin de Movimiento (observado en GDL).

\- \*\*Antigüedad real:\*\* se calcula desde `fecha\_alta` respetando `fecha\_reingreso` si existe.

\- \*\*Devengo de vacaciones:\*\* acumulación por año de antigüedad según LFT.

\- \*\*Días disfrutados:\*\* días tomados (reduce saldo).

\- \*\*Días pagados:\*\* días liquidados en nómina (reduce saldo).



\## Fuentes (nombres oficiales)

1\. `megon\_ingreso\_cliente`

2\. `anaya\_ingreso`

3\. `empleados\_con\_pagadora`

4\. `otros\_registros`

5\. `registro\_control`

6\. `nominas`



\## Prohibiciones de lenguaje

\- \*\*No\*\* usar "empleado" para referirse a la persona → usar "persona".

\- \*\*No\*\* usar "salario" cuando se refiere a SDI → son distintos.

\- \*\*No\*\* llamar "código" a `no\_empleado\_original` sin aclarar si es original u oficial.

\- \*\*No\*\* decir "importar" cuando se habla de "promover" (importar = subir archivo; promover = pasar de staging a canónico).

\- \*\*No\*\* decir "borrar" → usar "cancelar" (con motivo auditado) o "ignorar" (fila específica).

