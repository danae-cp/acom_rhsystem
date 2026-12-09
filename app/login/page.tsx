import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FormularioLogin } from "@/components/auth/formulario-login";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: Props) {
  const sesion = await auth();
  if (sesion?.user) redirect("/");

  const params = await searchParams;
  const callbackUrl = typeof params.callbackUrl === "string" ? params.callbackUrl : "/";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 px-5 py-12">
      {/* Textura discreta: retícula técnica, sin degradados llamativos. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: "radial-gradient(ellipse at center, black 25%, transparent 72%)",
        }}
      />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <span aria-hidden className="h-3.5 w-3.5 rounded-sm bg-red-500" />
          <span className="text-sm font-semibold tracking-tight text-white">Nomipaq Hub</span>
          <span className="ml-auto text-[10px] uppercase tracking-[0.22em] text-zinc-600">
            Acceso interno
          </span>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-8 shadow-2xl shadow-black/40 backdrop-blur">
          <div className="mb-7 space-y-2">
            <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-sky-400">
              Base Maestra
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-white">Iniciar sesión</h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Centraliza, depura y exporta la información de personal para Nomipaq.
            </p>
          </div>

          <FormularioLogin callbackUrl={callbackUrl} />

          <div className="mt-7 border-t border-zinc-800 pt-5">
            <p className="text-[11px] leading-relaxed text-zinc-500">
              Acceso restringido a personal autorizado. Los inicios de sesión y las acciones
              críticas quedan registrados en la bitácora de auditoría.
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-[10px] uppercase tracking-[0.24em] text-zinc-600">
          Nomipaq Hub · Swiss Dark Elegant
        </p>
      </div>
    </main>
  );
}
