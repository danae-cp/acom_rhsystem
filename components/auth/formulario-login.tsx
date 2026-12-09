"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface FormularioLoginProps {
  callbackUrl: string;
}

export function FormularioLogin({ callbackUrl }: FormularioLoginProps) {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, null);

  return (
    <form action={accion} className="space-y-5">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      <div className="space-y-2">
        <label htmlFor="email" className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">
          Correo corporativo
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder="nombre@empresa.com"
          required
          autoFocus
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">
          Contraseña
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••"
          required
          className="h-11"
        />
      </div>

      {estado?.error && (
        <p
          role="alert"
          className="rounded-md border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-300"
        >
          {estado.error}
        </p>
      )}

      <Button type="submit" disabled={pendiente} className="h-11 w-full">
        {pendiente ? "Verificando…" : "Entrar"}
      </Button>
    </form>
  );
}
