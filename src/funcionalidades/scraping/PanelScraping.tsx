"use client";

import { useMemo, useState } from "react";
import type { RecursoHallado, ResultadoScraping } from "./tipos";

type Pestana =
  | "resumen" | "descargas" | "enlaces" | "imagenes" | "videos" | "audios"
  | "documentos" | "scripts" | "estilos" | "iframes" | "meta" | "etiquetas" | "html";

const NOMBRES: Record<Pestana, string> = {
  resumen: "Resumen", descargas: "Descargas", enlaces: "Enlaces", imagenes: "Imágenes", videos: "Videos", audios: "Audios",
  documentos: "Archivos", scripts: "Scripts", estilos: "CSS", iframes: "Iframes",
  meta: "Meta", etiquetas: "Etiquetas", html: "HTML",
};

function copiar(texto: string) {
  void navigator.clipboard.writeText(texto);
}

function descargarTexto(nombre: string, texto: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" }));
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function PanelScraping() {
  const [url, setUrl] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [datos, setDatos] = useState<ResultadoScraping | null>(null);
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const [renderizar, setRenderizar] = useState(true);
  const [filtro, setFiltro] = useState("");

  async function extraer(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true);
    setError("");
    try {
      const r = await fetch("/api/extraer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, renderizar }),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error ?? "No se pudo extraer la página.");
      setDatos(json);
      setPestana("resumen");
      setFiltro("");
    } catch (err) {
      setDatos(null);
      setError(err instanceof Error ? err.message : "Error de red.");
    } finally {
      setCargando(false);
    }
  }

  const conteos = useMemo<Record<Pestana, number>>(
    () => ({
      resumen: 0,
      descargas: datos?.descargas.length ?? 0,
      enlaces: datos?.enlaces.length ?? 0,
      imagenes: datos?.imagenes.length ?? 0,
      videos: datos?.videos.length ?? 0,
      audios: datos?.audios.length ?? 0,
      documentos: datos?.documentos.length ?? 0,
      scripts: datos?.scripts.length ?? 0,
      estilos: datos?.estilos.length ?? 0,
      iframes: datos?.iframes.length ?? 0,
      meta: datos?.meta.length ?? 0,
      etiquetas: datos?.etiquetas.length ?? 0,
      html: 0,
    }),
    [datos],
  );

  const f = filtro.toLowerCase();
  const coincide = (...t: string[]) => !f || t.some((x) => x.toLowerCase().includes(f));

  function listaRecursos(items: RecursoHallado[], vista?: "imagen") {
    const visibles = items.filter((i) => coincide(i.url, i.extension));
    return (
      <>
        <Barra
          total={visibles.length}
          onCopiar={() => copiar(visibles.map((v) => v.url).join("\n"))}
          onDescargar={() => descargarTexto(`${pestana}.txt`, visibles.map((v) => v.url).join("\n"))}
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
        </ul>
        {visibles.length === 0 && <p className="vacio">Sin resultados.</p>}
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
              onDescargar={() => descargarTexto("enlaces.txt", v.map((l) => l.url).join("\n"))} />
            <ul className="lista">
              {v.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noreferrer noopener">{l.url}</a>
                  <span className={l.externo ? "chip" : "chip tenue"}>{l.externo ? "externo" : "interno"}</span>
                  {l.texto && <span className="texto">{l.texto}</span>}
                </li>
              ))}
            </ul>
            {v.length === 0 && <p className="vacio">Sin resultados.</p>}
          </>
        );
      }
      case "descargas": return listaRecursos(datos.descargas);
      case "imagenes": return listaRecursos(datos.imagenes, "imagen");
      case "videos": return listaRecursos(datos.videos);
      case "audios": return listaRecursos(datos.audios);
      case "documentos": return listaRecursos(datos.documentos);
      case "scripts": return listaRecursos(datos.scripts);
      case "estilos": return listaRecursos(datos.estilos);
      case "iframes": return listaRecursos(datos.iframes);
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
        return (
          <>
            <Barra total={datos.html.length} etiqueta="caracteres" onCopiar={() => copiar(datos.html)}
              onDescargar={() => descargarTexto("pagina.html", datos.html)} />
            <pre className="codigo">{datos.html}</pre>
          </>
        );
    }
  }

  return (
    <main className="panel">
      <header className="cabecera">
        <h1>Panel de scraping</h1>
        <form onSubmit={extraer} className="formulario">
          <input
            type="text" value={url} onChange={(e) => setUrl(e.target.value)}
            placeholder="https://ejemplo.com" aria-label="URL a analizar" required autoFocus
          />
          <label className="opcion" title="Más lento: detecta contenido dinámico y medios cargados por red">
            <input type="checkbox" checked={renderizar} onChange={(e) => setRenderizar(e.target.checked)} />
            Ejecutar JavaScript
          </label>
          <button disabled={cargando}>{cargando ? "Analizando…" : "Extraer"}</button>
        </form>
      </header>

      {error && <p role="alert" className="error">{error}</p>}

      {datos ? (
        <section className="resultados">
          <nav className="pestanas" role="tablist">
            {(Object.keys(NOMBRES) as Pestana[]).map((p) => (
              <button key={p} role="tab" aria-selected={pestana === p}
                className={pestana === p ? "activa" : ""} onClick={() => setPestana(p)}>
                {NOMBRES[p]}{conteos[p] > 0 && <span className="contador">{conteos[p]}</span>}
              </button>
            ))}
          </nav>
          {pestana !== "resumen" && pestana !== "html" && (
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
        <button onClick={onCopiar}>Copiar</button>
        <button onClick={onDescargar}>Descargar</button>
      </span>
    </div>
  );
}
