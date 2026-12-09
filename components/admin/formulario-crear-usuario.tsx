"use client";

import { useRef, useState, useTransition } from "react";
import { crearUsuario, type RespuestaAdmin } from "@/app/(app)/admin/usuarios/actions";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { ETIQUETA_ROL, ROLES_USUARIO } from "@/lib/auth/permisos";

export function FormularioCrearUsuario() {
  const formulario = useRef<HTMLFormElement>(null);
  const [pendiente, startTransition] = useTransition();
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    setEstado(null);

    startTransition(async () => {
      const respuesta: RespuestaAdmin = await crearUsuario({
        nombre: String(datos.get("nombre") ?? ""),
        email: String(datos.get("email") ?? ""),
        password: String(datos.get("password") ?? ""),
        rol: String(datos.get("rol") ?? ""),
      });

      if (respuesta.ok) {
        setEstado({ tipo: "ok", texto: respuesta.mensaje });
        formulario.current?.reset();
      } else {
        setEstado({ tipo: "error", texto: respuesta.error });
      }
    });
  }

  return (
    <form
      ref={formulario}
      onSubmit={enviar}
      className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
    >
      <div className="space-y-1.5">
        <label
          htmlFor="nombre"
          className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500"
        >
          Nombre completo
        </label>
        <Input id="nombre" name="nombre" placeholder="Ana López" autoComplete="off" required />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500"
        >
          Correo
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="ana@empresa.com"
          autoComplete="off"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password"
          className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500"
        >
          Contraseña inicial
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          placeholder="10+ caracteres, letra y número"
          autoComplete="new-password"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="rol"
          className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500"
        >
          Rol
        </label>
        <Select id="rol" name="rol" defaultValue="LECTURA">
          {ROLES_USUARIO.map((rol) => (
            <option key={rol} value={rol}>
              {ETIQUETA_ROL[rol]} · {rol}
            </option>
          ))}
        </Select>
      </div>

      {estado && (
        <p
          role={estado.tipo === "error" ? "alert" : "status"}
          className={
            estado.tipo === "error"
              ? "rounded-md border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-300 md:col-span-2 xl:col-span-4"
              : "rounded-md border border-emerald-400/30 bg-emerald-400/5 px-3 py-2 text-xs text-emerald-300 md:col-span-2 xl:col-span-4"
          }
        >
          {estado.texto}
        </p>
      )}

      <div className="flex justify-end md:col-span-2 xl:col-span-4">
        <Button type="submit" disabled={pendiente} className="w-full sm:w-auto">
          {pendiente ? "Creando…" : "Crear usuario"}
        </Button>
      </div>
    </form>
  );
}
