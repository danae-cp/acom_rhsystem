"use client";

import { Fragment, useState, useTransition } from "react";
import {
  actualizarRolUsuario,
  resetearPasswordUsuario,
  type RespuestaAdmin,
} from "@/app/(app)/admin/usuarios/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ETIQUETA_ROL, ROLES_USUARIO, type RolUsuario } from "@/lib/auth/permisos";

export interface UsuarioAdmin {
  id: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
  activo: boolean;
  ultimoAcceso: string | null;
  createdAt: string;
}

function fechaCorta(iso: string | null): string {
  if (!iso) return "—";
  return iso.slice(0, 16).replace("T", " ");
}

function FilaUsuario({
  usuario,
  usuarioActualId,
}: {
  usuario: UsuarioAdmin;
  usuarioActualId: string;
}) {
  const [rol, setRol] = useState<RolUsuario>(usuario.rol);
  const [resetAbierto, setResetAbierto] = useState(false);
  const [password, setPassword] = useState("");
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [pendiente, startTransition] = useTransition();

  const esUnoMismo = usuario.id === usuarioActualId;
  const rolCambiado = rol !== usuario.rol;

  function aplicar(respuesta: RespuestaAdmin) {
    if (respuesta.ok) {
      setMensaje({ tipo: "ok", texto: respuesta.mensaje });
    } else {
      setMensaje({ tipo: "error", texto: respuesta.error });
    }
  }

  function guardarRol() {
    setMensaje(null);
    startTransition(async () => {
      aplicar(await actualizarRolUsuario({ id: usuario.id, rol }));
    });
  }

  function restablecer() {
    setMensaje(null);
    startTransition(async () => {
      const respuesta = await resetearPasswordUsuario({ id: usuario.id, password });
      aplicar(respuesta);
      if (respuesta.ok) {
        setPassword("");
        setResetAbierto(false);
      }
    });
  }

  return (
    <Fragment>
      <TableRow>
        <TableCell>
          <div className="flex flex-col">
            <span className="font-medium text-white">{usuario.nombre}</span>
            {esUnoMismo && <span className="text-[11px] text-sky-400">Tu cuenta</span>}
          </div>
        </TableCell>
        <TableCell className="font-mono text-xs">{usuario.email}</TableCell>
        <TableCell>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={`Rol de ${usuario.email}`}
              value={rol}
              onChange={(evento) => setRol(evento.target.value as RolUsuario)}
              disabled={esUnoMismo || pendiente}
              className="h-8 w-36 text-xs"
            >
              {ROLES_USUARIO.map((opcion) => (
                <option key={opcion} value={opcion}>
                  {ETIQUETA_ROL[opcion]}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              variant="secondary"
              onClick={guardarRol}
              disabled={esUnoMismo || !rolCambiado || pendiente}
            >
              Guardar
            </Button>
          </div>
        </TableCell>
        <TableCell>
          <Badge variant={usuario.activo ? "success" : "neutral"}>
            {usuario.activo ? "Activa" : "Inactiva"}
          </Badge>
        </TableCell>
        <TableCell className="whitespace-nowrap text-xs text-zinc-400">
          {fechaCorta(usuario.ultimoAcceso)}
        </TableCell>
        <TableCell>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setMensaje(null);
              setResetAbierto((abierto) => !abierto);
            }}
            disabled={pendiente}
          >
            {resetAbierto ? "Cancelar" : "Restablecer contraseña"}
          </Button>
        </TableCell>
      </TableRow>

      {(mensaje || resetAbierto) && (
        <tr>
          <td colSpan={6} className="border-t border-zinc-800 bg-zinc-950/50 px-4 py-3">
            {mensaje && (
              <p
                role={mensaje.tipo === "error" ? "alert" : "status"}
                className={
                  mensaje.tipo === "error"
                    ? "text-xs text-red-300"
                    : "text-xs text-emerald-300"
                }
              >
                {mensaje.texto}
              </p>
            )}

            {resetAbierto && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Input
                  type="password"
                  value={password}
                  onChange={(evento) => setPassword(evento.target.value)}
                  placeholder="Nueva contraseña (10+ caracteres, letra y número)"
                  autoComplete="new-password"
                  className="h-8 max-w-md text-xs"
                  disabled={pendiente}
                />
                <Button
                  size="sm"
                  onClick={restablecer}
                  disabled={pendiente || password.length === 0}
                >
                  {pendiente ? "Guardando…" : "Guardar contraseña"}
                </Button>
              </div>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function TablaUsuarios({
  usuarios,
  usuarioActualId,
}: {
  usuarios: UsuarioAdmin[];
  usuarioActualId: string;
}) {
  if (usuarios.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-800 px-6 py-10 text-center">
        <p className="text-sm font-medium text-white">No hay cuentas registradas</p>
        <p className="mt-1 text-sm text-zinc-400">Crea la primera cuenta con el formulario.</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <tr>
          <TableHead>Nombre</TableHead>
          <TableHead>Correo</TableHead>
          <TableHead>Rol</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Último acceso</TableHead>
          <TableHead>Acciones</TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {usuarios.map((usuario) => (
          <FilaUsuario
            key={usuario.id}
            usuario={usuario}
            usuarioActualId={usuarioActualId}
          />
        ))}
      </TableBody>
    </Table>
  );
}
