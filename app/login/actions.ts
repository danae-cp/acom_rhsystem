"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn } from "@/auth";

const esquemaCredenciales = z.object({
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z.string().min(1, "La contraseña es obligatoria"),
});

export type EstadoLogin = { error: string } | null;

/** Evita redirecciones abiertas: solo rutas internas relativas. */
function rutaSegura(valor: FormDataEntryValue | null): string {
  const texto = String(valor ?? "");
  if (texto.startsWith("/") && !texto.startsWith("//")) return texto;
  return "/";
}

export async function iniciarSesion(
  _estado: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const datos = esquemaCredenciales.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!datos.success) {
    return { error: "Ingresa un correo y una contraseña válidos." };
  }

  try {
    await signIn("credentials", {
      email: datos.data.email,
      password: datos.data.password,
      redirectTo: rutaSegura(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        return { error: "Correo o contraseña incorrectos." };
      }
      return { error: "No se pudo iniciar sesión. Intenta de nuevo." };
    }
    // `signIn` exitoso lanza NEXT_REDIRECT: se debe relanzar.
    throw error;
  }

  return null;
}
