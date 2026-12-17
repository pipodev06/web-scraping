# Panel de scraping

Extrae enlaces, imágenes, videos, descargas, etiquetas y HTML de una página web.

## Uso local

    pnpm install
    pnpm exec playwright install chromium   # solo para ejecutar JavaScript en local
    pnpm dev

Para analizar una web en `localhost`: `PERMITIR_LOCALHOST=true pnpm dev` (nunca funciona en producción).

## Despliegue en Vercel

- Importa el repo desde el portal de Vercel.
- Chromium no corre en las funciones de Vercel. Para ejecutar JavaScript, define en el proyecto la variable
  `NAVEGADOR_REMOTO_WS` (endpoint de un navegador remoto, p. ej. Browserless). Es un secreto: solo servidor.
  Sin ella, el panel analiza el HTML sin ejecutar JavaScript y lo avisa.
- Refuerza el límite de peticiones (en memoria, por instancia) con una regla de Rate Limiting en el Firewall de Vercel.
- Variables posibles: ver `.env.example`.

## Notas

- El historial se guarda solo en el navegador de cada persona (máx. 50 entradas).
- Los botones de descarga se pulsan para registrar sus enlaces; no se guarda ningún archivo en el servidor.
- No captura descargas generadas en el navegador (URL `blob:`) ni formularios `POST`.
