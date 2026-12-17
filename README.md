# Panel de scraping

Panel web para analizar una página: pegas una URL y obtienes sus enlaces, imágenes, videos, audios, archivos y
enlaces de descarga, etiquetas `meta`, encabezados, conteo de etiquetas y el HTML completo.

## Características

- **Extracción completa:** enlaces (internos y externos), imágenes (incluye `srcset` y `og:image`), videos
  (`.mp4`, `.webm`, `.m3u8`…), audios, archivos (`pdf`, `zip`, `csv`…), scripts, CSS e iframes.
- **Descargas:** detecta `<a download>`, enlaces a archivos y enlaces con «descargar» / «download».
- **Ejecutar JavaScript:** renderiza la página con Chromium (Playwright) para ver contenido dinámico y los medios que
  la página carga por red.
- **Pulsar descargas:** pulsa los botones «Descargar» y registra a dónde llevan (descargas directas, ventanas nuevas,
  redirecciones, enlaces en modales). No se guarda ningún archivo.
- **Selector CSS:** extrae solo los elementos que coinciden.
- **Exportar:** JSON completo o CSV de la pestaña actual (compatible con Excel).
- **Historial local:** en el navegador de cada persona (máx. 50 entradas), sin base de datos.
- **Modo claro y oscuro**, interfaz compacta con scroll solo dentro de los contenedores.

## Requisitos

- Node.js 22 o superior
- [pnpm](https://pnpm.io)

## Instalación y uso local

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

### Scripts

| Comando | Qué hace |
| --- | --- |
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | Compila para producción |
| `pnpm start` | Sirve la compilación |
| `pnpm typecheck` | Verifica los tipos de TypeScript |

## Opciones del panel

El botón de tres líneas, junto a **Extraer**, abre las opciones:

| Opción | Para qué sirve |
| --- | --- |
| Ejecutar JavaScript | Detecta contenido dinámico y medios cargados por red. |
| Pulsar descargas | Pulsa los botones «Descargar». Apagado por defecto: alarga la sesión del navegador. |
| Selector CSS | Muestra un campo para extraer solo los elementos que coinciden. |

## Variables de entorno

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

> Si defines `NAVEGADOR_REMOTO_WS` en tu `.env` local, el servidor local también usará el navegador remoto y gastará
> su cupo. Para uso local déjala vacía y ponla solo en el hosting.

## Despliegue (Vercel)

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

## Seguridad

- **Protección SSRF:** solo `http` y `https`; se bloquean `localhost`, redes privadas y direcciones de metadatos
  (`10.x`, `192.168.x`, `169.254.x`…), tanto en la URL inicial como en cada redirección y en las peticiones del navegador.
- **Límites:** 5 MB por página, 15 s de espera, respuesta recortada a 3 MB, límite de peticiones por IP y tope diario.
- **Entrada validada** en el servidor con zod; cabeceras `nosniff`, `X-Frame-Options` y `Referrer-Policy`.
- Haz scraping solo de sitios propios o que lo permitan, y respeta sus términos de uso.

## Limitaciones

- No captura descargas generadas en el navegador (URL `blob:`) ni formularios `POST`.
- Sin navegador remoto en Vercel no se ve el contenido que la página arma con JavaScript.
- El historial no guarda el HTML completo para no llenar el almacenamiento del navegador.

## Estructura

```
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

Next.js (App Router) · React · TypeScript estricto · Playwright · Cheerio · Zod · Tabler Icons.

## Licencia

[MIT](LICENSE)
