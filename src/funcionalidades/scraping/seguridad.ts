import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

function esIpPrivada(ip: string): boolean {
  if (ip.includes(":")) {
    const l = ip.toLowerCase();
    if (l === "::1" || l === "::") return true;
    if (l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe8") || l.startsWith("fe9")) return true;
    if (l.startsWith("fea") || l.startsWith("feb")) return true;
    const mapeada = l.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapeada ? esIpPrivada(mapeada[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

/** Evita SSRF: solo http/https y nunca hosts que resuelvan a redes privadas o locales. */
export async function validarUrlPublica(texto: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    throw new Error("La URL no es válida.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Solo se permiten URLs http o https.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // Solo en desarrollo (next dev) y con la variable activada: permite probar webs en localhost.
  if (
    process.env.PERMITIR_LOCALHOST === "true" &&
    process.env.NODE_ENV !== "production" &&
    ["localhost", "127.0.0.1", "::1"].includes(host)
  ) {
    return url;
  }
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("No se permiten direcciones locales.");
  }
  const direcciones = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch(() => {
        throw new Error("No se pudo resolver el dominio.");
      });
  if (direcciones.some((d) => esIpPrivada(d.address))) {
    throw new Error("No se permiten direcciones de redes privadas o locales.");
  }
  return url;
}
