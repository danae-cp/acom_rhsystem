import type { DefaultSession } from "next-auth";
import type { RolUsuario } from "@/lib/auth/permisos";

declare module "next-auth" {
  interface User {
    rol: RolUsuario;
  }

  interface Session {
    user: {
      id: string;
      rol: RolUsuario;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    rol?: RolUsuario;
  }
}
