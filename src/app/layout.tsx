import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./estilos.css";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Panel de scraping",
  description: "Extrae enlaces, imágenes, videos, etiquetas y HTML de cualquier página web.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={inter.className}>
      <body>{children}</body>
    </html>
  );
}
