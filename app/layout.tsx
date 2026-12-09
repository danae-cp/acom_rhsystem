import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Nomipaq Hub",
    template: "%s · Nomipaq Hub",
  },
  description: "Centralización, saneamiento y exportación de la Base Maestra para Nomipaq.",
};

/**
 * Layout raíz: solo documento y estilos.
 * El shell autenticado (sidebar + main) vive en `app/(app)/layout.tsx`; la
 * pantalla de login queda fuera de él.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={inter.variable}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
