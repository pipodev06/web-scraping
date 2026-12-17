import type { Metadata } from "next";
import "./estilos.css";

export const metadata: Metadata = {
  title: "Panel de scraping",
  description: "Extrae enlaces, imágenes, videos, etiquetas y HTML de cualquier página web.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
