"use client";

import { useState, type DragEvent } from "react";
import { cn } from "@/lib/utils";

interface DropzoneProps {
  onArchivo: (archivo: File) => void;
  deshabilitado?: boolean;
}

/** Zona de arrastrar y soltar (o clic para elegir) para archivos .xlsx. */
export function Dropzone({ onArchivo, deshabilitado = false }: DropzoneProps) {
  const [arrastrando, setArrastrando] = useState(false);

  function alSoltar(evento: DragEvent<HTMLLabelElement>) {
    evento.preventDefault();
    setArrastrando(false);
    if (deshabilitado) return;
    const archivo = evento.dataTransfer.files[0];
    if (archivo) onArchivo(archivo);
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        if (!deshabilitado) setArrastrando(true);
      }}
      onDragLeave={() => setArrastrando(false)}
      onDrop={alSoltar}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-16 text-center transition-colors",
        arrastrando ? "border-sky-400 bg-sky-400/5" : "border-zinc-700 hover:border-zinc-500",
        deshabilitado && "pointer-events-none opacity-50",
      )}
    >
      <input
        type="file"
        accept=".xlsx"
        className="sr-only"
        disabled={deshabilitado}
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = "";
          if (archivo) onArchivo(archivo);
        }}
      />
      <span className="text-sm font-medium text-white">Arrastra tu archivo .xlsx aquí</span>
      <span className="text-xs text-zinc-500">o haz clic para elegirlo · máximo 10 MB</span>
    </label>
  );
}
