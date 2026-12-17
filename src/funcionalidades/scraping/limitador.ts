/**
 * Límite de peticiones por IP en memoria (ventana deslizante).
 * Es de mejor esfuerzo: en Vercel cada instancia tiene su propio contador, por eso
 * conviene reforzarlo con una regla de rate limiting en el Firewall de Vercel.
 */
const ventanas = new Map<string, number[]>();
const VENTANA_MS = 60_000;

export type Veredicto = { permitido: true } | { permitido: false; reintentarEnSegundos: number };

export function consumirCupo(clave: string, maximo: number): Veredicto {
  const ahora = Date.now();
  const recientes = (ventanas.get(clave) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= maximo) {
    ventanas.set(clave, recientes);
    return { permitido: false, reintentarEnSegundos: Math.ceil((VENTANA_MS - (ahora - recientes[0])) / 1000) };
  }
  recientes.push(ahora);
  ventanas.set(clave, recientes);
  if (ventanas.size > 5000) {
    for (const [k, v] of ventanas) if (v.every((t) => ahora - t >= VENTANA_MS)) ventanas.delete(k);
  }
  return { permitido: true };
}

export function ipDe(peticion: Request): string {
  const reenviada = peticion.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || peticion.headers.get("x-real-ip") || "desconocida";
}

/**
 * Tope diario global de análisis con JavaScript (protege el cupo del navegador remoto).
 * Aproximado: en Vercel cada instancia lleva su propia cuenta. Se reinicia cada día (UTC).
 */
const diario = { dia: "", cuenta: 0 };
export function consumirCupoDiario(maximo: number): boolean {
  const hoy = new Date().toISOString().slice(0, 10);
  if (diario.dia !== hoy) {
    diario.dia = hoy;
    diario.cuenta = 0;
  }
  if (diario.cuenta >= maximo) return false;
  diario.cuenta++;
  return true;
}

/** Limita cuántos navegadores Chromium corren a la vez. */
let activos = 0;
export function tomarNavegador(maximo: number): (() => void) | null {
  if (activos >= maximo) return null;
  activos++;
  let liberado = false;
  return () => {
    if (!liberado) {
      liberado = true;
      activos--;
    }
  };
}
