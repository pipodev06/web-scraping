import * as cheerio from "cheerio";
import { configuracion } from "./configuracion";
import { consumirCupoDiario, tomarNavegador } from "./limitador";
import { validarUrlPublica } from "./seguridad";
import type { RecursoHallado, ResultadoScraping } from "./tipos";

const LIMITE_BYTES = 5 * 1024 * 1024;
const TIEMPO_MAXIMO_MS = 15_000;
const MAX_REDIRECCIONES = 5;

const EXTENSIONES: Record<string, string[]> = {
  imagenes: ["jpg", "jpeg", "png", "gif", "webp", "svg", "avif", "bmp", "ico", "tiff"],
  videos: ["mp4", "webm", "mov", "avi", "mkv", "m3u8", "flv", "wmv", "m4v", "ogv"],
  audios: ["mp3", "wav", "ogg", "m4a", "aac", "flac", "opus"],
  documentos: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "txt", "zip", "rar", "7z", "json", "xml"],
  scripts: ["js", "mjs"],
  estilos: ["css"],
};

function extensionDe(url: string): string {
  try {
    const ruta = new URL(url).pathname;
    const m = ruta.match(/\.([a-z0-9]{2,5})$/i);
    return m ? m[1].toLowerCase() : "";
  } catch {
    return "";
  }
}

function categoriaPorExtension(ext: string): string | null {
  for (const [cat, lista] of Object.entries(EXTENSIONES)) if (lista.includes(ext)) return cat;
  return null;
}

async function descargar(inicial: URL) {
  let actual = inicial;
  for (let i = 0; i <= MAX_REDIRECCIONES; i++) {
    const respuesta = await fetch(actual, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; PanelScraping/0.1)",
        accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
    });
    if (respuesta.status >= 300 && respuesta.status < 400 && respuesta.headers.get("location")) {
      actual = await validarUrlPublica(new URL(respuesta.headers.get("location")!, actual).toString());
      continue;
    }
    return { respuesta, urlFinal: actual };
  }
  throw new Error("Demasiadas redirecciones.");
}

async function leerLimitado(respuesta: Response): Promise<string> {
  const lector = respuesta.body?.getReader();
  if (!lector) return "";
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITE_BYTES) {
      await lector.cancel();
      throw new Error("La página supera el límite de 5 MB.");
    }
    trozos.push(value);
  }
  return Buffer.concat(trozos).toString("utf-8");
}

class ErrorNavegadorRemoto extends Error {}

type EnlaceBoton = { url: string; origen: string };
type Pagina = {
  html: string; estado: number; tipoContenido: string; urlFinal: URL; mediaRed: string[]; botones: EnlaceBoton[];
};

export type OpcionesExtraccion = { renderizar?: boolean; selector?: string; pulsarBotones?: boolean };

async function obtenerEstatica(url: URL): Promise<Pagina> {
  const { respuesta, urlFinal } = await descargar(url);
  const tipoContenido = respuesta.headers.get("content-type") ?? "";
  if (!/html|xml/i.test(tipoContenido)) {
    throw new Error(`El recurso no es una página HTML (${tipoContenido || "tipo desconocido"}).`);
  }
  return { html: await leerLimitado(respuesta), estado: respuesta.status, tipoContenido, urlFinal, mediaRed: [], botones: [] };
}

const TEXTO_DESCARGA = /descarg|download/i;

/**
 * Pulsa los botones "Descargar" de la página y registra a dónde llevan: descargas directas,
 * ventanas nuevas, navegaciones y enlaces que aparecen en modales o menús.
 */
async function pulsarBotonesDeDescarga(
  pagina: import("playwright").Page,
  contexto: import("playwright").BrowserContext,
  urlInicial: URL,
  botones: Map<string, EnlaceBoton>,
  presupuestoMs: number,
) {
  const limite = Date.now() + presupuestoMs;
  let etiqueta = "";
  const registrar = (u: string) => {
    if (/^https?:/i.test(u) && !botones.has(u)) botones.set(u, { url: u, origen: `botón "${etiqueta}"` });
  };

  pagina.on("download", (d) => {
    registrar(d.url());
    void d.cancel().catch(() => undefined); // solo interesa el enlace; no se guarda ningún archivo
  });
  // A nivel de contexto: también captura las ventanas nuevas desde su primera petición.
  contexto.on("request", (r) => {
    if (r.isNavigationRequest() && r.url() !== urlInicial.toString()) registrar(r.url());
  });

  const candidatos = pagina
    .locator('button, a, [role="button"]')
    .filter({ hasText: TEXTO_DESCARGA })
    .and(pagina.locator(':not([type="submit"])'));
  const total = Math.min(await candidatos.count(), 10);

  const hrefsActuales = () =>
    pagina.$$eval("a[href]", (as) => as.map((a) => (a as HTMLAnchorElement).href));

  for (let i = 0; i < total && Date.now() < limite; i++) {
    const boton = candidatos.nth(i);
    etiqueta = ((await boton.innerText({ timeout: 1000 }).catch(() => "")) || "descargar").replace(/\s+/g, " ").trim().slice(0, 40);
    const antes = new Set(await hrefsActuales().catch(() => [] as string[]));
    const urlAntes = pagina.url();
    const clic = await boton.click({ timeout: 3000, noWaitAfter: true }).then(() => true, () => false);
    if (!clic) continue;
    await pagina.waitForTimeout(900);
    (await hrefsActuales().catch(() => [] as string[])).filter((h) => !antes.has(h)).forEach(registrar);
    if (pagina.url() !== urlAntes) {
      registrar(pagina.url());
      await pagina.goto(urlInicial.toString(), { waitUntil: "domcontentloaded", timeout: 10_000 }).catch(() => undefined);
    }
    for (const otra of contexto.pages()) if (otra !== pagina) await otra.close().catch(() => undefined);
  }
}

/** Renderiza con Chromium (ejecuta JavaScript) y captura los medios que la página pide por red. */
async function obtenerRenderizada(url: URL, pulsarBotones: boolean): Promise<Pagina> {
  const liberar = tomarNavegador(configuracion.navegadoresSimultaneos());
  if (!liberar) throw new Error("Hay demasiados análisis con JavaScript en curso. Intenta de nuevo en unos segundos.");
  let navegador: import("playwright").Browser | undefined;
  try {
    const { chromium } = await import("playwright");
    // Con NAVEGADOR_REMOTO_WS (solo servidor) se usa un navegador remoto, p. ej. Browserless.
    const remoto = process.env.NAVEGADOR_REMOTO_WS;
    const tiempos = remoto ? { carga: 12_000, red: 3_000, botones: 12_000 } : { carga: 20_000, red: 8_000, botones: 25_000 };
    navegador = remoto
      ? await chromium.connectOverCDP(remoto, { timeout: 10_000 }).catch(() => {
          throw new ErrorNavegadorRemoto("No se pudo conectar con el navegador remoto.");
        })
      : await chromium.launch({ headless: true });
    const contexto = await navegador.newContext({ userAgent: "Mozilla/5.0 (compatible; PanelScraping/0.1)" });
    const pagina = await contexto.newPage();
    const botones = new Map<string, EnlaceBoton>();
    const hostsPermitidos = new Map<string, boolean>();
    await contexto.route("**/*", async (ruta) => {
      const destino = ruta.request().url();
      if (!/^https?:/i.test(destino)) return ruta.continue();
      const host = new URL(destino).hostname;
      if (!hostsPermitidos.has(host)) {
        hostsPermitidos.set(host, await validarUrlPublica(destino).then(() => true, () => false));
      }
      return hostsPermitidos.get(host) ? ruta.continue() : ruta.abort("blockedbyclient");
    });
    const mediaRed = new Set<string>();
    pagina.on("response", (r) => {
      const tipo = r.headers()["content-type"] ?? "";
      const ext = extensionDe(r.url());
      if (/^(video|audio)\//i.test(tipo) || ["m3u8", "mpd", "mp4", "mp3", "webm"].includes(ext)) mediaRed.add(r.url());
    });
    const respuesta = await pagina.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: tiempos.carga });
    await pagina.waitForLoadState("networkidle", { timeout: tiempos.red }).catch(() => undefined);
    if (pulsarBotones) await pulsarBotonesDeDescarga(pagina, contexto, url, botones, tiempos.botones);
    const html = await pagina.content();
    if (Buffer.byteLength(html) > LIMITE_BYTES) throw new Error("La página supera el límite de 5 MB.");
    return {
      html,
      estado: respuesta?.status() ?? 200,
      tipoContenido: respuesta?.headers()["content-type"] ?? "text/html",
      urlFinal: new URL(pagina.url()),
      mediaRed: [...mediaRed],
      botones: [...botones.values()],
    };
  } finally {
    await navegador?.close();
    liberar();
  }
}

export function renderizadoDisponible(): boolean {
  if (process.env.RENDERIZADO_HABILITADO) return process.env.RENDERIZADO_HABILITADO === "true";
  if (process.env.NAVEGADOR_REMOTO_WS) return true;
  return !process.env.VERCEL; // Chromium local no corre en las funciones de Vercel: allí hace falta un navegador remoto
}

const LIMITE_HTML_RESPUESTA = 3_000_000; // Vercel limita la respuesta de una función a 4,5 MB

export async function extraerPagina(urlTexto: string, opciones: OpcionesExtraccion = {}): Promise<ResultadoScraping> {
  let renderizar = opciones.renderizar ?? false;
  const selector = opciones.selector ?? "";
  const url = await validarUrlPublica(urlTexto);
  let aviso = "";
  if (renderizar && !renderizadoDisponible()) {
    renderizar = false;
    aviso = "El renderizado con JavaScript no está disponible en este servidor; se analizó el HTML sin ejecutar JavaScript.";
  } else if (renderizar && !consumirCupoDiario(configuracion.jsPorDia())) {
    renderizar = false;
    aviso = `Se alcanzó el límite diario de análisis con JavaScript (${configuracion.jsPorDia()}); se analizó el HTML sin ejecutar JavaScript.`;
  }
  let pagina: Pagina;
  if (renderizar) {
    try {
      pagina = await obtenerRenderizada(url, opciones.pulsarBotones ?? false);
    } catch (e) {
      if (!(e instanceof ErrorNavegadorRemoto)) throw e;
      // Cupo agotado, token inválido o servicio caído: se degrada a análisis sin JavaScript.
      aviso = "No se pudo usar el navegador remoto (¿cupo agotado o token inválido?); se analizó el HTML sin ejecutar JavaScript.";
      pagina = await obtenerEstatica(url);
    }
  } else {
    pagina = await obtenerEstatica(url);
  }
  const { html, estado, tipoContenido, urlFinal, mediaRed, botones } = pagina;
  const $ = cheerio.load(html);
  const base = urlFinal.toString();

  const absoluta = (valor: string | undefined): string | null => {
    if (!valor) return null;
    const v = valor.trim();
    if (!v || v.startsWith("data:") || v.startsWith("javascript:") || v.startsWith("#")) return null;
    try {
      return new URL(v, base).toString();
    } catch {
      return null;
    }
  };

  const grupos: Record<string, Map<string, RecursoHallado>> = {
    imagenes: new Map(), videos: new Map(), audios: new Map(), documentos: new Map(),
    scripts: new Map(), estilos: new Map(), iframes: new Map(), otros: new Map(), descargas: new Map(),
  };
  const agregar = (grupo: string, valor: string | undefined, origen: string, sobrescribir = false) => {
    const u = absoluta(valor);
    if (!u) return;
    const ext = extensionDe(u);
    if (sobrescribir || !grupos[grupo].has(u)) grupos[grupo].set(u, { url: u, tipo: grupo, extension: ext, origen });
  };

  $("img").each((_, el) => {
    agregar("imagenes", $(el).attr("src") ?? $(el).attr("data-src"), "img");
    ($(el).attr("srcset") ?? "").split(",").forEach((p) => agregar("imagenes", p.trim().split(/\s+/)[0], "img[srcset]"));
  });
  $("picture source").each((_, el) => {
    ($(el).attr("srcset") ?? "").split(",").forEach((p) => agregar("imagenes", p.trim().split(/\s+/)[0], "picture"));
  });
  $('meta[property="og:image"], meta[name="twitter:image"], link[rel~="icon"]').each((_, el) =>
    agregar("imagenes", $(el).attr("content") ?? $(el).attr("href"), el.tagName === "link" ? "icono" : "meta"),
  );
  $("video").each((_, el) => {
    agregar("videos", $(el).attr("src"), "video");
    agregar("imagenes", $(el).attr("poster"), "video[poster]");
  });
  $("video source").each((_, el) => agregar("videos", $(el).attr("src"), "video>source"));
  $("audio, audio source").each((_, el) => agregar("audios", $(el).attr("src"), "audio"));
  $("script[src]").each((_, el) => agregar("scripts", $(el).attr("src"), "script"));
  $('link[rel="stylesheet"]').each((_, el) => agregar("estilos", $(el).attr("href"), "link"));
  $("iframe[src], embed[src]").each((_, el) => agregar("iframes", $(el).attr("src"), el.tagName));
  $('meta[property="og:video"], meta[property="og:video:url"]').each((_, el) =>
    agregar("videos", $(el).attr("content"), "meta"),
  );

  // Enlaces y recursos por extensión en cualquier href/src (p. ej. un <a href="video.mp4">)
  const origenHost = new URL(base).host;
  const enlaces = new Map<string, { url: string; texto: string; externo: boolean }>();
  $("a[href]").each((_, el) => {
    const u = absoluta($(el).attr("href"));
    if (!u || !/^https?:/i.test(u)) return;
    const texto = $(el).text().replace(/\s+/g, " ").trim().slice(0, 120);
    if (!enlaces.has(u)) enlaces.set(u, { url: u, texto, externo: new URL(u).host !== origenHost });
    const ext = extensionDe(u);
    const esArchivo = ["videos", "audios", "documentos"].includes(categoriaPorExtension(ext) ?? "");
    if ($(el).is("[download]")) agregar("descargas", u, "a[download]");
    else if (esArchivo) agregar("descargas", u, `archivo .${ext}`);
    else if (/descarg|download/i.test(`${texto} ${u}`) && !/^(\/|#)?$/.test(new URL(u).pathname)) agregar("descargas", u, "texto/URL de descarga");
    const cat = categoriaPorExtension(extensionDe(u));
    if (cat && cat !== "scripts" && cat !== "estilos") agregar(cat, u, "a[href]");
  });

  botones.forEach(({ url: u, origen }) => {
    agregar("descargas", u, origen, true);
    const cat = categoriaPorExtension(extensionDe(u));
    if (cat && cat !== "scripts" && cat !== "estilos") agregar(cat, u, origen);
  });

  mediaRed.forEach((u) => {
    const ext = extensionDe(u);
    const g = ["mp3", "wav", "ogg", "m4a", "aac"].includes(ext) ? "audios" : "videos";
    agregar(g, u, "red");
    if (ext === "mp4" || ext === "mp3") agregar("descargas", u, `red .${ext}`);
  });

  const meta = $("meta")
    .map((_, el) => {
      const nombre = $(el).attr("name") ?? $(el).attr("property") ?? $(el).attr("http-equiv") ?? (el.attribs.charset !== undefined ? "charset" : "");
      return { nombre, contenido: $(el).attr("content") ?? $(el).attr("charset") ?? "" };
    })
    .get()
    .filter((m) => m.nombre || m.contenido);

  const encabezados = $("h1,h2,h3,h4,h5,h6")
    .map((_, el) => ({ nivel: Number(el.tagName[1]), texto: $(el).text().replace(/\s+/g, " ").trim().slice(0, 150) }))
    .get();

  const conteo = new Map<string, number>();
  $("*").each((_, el) => {
    if (el.type === "tag") conteo.set(el.tagName, (conteo.get(el.tagName) ?? 0) + 1);
  });
  const etiquetas = [...conteo].map(([etiqueta, cantidad]) => ({ etiqueta, cantidad })).sort((a, b) => b.cantidad - a.cantidad);

  let coincidencias: { etiqueta: string; texto: string; html: string }[] = [];
  if (selector) {
    try {
      coincidencias = $(selector)
        .slice(0, 500)
        .map((_, el) => ({
          etiqueta: el.type === "tag" ? el.tagName : "",
          texto: $(el).text().replace(/\s+/g, " ").trim().slice(0, 300),
          html: $.html(el).slice(0, 1000),
        }))
        .get();
    } catch {
      throw new Error("El selector CSS no es válido.");
    }
  }

  const lista = (g: string) => [...grupos[g].values()];
  return {
    urlFinal: urlFinal.toString(),
    estado,
    tipoContenido,
    bytes: Buffer.byteLength(html),
    titulo: $("title").first().text().trim(),
    enlaces: [...enlaces.values()],
    imagenes: lista("imagenes"),
    videos: lista("videos"),
    audios: lista("audios"),
    documentos: lista("documentos"),
    scripts: lista("scripts"),
    estilos: lista("estilos"),
    iframes: lista("iframes"),
    otros: lista("otros"),
    descargas: lista("descargas"),
    meta,
    encabezados,
    etiquetas,
    coincidencias,
    html: html.slice(0, LIMITE_HTML_RESPUESTA),
    htmlTruncado: html.length > LIMITE_HTML_RESPUESTA,
    aviso,
  };
}
