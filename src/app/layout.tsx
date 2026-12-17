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
    <html lang="es" className={inter.className} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('panel-scraping:tema')||(matchMedia('(prefers-color-scheme: light)').matches?'claro':'oscuro');document.documentElement.dataset.tema=t}catch(e){}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
