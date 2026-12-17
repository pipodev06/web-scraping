# Panel de scraping

Extrae enlaces, imágenes, videos, descargas, etiquetas y HTML de una página web.

## Uso local

    pnpm install
    pnpm exec playwright install chromium   # solo para ejecutar JavaScript en local
    pnpm dev

En local se usa el Chromium instalado: no hace falta navegador remoto.
Para analizar una web que corre en tu máquina: `PERMITIR_LOCALHOST=true pnpm dev`
(solo `localhost`, `127.0.0.1` y `::1`; nunca funciona en producción).

## Opciones del panel (menú de tres líneas)

- **Ejecutar JavaScript:** detecta contenido dinámico y medios cargados por red.
- **Pulsar descargas:** pulsa los botones «Descargar» y registra a dónde llevan. Apagado por defecto porque alarga
  la sesión del navegador (y gasta más cupo remoto). Las descargas directas se cancelan: no se guarda ningún archivo.
- **Selector CSS:** extrae solo los elementos que coinciden.

## Despliegue en Vercel

Importa el repo desde el portal de Vercel. Chromium no corre en las funciones de Vercel, así que:

| Situación | Resultado |
| --- | --- |
| Sin `NAVEGADOR_REMOTO_WS` | Analiza el HTML sin ejecutar JavaScript y muestra un aviso amarillo. Pulsar descargas no hace nada. |
| Con `NAVEGADOR_REMOTO_WS` válido | Ejecuta JavaScript en el navegador remoto. |
| Valor inválido, token incorrecto o cupo agotado del servicio | Analiza sin JavaScript y avisa («No se pudo usar el navegador remoto…»). No da error. |
| Se alcanza `LIMITE_JS_DIARIO` | Analiza sin JavaScript y lo avisa; se reinicia al día siguiente (UTC). |

## Variables de entorno (todas opcionales, ver `.env.example`)

| Variable | Para qué sirve | Por defecto |
| --- | --- | --- |
| `NAVEGADOR_REMOTO_WS` | Endpoint de un navegador remoto (p. ej. Browserless). Es un secreto. | vacío |
| `RENDERIZADO_HABILITADO` | `true`/`false` fuerza el renderizado con JavaScript. Vacío = automático (activo en local o con navegador remoto; apagado en Vercel sin él). | vacío |
| `PERMITIR_LOCALHOST` | Solo `pnpm dev`: permite `localhost`/`127.0.0.1`. | vacío (desactivado) |
| `LIMITE_PETICIONES_POR_MINUTO` | Por IP, sin JavaScript. | 20 |
| `LIMITE_JS_POR_MINUTO` | Por IP, con JavaScript. | 6 |
| `LIMITE_JS_DIARIO` | Total diario con JavaScript en todo el servidor. | 100 |
| `NAVEGADORES_SIMULTANEOS` | Navegadores abiertos a la vez. | 2 |

Cuidar el cupo del navegador remoto: baja `LIMITE_JS_DIARIO`, deja «Pulsar descargas» apagado y, si quieres cortar
el gasto de inmediato, pon `RENDERIZADO_HABILITADO=false`.

Los contadores de límites viven en memoria: en Vercel cada instancia lleva su propia cuenta, así que son aproximados.
Refuerza el límite por IP con una regla de Rate Limiting en el Firewall de Vercel. Un tope exacto requeriría un
almacenamiento externo (por ejemplo Redis del Marketplace).

## Notas

- El historial se guarda solo en el navegador de cada persona (máx. 50 entradas).
- No captura descargas generadas en el navegador (URL `blob:`) ni formularios `POST`.
- Se bloquean redes privadas y locales (protección SSRF), límite de 5 MB por página y 15 s de espera.
