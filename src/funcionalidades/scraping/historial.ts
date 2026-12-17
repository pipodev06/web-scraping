import type { ResultadoScraping } from "./tipos";

const CLAVE = "panel-scraping:historial";
export const MAXIMO_HISTORIAL = 50;

export type EntradaHistorial = {
  id: string;
  fecha: number;
  url: string;
  renderizar: boolean;
  selector: string;
  /** El HTML completo no se guarda para no llenar el almacenamiento del navegador. */
  datos: Omit<ResultadoScraping, "html">;
};

export function leerHistorial(): EntradaHistorial[] {
  try {
    const crudo = localStorage.getItem(CLAVE);
    const lista = crudo ? JSON.parse(crudo) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function escribir(lista: EntradaHistorial[]): EntradaHistorial[] {
  let copia = lista.slice(0, MAXIMO_HISTORIAL);
  while (copia.length > 0) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(copia));
      return copia;
    } catch {
      copia = copia.slice(0, -1); // sin espacio: descarta la más antigua
    }
  }
  localStorage.removeItem(CLAVE);
  return [];
}

export function agregarAlHistorial(
  entrada: Omit<EntradaHistorial, "id" | "fecha" | "datos"> & { datos: ResultadoScraping },
): EntradaHistorial[] {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { html, ...sinHtml } = entrada.datos;
  const nueva: EntradaHistorial = { ...entrada, id: crypto.randomUUID(), fecha: Date.now(), datos: sinHtml };
  return escribir([nueva, ...leerHistorial()]);
}

export function quitarDelHistorial(id: string): EntradaHistorial[] {
  return escribir(leerHistorial().filter((e) => e.id !== id));
}

export function vaciarHistorial(): EntradaHistorial[] {
  localStorage.removeItem(CLAVE);
  return [];
}
