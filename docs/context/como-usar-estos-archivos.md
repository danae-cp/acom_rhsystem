\# Cómo usar los archivos de contexto



\## Para el humano (tú)



1\. \*\*Guarda los 5 archivos\*\* en `/docs/context/` del repo.

2\. \*\*Completa\*\* `plantilla-nomipaq-spec.md` antes de la Fase 3.

3\. \*\*Adjunta\*\* `PLANTILLA GENERAL.xlsx` y `nomipaq-layout-example.xlsx` en 

&#x20;  `/docs/context/fixtures/`.

4\. \*\*Al iniciar con la IA\*\*, pega en el primer mensaje:

&#x20;  - El \*\*Prompt Maestro\*\* (arquitectura completa).

&#x20;  - El archivo \*\*ADR-000-decisiones-aprobadas.md\*\*.

&#x20;  - El archivo \*\*glosario-negocio.md\*\*.

&#x20;  - El archivo \*\*catalogos-seed.sql\*\*.

&#x20;  - Mensaje: \*"Ejecuta Fase 0 SOLO validando que los ADRs son aplicables. 

&#x20;    No propongas alternativas. Luego genera Fase 1 (migraciones Drizzle + seeds). 

&#x20;    Detente y espera mi aprobación."\*



\## Para la IA (pegar al inicio)



> \*\*Contrato de contexto:\*\*

> - Los ADRs en `ADR-000-decisiones-aprobadas.md` están \*\*aprobados\*\*. 

>   No los re-decipas.

> - El glosario en `glosario-negocio.md` define el \*\*vocabulario canónico\*\* 

>   del código y la UI. No inventes sinónimos.

> - Los catálogos en `catalogos-seed.sql` son \*\*la fuente de verdad\*\* para 

>   seeds. No agregues estados o códigos no listados.

> - El layout Nomipaq en `plantilla-nomipaq-spec.md` es \*\*incompleto\*\* hasta 

>   que el usuario lo complete. No asumas columnas.

> - Si detectas un bloqueo de un ADR, \*\*detente y reporta\*\* con propuesta 

>   (`ADR-XXX-rev`).



\## Orden de lectura recomendado para la IA

1\. Prompt Maestro (visión completa).

2\. ADRs (decisiones fijas).

3\. Glosario (vocabulario).

4\. Seeds (catálogos).

5\. Spec Nomipaq (incompleto, no asumir).



\## Fase 0 — Validación de ADRs (respuesta esperada de la IA)



La IA debe devolver una \*\*tabla de validación\*\* como esta:



| ADR | ¿Aplicable? | Bloqueos detectados | Acción propuesta |

|---|---|---|---|

| 001 | ✅ | Ninguno | Proceder |

| 002 | ✅ | Requiere cuenta Inngest | Usuario debe crear cuenta |

| 003 | ✅ | Ninguno | Proceder |

| ... | ... | ... | ... |



Solo después de esta validación se pasa a Fase 1.# Cómo usar los archivos de contexto



\## Para el humano (tú)



1\. \*\*Guarda los 5 archivos\*\* en `/docs/context/` del repo.

2\. \*\*Completa\*\* `plantilla-nomipaq-spec.md` antes de la Fase 3.

3\. \*\*Adjunta\*\* `PLANTILLA GENERAL.xlsx` y `nomipaq-layout-example.xlsx` en 

&#x20;  `/docs/context/fixtures/`.

4\. \*\*Al iniciar con la IA\*\*, pega en el primer mensaje:

&#x20;  - El \*\*Prompt Maestro\*\* (arquitectura completa).

&#x20;  - El archivo \*\*ADR-000-decisiones-aprobadas.md\*\*.

&#x20;  - El archivo \*\*glosario-negocio.md\*\*.

&#x20;  - El archivo \*\*catalogos-seed.sql\*\*.

&#x20;  - Mensaje: \*"Ejecuta Fase 0 SOLO validando que los ADRs son aplicables. 

&#x20;    No propongas alternativas. Luego genera Fase 1 (migraciones Drizzle + seeds). 

&#x20;    Detente y espera mi aprobación."\*



\## Para la IA (pegar al inicio)



> \*\*Contrato de contexto:\*\*

> - Los ADRs en `ADR-000-decisiones-aprobadas.md` están \*\*aprobados\*\*. 

>   No los re-decipas.

> - El glosario en `glosario-negocio.md` define el \*\*vocabulario canónico\*\* 

>   del código y la UI. No inventes sinónimos.

> - Los catálogos en `catalogos-seed.sql` son \*\*la fuente de verdad\*\* para 

>   seeds. No agregues estados o códigos no listados.

> - El layout Nomipaq en `plantilla-nomipaq-spec.md` es \*\*incompleto\*\* hasta 

>   que el usuario lo complete. No asumas columnas.

> - Si detectas un bloqueo de un ADR, \*\*detente y reporta\*\* con propuesta 

>   (`ADR-XXX-rev`).



\## Orden de lectura recomendado para la IA

1\. Prompt Maestro (visión completa).

2\. ADRs (decisiones fijas).

3\. Glosario (vocabulario).

4\. Seeds (catálogos).

5\. Spec Nomipaq (incompleto, no asumir).



\## Fase 0 — Validación de ADRs (respuesta esperada de la IA)



La IA debe devolver una \*\*tabla de validación\*\* como esta:



| ADR | ¿Aplicable? | Bloqueos detectados | Acción propuesta |

|---|---|---|---|

| 001 | ✅ | Ninguno | Proceder |

| 002 | ✅ | Requiere cuenta Inngest | Usuario debe crear cuenta |

| 003 | ✅ | Ninguno | Proceder |

| ... | ... | ... | ... |



Solo después de esta validación se pasa a Fase 1.

