export type EnlaceHallado = { url: string; texto: string; externo: boolean };
export type RecursoHallado = { url: string; tipo: string; extension: string; origen: string };
export type EtiquetaMeta = { nombre: string; contenido: string };
export type Encabezado = { nivel: number; texto: string };

export type Coincidencia = { etiqueta: string; texto: string; html: string };

export type ResultadoScraping = {
  urlFinal: string;
  estado: number;
  tipoContenido: string;
  bytes: number;
  titulo: string;
  enlaces: EnlaceHallado[];
  imagenes: RecursoHallado[];
  videos: RecursoHallado[];
  audios: RecursoHallado[];
  documentos: RecursoHallado[];
  scripts: RecursoHallado[];
  estilos: RecursoHallado[];
  iframes: RecursoHallado[];
  otros: RecursoHallado[];
  descargas: RecursoHallado[];
  meta: EtiquetaMeta[];
  encabezados: Encabezado[];
  etiquetas: { etiqueta: string; cantidad: number }[];
  coincidencias: Coincidencia[];
  html: string;
  htmlTruncado: boolean;
  aviso: string;
};
