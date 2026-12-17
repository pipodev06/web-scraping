import type { ResultadoScraping } from "./tipos";

export function descargarArchivo(nombre: string, contenido: string, tipo = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: `${tipo};charset=utf-8` }));
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** CSV compatible con Excel (BOM) y protegido contra inyección de fórmulas. */
export function aCsv(filas: (string | number)[][]): string {
  const celda = (v: string | number) => {
    let t = String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + filas.map((f) => f.map(celda).join(",")).join("\r\n");
}

export function filasDePestana(datos: ResultadoScraping, pestana: string): (string | number)[][] | null {
  const recursos = (l: ResultadoScraping["imagenes"]) => [
    ["url", "tipo", "extension", "origen"],
    ...l.map((r) => [r.url, r.tipo, r.extension, r.origen]),
  ];
  switch (pestana) {
    case "enlaces":
      return [["url", "texto", "tipo"], ...datos.enlaces.map((e) => [e.url, e.texto, e.externo ? "externo" : "interno"])];
    case "descargas": case "imagenes": case "videos": case "audios":
    case "documentos": case "scripts": case "estilos": case "iframes":
      return recursos(datos[pestana as "imagenes"]);
    case "meta":
      return [["nombre", "contenido"], ...datos.meta.map((m) => [m.nombre, m.contenido])];
    case "etiquetas":
      return [["etiqueta", "cantidad"], ...datos.etiquetas.map((t) => [t.etiqueta, t.cantidad])];
    case "selector":
      return [["etiqueta", "texto", "html"], ...datos.coincidencias.map((c) => [c.etiqueta, c.texto, c.html])];
    default:
      return null;
  }
}
