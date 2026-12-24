<div align="center">

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="imagenes/banner-oscuro.svg">
  <img src="imagenes/banner.svg" alt="Panel de scraping: extrae enlaces, imágenes, videos, archivos y HTML de una página" width="100%">
</picture>
</p>

![Next.js 16](https://img.shields.io/badge/Next.js-16-4F7F78?style=flat-square&labelColor=2D3235)
![Playwright 1.66](https://img.shields.io/badge/Playwright-1.66-4F7F78?style=flat-square&labelColor=2D3235)
![TypeScript](https://img.shields.io/badge/TypeScript-estricto-4F7F78?style=flat-square&labelColor=2D3235)

[Funciones](#funciones) · [Cómo funciona](#cómo-funciona) · [Instalación](#instalación) · [Uso](#uso) · [Configuración](#configuración) · [Seguridad](#seguridad) · [Despliegue](#despliegue)

</div>

![Panel de scraping con los enlaces extraídos de una página y las pestañas de cada tipo de recurso](imagenes/portada.png)

## Funciones

| Extracción | Contenido dinámico |
|---|---|
| **Enlaces** internos y externos · imágenes (incluye `srcset` y `og:image`) · videos (`.mp4`, `.webm`, `.m3u8`…) · audios · archivos (`pdf`, `zip`, `csv`…) · scripts, CSS e iframes · **selector CSS** para extraer solo lo que coincide | **Ejecutar JavaScript** con Chromium (Playwright), que también registra los medios que la página carga por red · **pulsar descargas**: pulsa los botones «Descargar» y registra a dónde llevan, sin guardar ningún archivo |
| **Descargas** | **Resultados** |
| **Detecta** `<a download>`, enlaces a archivos y enlaces con «descargar» o «download» | **Exportar** a JSON completo o CSV de la pestaña actual, compatible con Excel · historial en el navegador (máx. 50 entradas), sin base de datos · modo claro y oscuro |

## Cómo funciona

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="imagenes/flujo-oscuro.svg">
  <img src="imagenes/flujo.svg" alt="El panel pide la extracción a la API, que lee la página con o sin Chromium; Cheerio extrae los datos y el resultado vuelve al panel" width="100%">
</picture>
</p>

| Pieza | Qué hace |
|---|---|
| **Panel** | Envía la URL y las opciones, muestra el resultado por pestañas y guarda el historial en el navegador. |
| **`/api/extraer`** | Valida la URL y aplica los límites por IP y el tope diario. |
| **Extracción** | Descarga el HTML o abre la página con Chromium (Playwright), y Cheerio saca los datos. |

## Requisitos

- Node.js 22 o superior
- [pnpm](https://pnpm.io)

## Instalación

```bash
pnpm install
pnpm exec playwright install chromium   # solo si vas a ejecutar JavaScript en local
pnpm dev
```

Abre <http://localhost:3000>. En local se usa el Chromium instalado: no hace falta ningún servicio externo.

Para analizar una web que corre en tu propia máquina:

```bash
PERMITIR_LOCALHOST=true pnpm dev
```

Solo admite `localhost`, `127.0.0.1` y `::1`, y nunca funciona en producción.

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | Compila para producción |
| `pnpm start` | Sirve la compilación |
| `pnpm typecheck` | Verifica los tipos de TypeScript |

## Uso

El botón de tres líneas, junto a **Extraer**, abre las opciones:

| Opción | Para qué sirve |
| --- | --- |
| Ejecutar JavaScript | Detecta contenido dinámico y medios cargados por red. |
| Pulsar descargas | Pulsa los botones «Descargar». Apagado por defecto: alarga la sesión del navegador. |
| Selector CSS | Muestra un campo para extraer solo los elementos que coinciden. |

## Configuración

Todas son opcionales y solo de servidor (nunca con prefijo `NEXT_PUBLIC_`). Copia `.env.example` a `.env` para usarlas.

| Variable | Para qué sirve | Por defecto |
| --- | --- | --- |
| `NAVEGADOR_REMOTO_WS` | Endpoint WebSocket de un navegador remoto (p. ej. Browserless: `wss://production-sfo.browserless.io?token=TU_TOKEN`). Es un secreto. | vacío |
| `RENDERIZADO_HABILITADO` | `true`/`false` fuerza el renderizado con JavaScript. Vacío = automático (activo en local o con navegador remoto; apagado en Vercel sin él). | vacío |
| `PERMITIR_LOCALHOST` | Solo `pnpm dev`: permite `localhost` y `127.0.0.1`. | vacío (desactivado) |
| `LIMITE_PETICIONES_POR_MINUTO` | Por IP, sin JavaScript. | 20 |
| `LIMITE_JS_POR_MINUTO` | Por IP, con JavaScript. | 6 |
| `LIMITE_JS_DIARIO` | Total diario con JavaScript en todo el servidor. | 100 |
| `NAVEGADORES_SIMULTANEOS` | Navegadores abiertos a la vez. | 2 |

> [!WARNING]
> Si defines `NAVEGADOR_REMOTO_WS` en tu `.env` local, el servidor local también usará el navegador remoto y gastará
> su cupo. Para uso local déjala vacía y ponla solo en el hosting.

## Seguridad

- **Protección SSRF:** solo `http` y `https`; se bloquean `localhost`, redes privadas y direcciones de metadatos
  (`10.x`, `192.168.x`, `169.254.x`…), tanto en la URL inicial como en cada redirección y en las peticiones del navegador.
- **Límites:** 5 MB por página, 15 s de espera, respuesta recortada a 3 MB, límite de peticiones por IP y tope diario.
- **Entrada validada** en el servidor con zod; cabeceras `nosniff`, `X-Frame-Options` y `Referrer-Policy`.
- Haz scraping solo de sitios propios o que lo permitan, y respeta sus términos de uso.

## Despliegue

Importa el repositorio desde el portal de Vercel. Chromium no corre en las funciones de Vercel, así que:

| Situación | Resultado |
| --- | --- |
| Sin `NAVEGADOR_REMOTO_WS` | Analiza el HTML sin ejecutar JavaScript y muestra un aviso. Pulsar descargas no hace nada. |
| Con `NAVEGADOR_REMOTO_WS` válido | Ejecuta JavaScript en el navegador remoto. |
| Valor inválido, token incorrecto o cupo agotado | Analiza sin JavaScript y avisa. No da error. |
| Se alcanza `LIMITE_JS_DIARIO` | Analiza sin JavaScript y avisa; se reinicia al día siguiente (UTC). |

Para cuidar el cupo del navegador remoto: baja `LIMITE_JS_DIARIO`, deja «Pulsar descargas» apagado y, para cortar el
gasto de inmediato, usa `RENDERIZADO_HABILITADO=false`.

Los contadores de límites viven en memoria: en Vercel cada instancia lleva su propia cuenta, así que son
aproximados. Refuerza el límite por IP con una regla de Rate Limiting en el Firewall de Vercel.

## Estructura

```text
src/
├── app/                          # Next.js (App Router): página, layout, estilos y API
│   └── api/extraer/route.ts      # POST /api/extraer
└── funcionalidades/scraping/
    ├── PanelScraping.tsx         # Interfaz del panel
    ├── extraer.ts                # Descarga, renderizado y extracción
    ├── seguridad.ts              # Validación de URLs (SSRF)
    ├── limitador.ts              # Límites de peticiones y tope diario
    ├── configuracion.ts          # Lectura de variables de entorno
    ├── historial.ts              # Historial local
    ├── exportar.ts               # Exportación JSON y CSV
    └── tipos.ts
```

## Tecnologías

| Pieza | Tecnología |
|---|---|
| Interfaz | Next.js 16 (App Router) · React 19 · TypeScript estricto · Tabler Icons |
| Extracción | Cheerio · Playwright (Chromium) |
| Validación | Zod |

## Limitaciones

- No captura descargas generadas en el navegador (URL `blob:`) ni formularios `POST`.
- Sin navegador remoto en Vercel no se ve el contenido que la página arma con JavaScript.
- El historial no guarda el HTML completo para no llenar el almacenamiento del navegador.

## Licencia

[MIT](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="imagenes/pie-oscuro.svg">
  <img src="imagenes/pie.svg" alt="Hecho por pipodev" width="100%">
</picture>
