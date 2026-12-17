/** Lee un entero positivo de una variable de entorno; si no es válido, usa el valor por defecto. */
function entero(nombre: string, defecto: number): number {
  const valor = Number.parseInt(process.env[nombre] ?? "", 10);
  return Number.isFinite(valor) && valor >= 0 ? valor : defecto;
}

export const configuracion = {
  /** Peticiones por minuto y por IP sin ejecutar JavaScript. */
  peticionesPorMinuto: () => entero("LIMITE_PETICIONES_POR_MINUTO", 20),
  /** Peticiones por minuto y por IP ejecutando JavaScript. */
  jsPorMinuto: () => entero("LIMITE_JS_POR_MINUTO", 6),
  /** Análisis con JavaScript por día en todo el servidor (aproximado: el contador vive en memoria). */
  jsPorDia: () => entero("LIMITE_JS_DIARIO", 100),
  /** Navegadores abiertos a la vez. */
  navegadoresSimultaneos: () => entero("NAVEGADORES_SIMULTANEOS", 2),
};
