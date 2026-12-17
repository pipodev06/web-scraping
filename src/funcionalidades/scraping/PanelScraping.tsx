"use client";

import {
  IconBraces, IconBrandCss3, IconBrandHtml5, IconBrandJavascript, IconFileCode, IconBrowser, IconCode,
  IconCopy, IconDownload, IconFile, IconFileSpreadsheet, IconHistory, IconLayoutList, IconLink,
  IconMenu2, IconMoon, IconPick, IconMusic, IconPhoto, IconSearch, IconSun, IconTags, IconTarget, IconTrash, IconVideo,
  IconX, IconClick, IconSelector,
  type Icon,
} from "@tabler/icons-react";
import { useEffect, useMemo, useState } from "react";
import { aCsv, descargarArchivo, filasDePestana } from "./exportar";
import {
  agregarAlHistorial, leerHistorial, quitarDelHistorial, vaciarHistorial,
  MAXIMO_HISTORIAL, type EntradaHistorial,
} from "./historial";
import type { RecursoHallado, ResultadoScraping } from "./tipos";

type Pestana =
  | "resumen" | "descargas" | "enlaces" | "imagenes" | "videos" | "audios" | "documentos"
  | "scripts" | "estilos" | "iframes" | "selector" | "meta" | "etiquetas" | "html";

const NOMBRES: Record<Pestana, string> = {
  resumen: "Resumen", descargas: "Descargas", enlaces: "Enlaces", imagenes: "Imágenes", videos: "Videos",
  audios: "Audios", documentos: "Archivos", scripts: "Scripts", estilos: "CSS", iframes: "Iframes",
  selector: "Selector", meta: "Meta", etiquetas: "Etiquetas", html: "HTML",
};

const ICONOS: Record<Pestana, Icon> = {
  resumen: IconLayoutList, descargas: IconDownload, enlaces: IconLink, imagenes: IconPhoto, videos: IconVideo,
  audios: IconMusic, documentos: IconFile, scripts: IconFileCode, estilos: IconBrandCss3, iframes: IconBrowser,
  selector: IconTarget, meta: IconTags, etiquetas: IconCode, html: IconBrandHtml5,
};

function copiar(texto: string) {
  void navigator.clipboard.writeText(texto);
}

function nombreBase(datos: ResultadoScraping): string {
  try {
    return new URL(datos.urlFinal).hostname.replace(/[^a-z0-9.-]/gi, "_");
  } catch {
    return "scraping";
  }
}

export function PanelScraping() {
  const [url, setUrl] = useState("");
  const [selector, setSelector] = useState("");
  const [renderizar, setRenderizar] = useState(true);
  const [pulsarBotones, setPulsarBotones] = useState(false);
  const [usarSelector, setUsarSelector] = useState(false);
  const [menu, setMenu] = useState<"opciones" | "historial" | null>(null);
  const [tema, setTema] = useState<"oscuro" | "claro">("oscuro");
  
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState<ResultadoScraping | null>(null);
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const [filtro, setFiltro] = useState("");
  const [historial, setHistorial] = useState<EntradaHistorial[]>([]);

  useEffect(() => {
    setHistorial(leerHistorial());
    setTema(document.documentElement.dataset.tema === "claro" ? "claro" : "oscuro");
  }, []);

  // Cierra los menús al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!menu) return;
    const fuera = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-menu]")) setMenu(null);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);

  function alternarTema() {
    const nuevo = tema === "oscuro" ? "claro" : "oscuro";
    setTema(nuevo);
    document.documentElement.dataset.tema = nuevo;
    try {
      localStorage.setItem("panel-scraping:tema", nuevo);
    } catch {
      /* sin almacenamiento disponible: el tema solo dura la sesión */
    }
  }

  const selectorActivo = usarSelector ? selector.trim() : "";

  async function extraer(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError("");
    try {
      const r = await fetch("/api/extraer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, renderizar, pulsarBotones, selector: selectorActivo || undefined }),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error ?? "No se pudo extraer la página.");
      setDatos(json);
      setPestana(selectorActivo ? "selector" : "resumen");
      setFiltro("");
      setHistorial(agregarAlHistorial({ url, renderizar, selector: selectorActivo, datos: json }));
    } catch (err) {
      setDatos(null);
      setError(err instanceof Error ? err.message : "Error de red.");
    } finally {
      setCargando(false);
    }
  }

  function abrirDelHistorial(h: EntradaHistorial) {
    setDatos({ ...h.datos, html: "" });
    setUrl(h.url);
    setRenderizar(h.renderizar);
    setSelector(h.selector);
    setUsarSelector(Boolean(h.selector));
    setPestana(h.selector ? "selector" : "resumen");
    setFiltro("");
    setError("");
    setMenu(null);
  }

  const conteos = useMemo<Record<Pestana, number>>(
    () => ({
      resumen: 0, html: 0,
      descargas: datos?.descargas.length ?? 0,
      enlaces: datos?.enlaces.length ?? 0,
      imagenes: datos?.imagenes.length ?? 0,
      videos: datos?.videos.length ?? 0,
      audios: datos?.audios.length ?? 0,
      documentos: datos?.documentos.length ?? 0,
      scripts: datos?.scripts.length ?? 0,
      estilos: datos?.estilos.length ?? 0,
      iframes: datos?.iframes.length ?? 0,
      selector: datos?.coincidencias.length ?? 0,
      meta: datos?.meta.length ?? 0,
      etiquetas: datos?.etiquetas.length ?? 0,
    }),
    [datos],
  );

  const f = filtro.toLowerCase();
  const coincide = (...t: string[]) => !f || t.some((x) => x.toLowerCase().includes(f));
  const hayFiltro = !["resumen", "html"].includes(pestana);
  const filasCsv = datos ? filasDePestana(datos, pestana) : null;

  function listaRecursos(items: RecursoHallado[], vista?: "imagen") {
    const visibles = items.filter((i) => coincide(i.url, i.extension));
    return (
      <>
        <Barra
          total={visibles.length}
          onCopiar={() => copiar(visibles.map((v) => v.url).join("\n"))}
          onDescargar={() => descargarArchivo(`${pestana}.txt`, visibles.map((v) => v.url).join("\n"))}
        />
        <ul className="lista">
          {visibles.map((i) => (
            <li key={i.url}>
              {vista === "imagen" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.url} alt="" loading="lazy" className="miniatura" referrerPolicy="no-referrer" />
              )}
              <a href={i.url} target="_blank" rel="noreferrer noopener">{i.url}</a>
              <span className="chip">{i.extension || "—"}</span>
              <span className="chip tenue">{i.origen}</span>
            </li>
          ))}
          {visibles.length === 0 && <li className="vacio">Sin resultados.</li>}
        </ul>
      </>
    );
  }

  function contenido() {
    if (!datos) return null;
    switch (pestana) {
      case "resumen":
        return (
          <div className="resumen">
            <dl>
              <dt>Título</dt><dd>{datos.titulo || "(sin título)"}</dd>
              <dt>URL final</dt><dd>{datos.urlFinal}</dd>
              <dt>Estado HTTP</dt><dd>{datos.estado}</dd>
              <dt>Tipo</dt><dd>{datos.tipoContenido}</dd>
              <dt>Tamaño</dt><dd>{(datos.bytes / 1024).toFixed(1)} KB</dd>
            </dl>
            <h3>Encabezados</h3>
            <ul className="encabezados">
              {datos.encabezados.map((h, i) => (
                <li key={i} style={{ paddingLeft: (h.nivel - 1) * 16 }}><b>h{h.nivel}</b> {h.texto}</li>
              ))}
              {datos.encabezados.length === 0 && <li className="vacio">Sin encabezados.</li>}
            </ul>
          </div>
        );
      case "enlaces": {
        const v = datos.enlaces.filter((l) => coincide(l.url, l.texto));
        return (
          <>
            <Barra total={v.length} onCopiar={() => copiar(v.map((l) => l.url).join("\n"))}
              onDescargar={() => descargarArchivo("enlaces.txt", v.map((l) => l.url).join("\n"))} />
            <ul className="lista">
              {v.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noreferrer noopener">{l.url}</a>
                  <span className={l.externo ? "chip" : "chip tenue"}>{l.externo ? "externo" : "interno"}</span>
                  {l.texto && <span className="texto">{l.texto}</span>}
                </li>
              ))}
              {v.length === 0 && <li className="vacio">Sin resultados.</li>}
            </ul>
          </>
        );
      }
      case "imagenes": return listaRecursos(datos.imagenes, "imagen");
      case "descargas": return listaRecursos(datos.descargas);
      case "videos": return listaRecursos(datos.videos);
      case "audios": return listaRecursos(datos.audios);
      case "documentos": return listaRecursos(datos.documentos);
      case "scripts": return listaRecursos(datos.scripts);
      case "estilos": return listaRecursos(datos.estilos);
      case "iframes": return listaRecursos(datos.iframes);
      case "selector": {
        const v = datos.coincidencias.filter((c) => coincide(c.texto, c.html));
        if (datos.coincidencias.length === 0) {
          return <p className="vacio">Escribe un selector CSS en el campo superior (por ejemplo <code>.precio</code> o <code>a[href$=".mp4"]</code>) y pulsa Extraer.</p>;
        }
        return (
          <table className="tabla"><thead><tr><th>Etiqueta</th><th>Texto</th><th>HTML</th></tr></thead>
            <tbody>{v.map((c, i) => <tr key={i}><td>{c.etiqueta}</td><td>{c.texto}</td><td><code>{c.html}</code></td></tr>)}</tbody></table>
        );
      }
      case "meta": {
        const v = datos.meta.filter((m) => coincide(m.nombre, m.contenido));
        return (
          <table className="tabla"><thead><tr><th>Nombre</th><th>Contenido</th></tr></thead>
            <tbody>{v.map((m, i) => <tr key={i}><td>{m.nombre}</td><td>{m.contenido}</td></tr>)}</tbody></table>
        );
      }
      case "etiquetas": {
        const v = datos.etiquetas.filter((t) => coincide(t.etiqueta));
        return (
          <table className="tabla"><thead><tr><th>Etiqueta</th><th>Cantidad</th></tr></thead>
            <tbody>{v.map((t) => <tr key={t.etiqueta}><td>&lt;{t.etiqueta}&gt;</td><td>{t.cantidad}</td></tr>)}</tbody></table>
        );
      }
      case "html":
        if (!datos.html) {
          return <p className="vacio">El HTML no se guarda en el historial. Vuelve a pulsar Extraer para verlo.</p>;
        }
        return (
          <>
            {datos.htmlTruncado && <p className="aviso">HTML recortado a 3 MB por el límite de respuesta del servidor.</p>}
            <Barra total={datos.html.length} etiqueta="caracteres" onCopiar={() => copiar(datos.html)}
              onDescargar={() => descargarArchivo("pagina.html", datos.html, "text/html")} />
            <pre className="codigo">{datos.html}</pre>
          </>
        );
    }
  }

  return (
    <main className="panel">
      <header className="cabecera">
        <h1><IconPick size={20} stroke={2} />Panel de scraping</h1>
        <form onSubmit={extraer} className="formulario">
          <input
            type="text" value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder="https://ejemplo.com" aria-label="URL a analizar" required autoFocus
          />
          {usarSelector && (
            <input
              type="text" className="selector" value={selector} onChange={(e) => setSelector(e.target.value)}
              placeholder="Selector CSS, p. ej. .precio" aria-label="Selector CSS" maxLength={200} autoFocus
            />
          )}
          <button disabled={cargando} className="principal">
            <IconSearch size={16} stroke={2} />{cargando ? "Analizando…" : "Extraer"}
          </button>
          <div className="contenedor-menu" data-menu>
            <button type="button" className="secundario icono" aria-label="Opciones de extracción"
              aria-expanded={menu === "opciones"} onClick={() => setMenu(menu === "opciones" ? null : "opciones")}>
              <IconMenu2 size={18} />
            </button>
            {menu === "opciones" && (
              <div className="menu menu-opciones" role="menu">
                <label className="opcion-menu">
                  <IconBrandJavascript size={16} />
                  <span>Ejecutar JavaScript<small>Detecta contenido dinámico y medios cargados por red</small></span>
                  <input type="checkbox" checked={renderizar} onChange={(e) => setRenderizar(e.target.checked)} />
                </label>
                <label className={renderizar ? "opcion-menu" : "opcion-menu desactivada"}>
                  <IconClick size={16} />
                  <span>Pulsar descargas<small>Pulsa los botones «Descargar» y captura sus enlaces</small></span>
                  <input type="checkbox" checked={pulsarBotones && renderizar} disabled={!renderizar}
                    onChange={(e) => setPulsarBotones(e.target.checked)} />
                </label>
                <label className="opcion-menu">
                  <IconSelector size={16} />
                  <span>Selector CSS<small>Extrae solo los elementos que coincidan</small></span>
                  <input type="checkbox" checked={usarSelector} onChange={(e) => setUsarSelector(e.target.checked)} />
                </label>
              </div>
            )}
          </div>
        </form>
        <div className="contenedor-menu" data-menu>
          <button type="button" className="secundario" onClick={() => setMenu(menu === "historial" ? null : "historial")}
            aria-expanded={menu === "historial"}>
            <IconHistory size={16} />Historial{historial.length > 0 && <span className="contador">{historial.length}</span>}
          </button>
          {menu === "historial" && (
            <div className="menu" role="dialog" aria-label="Historial local">
              <div className="barra">
                <span>Solo en este navegador · máx. {MAXIMO_HISTORIAL}</span>
                {historial.length > 0 && (
                  <button type="button" onClick={() => setHistorial(vaciarHistorial())}>
                    <IconTrash size={14} />Borrar todo
                  </button>
                )}
              </div>
              <ul className="lista">
                {historial.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="enlace" onClick={() => abrirDelHistorial(h)} title={h.url}>
                      <b>{h.datos.titulo || h.url}</b>
                      <small>{h.url} · {new Date(h.fecha).toLocaleString("es-PE")}</small>
                    </button>
                    <button type="button" className="quitar" aria-label="Quitar del historial"
                      onClick={() => setHistorial(quitarDelHistorial(h.id))}><IconX size={14} /></button>
                  </li>
                ))}
                {historial.length === 0 && <li className="vacio">Aún no hay análisis guardados.</li>}
              </ul>
            </div>
          )}
        </div>
        <button type="button" className="secundario icono" onClick={alternarTema}
          aria-label={tema === "oscuro" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          title={tema === "oscuro" ? "Modo claro" : "Modo oscuro"}>
          {tema === "oscuro" ? <IconSun size={18} /> : <IconMoon size={18} />}
        </button>
      </header>

      {error && <p role="alert" className="error">{error}</p>}
      {datos?.aviso && <p className="aviso">{datos.aviso}</p>}

      {datos ? (
        <section className="resultados">
          <div className="barra-superior">
            <nav className="pestanas" role="tablist">
              {(Object.keys(NOMBRES) as Pestana[]).map((p) => (
                <button key={p} role="tab" aria-selected={pestana === p}
                  className={pestana === p ? "activa" : ""} onClick={() => setPestana(p)}>
                  {(() => { const I = ICONOS[p]; return <I size={15} />; })()}{NOMBRES[p]}{conteos[p] > 0 && <span className="contador">{conteos[p]}</span>}
                </button>
              ))}
            </nav>
            <div className="exportar">
              <button type="button" className="secundario"
                onClick={() => {
                  const { html, ...sinHtml } = datos;
                  descargarArchivo(`${nombreBase(datos)}.json`, JSON.stringify(html ? datos : sinHtml, null, 2), "application/json");
                }}><IconBraces size={15} />JSON</button>
              <button type="button" className="secundario" disabled={!filasCsv}
                title="Exporta la pestaña actual"
                onClick={() => filasCsv && descargarArchivo(`${nombreBase(datos)}-${pestana}.csv`, aCsv(filasCsv), "text/csv")}>
                <IconFileSpreadsheet size={15} />CSV
              </button>
            </div>
          </div>
          {hayFiltro && (
            <input className="filtro" value={filtro} onChange={(e) => setFiltro(e.target.value)}
              placeholder="Filtrar (por ejemplo: .mp4, cdn, logo)…" aria-label="Filtrar resultados" />
          )}
          <div className="cuerpo">{contenido()}</div>
        </section>
      ) : (
        !error && <p className="vacio inicial">Ingresa una URL para ver sus enlaces, imágenes, videos, descargas, etiquetas y HTML.</p>
      )}
    </main>
  );
}

function Barra({ total, etiqueta = "resultados", onCopiar, onDescargar }: {
  total: number; etiqueta?: string; onCopiar: () => void; onDescargar: () => void;
}) {
  return (
    <div className="barra">
      <span>{total.toLocaleString("es-PE")} {etiqueta}</span>
      <span>
        <button onClick={onCopiar}><IconCopy size={14} />Copiar</button>
        <button onClick={onDescargar}><IconDownload size={14} />Descargar</button>
      </span>
    </div>
  );
}
