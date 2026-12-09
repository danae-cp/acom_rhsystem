"use client";

import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import {
  analizarArchivo,
  importarHoja,
  previsualizarImportacion,
  type AnalisisArchivo,
  type Previsualizacion,
  type ResultadoImportacion,
  type ResumenHoja,
} from "@/app/(app)/importar/actions";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CAMPOS_CANONICOS,
  CAMPOS_OBLIGATORIOS,
  etiquetaCampo,
  faltantesObligatorios,
  type CampoCanonico,
} from "@/lib/importacion/diccionario-canonico";
import { plazaDesdeTexto } from "@/lib/importacion/plazas";
import { cn } from "@/lib/utils";
import { Dropzone } from "./dropzone";
import { Notificacion, type TipoAviso } from "./notificacion";

type Paso = "archivo" | "hoja" | "mapeo" | "vista" | "resultado";

const PASOS: { id: Paso; etiqueta: string }[] = [
  { id: "archivo", etiqueta: "Archivo" },
  { id: "hoja", etiqueta: "Hoja" },
  { id: "mapeo", etiqueta: "Mapeo" },
  { id: "vista", etiqueta: "Vista previa" },
  { id: "resultado", etiqueta: "Resultado" },
];

interface Opcion {
  codigo: string;
  nombre: string;
}

interface AvisoEstado {
  tipo: TipoAviso;
  titulo: string;
  detalle?: string;
}

interface WizardImportacionProps {
  contextos: Opcion[];
  plazas: Opcion[];
}

/** Wizard de importación: archivo -> hoja -> mapeo -> vista previa -> guardado. */
export function WizardImportacion({ contextos, plazas }: WizardImportacionProps) {
  const [paso, setPaso] = useState<Paso>("archivo");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [analisis, setAnalisis] = useState<AnalisisArchivo | null>(null);
  const [hojaNombre, setHojaNombre] = useState("");
  const [mapeo, setMapeo] = useState<Record<number, CampoCanonico | null>>({});
  const [pagadora, setPagadora] = useState("");
  const [plaza, setPlaza] = useState("");
  const [sdiPorDefecto, setSdiPorDefecto] = useState("");
  const [linea, setLinea] = useState(1);
  const [previa, setPrevia] = useState<Previsualizacion | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [aviso, setAviso] = useState<AvisoEstado | null>(null);
  const [ocupado, startTransition] = useTransition();

  const hoja = analisis?.hojas.find((h) => h.nombre === hojaNombre) ?? null;
  const faltantes = faltantesObligatorios(mapeo);

  function fallar(error: string) {
    setAviso({ tipo: "error", titulo: "No se pudo completar la acción", detalle: error });
  }

  function formularioConfig(): FormData {
    const fd = new FormData();
    if (archivo) fd.append("archivo", archivo, archivo.name);
    fd.append(
      "config",
      JSON.stringify({
        hoja: hojaNombre,
        mapeo,
        pagadora,
        plaza: plaza || null,
        sdiPorDefecto: sdiPorDefecto.trim() || null,
        linea,
      }),
    );
    return fd;
  }

  function cargarArchivo(nuevo: File) {
    setAviso(null);
    const fd = new FormData();
    fd.append("archivo", nuevo, nuevo.name);
    startTransition(async () => {
      const respuesta = await analizarArchivo(fd);
      if (!respuesta.ok) return fallar(respuesta.error);
      setArchivo(nuevo);
      setAnalisis(respuesta);
      setHojaNombre("");
      setPrevia(null);
      setResultado(null);
      setPaso("hoja");
    });
  }

  function elegirHoja(h: ResumenHoja) {
    const inicial: Record<number, CampoCanonico | null> = {};
    for (const columna of h.columnas) inicial[columna.columna] = columna.campo;

    setHojaNombre(h.nombre);
    setMapeo(inicial);
    // Plaza sugerida por el nombre de la hoja; "" = automática por fila.
    setPlaza(plazaDesdeTexto(h.nombre) ?? "");
    // Pagadora por defecto (confirmable): MEGON, según el prefijo MEGE de los códigos.
    setPagadora(contextos.some((c) => c.codigo === "MEGON") ? "MEGON" : "");
    setPrevia(null);
    setAviso(null);
    setPaso("mapeo");
  }

  function generarPrevia() {
    setAviso(null);
    startTransition(async () => {
      const respuesta = await previsualizarImportacion(formularioConfig());
      if (!respuesta.ok) return fallar(respuesta.error);
      setPrevia(respuesta);
    });
  }

  function importar() {
    setAviso(null);
    startTransition(async () => {
      const respuesta = await importarHoja(formularioConfig());
      if (!respuesta.ok) return fallar(respuesta.error);
      setResultado(respuesta);
      setPaso("resultado");
    });
  }

  function otraHoja() {
    setPrevia(null);
    setResultado(null);
    setAviso(null);
    setPaso("hoja");
  }

  function nuevoArchivo() {
    setArchivo(null);
    setAnalisis(null);
    setHojaNombre("");
    setMapeo({});
    setPagadora("");
    setPlaza("");
    setPrevia(null);
    setResultado(null);
    setAviso(null);
    setPaso("archivo");
  }

  return (
    <div className="space-y-6">
      <Stepper paso={paso} />

      {aviso && (
        <Notificacion tipo={aviso.tipo} titulo={aviso.titulo}>
          {aviso.detalle}
        </Notificacion>
      )}

      {paso === "archivo" && (
        <Card>
          <CardContent className="space-y-4">
            <Dropzone onArchivo={cargarArchivo} deshabilitado={ocupado} />
            {ocupado && <p className="text-sm text-zinc-400">Leyendo archivo…</p>}
          </CardContent>
        </Card>
      )}

      {paso === "hoja" && analisis && (
        <PasoHoja
          analisis={analisis}
          ocupado={ocupado}
          onElegir={elegirHoja}
          onCambiarArchivo={nuevoArchivo}
        />
      )}

      {paso === "mapeo" && hoja && (
        <PasoMapeo
          hoja={hoja}
          mapeo={mapeo}
          faltantes={faltantes}
          onCambiar={(columna, campo) => setMapeo((actual) => ({ ...actual, [columna]: campo }))}
          onVolver={() => setPaso("hoja")}
          onSiguiente={() => setPaso("vista")}
        />
      )}

      {paso === "vista" && hoja && (
        <PasoVista
          hoja={hoja}
          contextos={contextos}
          plazas={plazas}
          pagadora={pagadora}
          plaza={plaza}
          sdiPorDefecto={sdiPorDefecto}
          onSdiPorDefecto={setSdiPorDefecto}
          linea={linea}
          onLinea={setLinea}
          previa={previa}
          ocupado={ocupado}
          onPagadora={setPagadora}
          onPlaza={setPlaza}
          onGenerar={generarPrevia}
          onImportar={importar}
          onVolver={() => setPaso("mapeo")}
        />
      )}

      {paso === "resultado" && resultado && (
        <PasoResultado resultado={resultado} onOtraHoja={otraHoja} onNuevoArchivo={nuevoArchivo} />
      )}
    </div>
  );
}

function Stepper({ paso }: { paso: Paso }) {
  const actual = PASOS.findIndex((p) => p.id === paso);
  return (
    <ol className="flex flex-wrap gap-2 text-xs">
      {PASOS.map((p, i) => (
        <li
          key={p.id}
          aria-current={i === actual ? "step" : undefined}
          className={cn(
            "flex items-center gap-2 rounded-md border px-3 py-1.5",
            i === actual && "border-sky-400/50 bg-sky-400/10 text-sky-300",
            i < actual && "border-zinc-700 text-zinc-300",
            i > actual && "border-zinc-800 text-zinc-500",
          )}
        >
          <span className="tabular-nums">{i + 1}</span>
          {p.etiqueta}
        </li>
      ))}
    </ol>
  );
}

function PasoHoja({
  analisis,
  ocupado,
  onElegir,
  onCambiarArchivo,
}: {
  analisis: AnalisisArchivo;
  ocupado: boolean;
  onElegir: (hoja: ResumenHoja) => void;
  onCambiarArchivo: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Elige la hoja a importar</CardTitle>
        <CardDescription>
          {analisis.nombre} · {analisis.hojas.length} hojas. Solo se importan hojas que contengan los campos
          obligatorios: nombre, NSS, RFC y CURP.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Table>
          <TableHeader>
            <tr>
              <TableHead>Hoja</TableHead>
              <TableHead className="text-right">Registros</TableHead>
              <TableHead>Columnas reconocidas</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </tr>
          </TableHeader>
          <TableBody>
            {analisis.hojas.map((h) => {
              const bloqueada = h.faltantes.length > 0 || h.registros === 0;
              const reconocidas = h.columnas.filter((c) => c.campo !== null).length;
              return (
                <TableRow key={h.nombre}>
                  <TableCell className="font-medium text-white">{h.nombre}</TableCell>
                  <TableCell className="text-right tabular-nums">{h.registros}</TableCell>
                  <TableCell className="tabular-nums">
                    {reconocidas} de {h.columnas.filter((c) => c.encabezado.trim() !== "").length}
                  </TableCell>
                  <TableCell>
                    {h.registros === 0 ? (
                      <Badge variant="neutral">Vacía</Badge>
                    ) : h.faltantes.length > 0 ? (
                      <Badge variant="error">Faltan: {h.faltantes.map(etiquetaCampo).join(", ")}</Badge>
                    ) : (
                      <Badge variant="success">Importable</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      disabled={bloqueada || ocupado}
                      onClick={() => onElegir(h)}
                    >
                      Usar hoja
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        <div>
          <Button variant="ghost" onClick={onCambiarArchivo}>
            Cambiar archivo
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

const VARIANTE_CONFIANZA: Record<ResumenHoja["columnas"][number]["confianza"], BadgeProps["variant"]> = {
  ALTA: "success",
  MEDIA: "warning",
  NINGUNA: "neutral",
};

function PasoMapeo({
  hoja,
  mapeo,
  faltantes,
  onCambiar,
  onVolver,
  onSiguiente,
}: {
  hoja: ResumenHoja;
  mapeo: Record<number, CampoCanonico | null>;
  faltantes: CampoCanonico[];
  onCambiar: (columna: number, campo: CampoCanonico | null) => void;
  onVolver: () => void;
  onSiguiente: () => void;
}) {
  const columnas = hoja.columnas.filter((c) => c.encabezado.trim() !== "" || c.campo !== null);
  const usos = new Map<CampoCanonico, number>();
  for (const campo of Object.values(mapeo)) {
    if (campo) usos.set(campo, (usos.get(campo) ?? 0) + 1);
  }
  const repetidos = [...usos.entries()].filter(([, n]) => n > 1).map(([campo]) => etiquetaCampo(campo));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Revisa el mapeo de columnas</CardTitle>
        <CardDescription>
          Hoja {hoja.nombre} · {hoja.registros} registros. Corrige cualquier columna antes de continuar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {CAMPOS_OBLIGATORIOS.map((campo) => {
            const presente = !faltantes.includes(campo);
            return (
              <Badge key={campo} variant={presente ? "success" : "error"}>
                {presente ? "✓" : "✕"} {etiquetaCampo(campo)}
              </Badge>
            );
          })}
        </div>

        <Table>
          <TableHeader>
            <tr>
              <TableHead>Columna del archivo</TableHead>
              <TableHead>Campo canónico</TableHead>
              <TableHead>Sugerencia</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {columnas.map((c) => (
              <TableRow key={c.columna}>
                <TableCell className="font-mono text-xs text-zinc-300">
                  {c.encabezado.trim() || <span className="text-zinc-600">(sin encabezado)</span>}
                </TableCell>
                <TableCell>
                  <Select
                    aria-label={`Campo para ${c.encabezado || `columna ${c.columna + 1}`}`}
                    className="h-9"
                    value={mapeo[c.columna] ?? ""}
                    onChange={(e) =>
                      onCambiar(c.columna, e.target.value ? (e.target.value as CampoCanonico) : null)
                    }
                  >
                    <option value="">— No importar —</option>
                    {CAMPOS_CANONICOS.map((campo) => (
                      <option key={campo} value={campo}>
                        {etiquetaCampo(campo)}
                      </option>
                    ))}
                  </Select>
                </TableCell>
                <TableCell>
                  <Badge variant={VARIANTE_CONFIANZA[c.confianza]}>{c.confianza.toLowerCase()}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {repetidos.length > 0 && (
          <Notificacion tipo="aviso" titulo="Un mismo campo está asignado a varias columnas">
            {repetidos.join(", ")}. Se usará el primer valor no vacío de esas columnas.
          </Notificacion>
        )}

        <div className="flex items-center justify-between gap-4">
          <Button variant="ghost" onClick={onVolver}>
            Atrás
          </Button>
          <Button onClick={onSiguiente} disabled={faltantes.length > 0}>
            Continuar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

const VARIANTE_ESTADO: Record<"OK" | "ADVERTENCIA" | "ERROR", BadgeProps["variant"]> = {
  OK: "success",
  ADVERTENCIA: "warning",
  ERROR: "error",
};

function PasoVista({
  hoja,
  contextos,
  plazas,
  pagadora,
  plaza,
  sdiPorDefecto,
  onSdiPorDefecto,
  linea,
  onLinea,
  previa,
  ocupado,
  onPagadora,
  onPlaza,
  onGenerar,
  onImportar,
  onVolver,
}: {
  hoja: ResumenHoja;
  contextos: Opcion[];
  plazas: Opcion[];
  pagadora: string;
  plaza: string;
  sdiPorDefecto: string;
  onSdiPorDefecto: (valor: string) => void;
  linea: number;
  onLinea: (valor: number) => void;
  previa: Previsualizacion | null;
  ocupado: boolean;
  onPagadora: (valor: string) => void;
  onPlaza: (valor: string) => void;
  onGenerar: () => void;
  onImportar: () => void;
  onVolver: () => void;
}) {
  const aGuardar = previa ? previa.listas + previa.conAdvertencias : 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Configura la carga</CardTitle>
          <CardDescription>Hoja {hoja.nombre}. La pagadora es obligatoria; la plaza es opcional.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">Pagadora</span>
              <Select value={pagadora} onChange={(e) => onPagadora(e.target.value)}>
                <option value="">Selecciona una pagadora…</option>
                {contextos.map((c) => (
                  <option key={c.codigo} value={c.codigo}>
                    {c.nombre} ({c.codigo})
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">Plaza</span>
              <Select value={plaza} onChange={(e) => onPlaza(e.target.value)}>
                <option value="">Automática (plaza de la hoja o de cada fila)</option>
                {plazas.map((p) => (
                  <option key={p.codigo} value={p.codigo}>
                    {p.nombre} ({p.codigo})
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">SDI por defecto (opcional)</span>
              <Input
                inputMode="decimal"
                placeholder="Ej. 450.00"
                value={sdiPorDefecto}
                onChange={(e) => onSdiPorDefecto(e.target.value)}
              />
              <span className="text-xs text-zinc-500">
                Se aplica solo a las filas sin SDI en el archivo. Vacío = no aplicar.
              </span>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-zinc-500">Línea del No. empleado</span>
              <Input
                type="number"
                min={0}
                max={9}
                value={linea}
                onChange={(e) => onLinea(Number(e.target.value))}
              />
              <span className="text-xs text-zinc-500">
                Primer dígito del No. oficial. El estado sale de la plaza; el consecutivo es automático.
              </span>
            </label>
          </div>
          <div className="flex items-center justify-between gap-4">
            <Button variant="ghost" onClick={onVolver}>
              Atrás
            </Button>
            <Button variant="secondary" onClick={onGenerar} disabled={!pagadora || ocupado}>
              {ocupado && !previa ? "Analizando…" : "Generar vista previa"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {previa && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de la vista previa">
            <StatCard etiqueta="Registros" valor={previa.total} />
            <StatCard etiqueta="Listos" valor={previa.listas} tono="success" />
            <StatCard etiqueta="Con advertencias" valor={previa.conAdvertencias} tono="warning" />
            <StatCard
              etiqueta="Con errores"
              valor={previa.conErrores}
              detalle="No se importan"
              tono={previa.conErrores > 0 ? "error" : "neutral"}
            />
          </section>

          {!previa.sepomexCargado && (
            <Notificacion tipo="aviso" titulo="Catálogo SEPOMEX no cargado">
              Los códigos postales no se validan todavía. Ejecuta <span className="font-mono">npm run sepomex:load</span>.
            </Notificacion>
          )}

          <Card>
            <CardContent className="space-y-3">
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Registro</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>CURP</TableHead>
                    <TableHead>NSS</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Mensajes</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {previa.muestra.map((f) => (
                    <TableRow key={f.registro}>
                      <TableCell className="tabular-nums">{f.registro}</TableCell>
                      <TableCell className="font-medium text-white">{f.nombre ?? "—"}</TableCell>
                      <TableCell className="font-mono text-xs">{f.curp ?? "—"}</TableCell>
                      <TableCell className="font-mono text-xs">{f.nss ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant={VARIANTE_ESTADO[f.estado]}>{f.estado}</Badge>
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-zinc-400" title={f.mensajes.join(" · ")}>
                        {f.mensajes.slice(0, 3).join(" · ") || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {previa.muestra.length < previa.total && (
                <p className="text-xs text-zinc-500">
                  Mostrando {previa.muestra.length} de {previa.total} registros.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-zinc-400">
              Se guardarán {aGuardar} registros. Los {previa.conErrores} con error quedarán fuera hasta corregirse.
            </p>
            <Button onClick={onImportar} disabled={ocupado || aGuardar === 0}>
              {ocupado ? "Importando…" : `Importar ${aGuardar} registros`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function PasoResultado({
  resultado,
  onOtraHoja,
  onNuevoArchivo,
}: {
  resultado: ResultadoImportacion;
  onOtraHoja: () => void;
  onNuevoArchivo: () => void;
}) {
  const tipo: TipoAviso = resultado.fallidas.length > 0 ? "error" : resultado.omitidas.length > 0 ? "aviso" : "exito";

  return (
    <div className="space-y-4">
      <Notificacion
        tipo={tipo}
        titulo={`Se guardaron ${resultado.guardadas} de ${resultado.total} registros`}
      >
        {resultado.personasNuevas} personas nuevas · {resultado.personasActualizadas} actualizadas (ya existían
        por CURP).
      </Notificacion>

      {resultado.omitidas.length > 0 && (
        <Notificacion
          tipo="aviso"
          titulo={`${resultado.omitidas.length} registros omitidos por errores de validación`}
        >
          <Lista
            elementos={resultado.omitidas.map(
              (o) => `Registro ${o.registro} · ${o.nombre ?? "sin nombre"}: ${o.motivos.join(", ")}`,
            )}
          />
        </Notificacion>
      )}

      {resultado.fallidas.length > 0 && (
        <Notificacion tipo="error" titulo={`${resultado.fallidas.length} registros no pudieron guardarse`}>
          <Lista
            elementos={resultado.fallidas.map((f) => `Registro ${f.registro} · ${f.nombre ?? "sin nombre"}: ${f.error}`)}
          />
        </Notificacion>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/empleados" className={buttonVariants({ variant: "primary" })}>
          Ver empleados
        </Link>
        <Button variant="secondary" onClick={onOtraHoja}>
          Importar otra hoja
        </Button>
        <Button variant="ghost" onClick={onNuevoArchivo}>
          Nuevo archivo
        </Button>
      </div>
    </div>
  );
}

function Lista({ elementos }: { elementos: string[] }): ReactNode {
  const visibles = elementos.slice(0, 20);
  return (
    <>
      <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-400">
        {visibles.map((texto, i) => (
          <li key={i}>{texto}</li>
        ))}
      </ul>
      {elementos.length > visibles.length && (
        <p className="mt-2 text-xs text-zinc-500">…y {elementos.length - visibles.length} más.</p>
      )}
    </>
  );
}
