import { z } from "zod";
import { configuracion } from "@/funcionalidades/scraping/configuracion";
import { consumirCupo, ipDe } from "@/funcionalidades/scraping/limitador";
import { extraerPagina } from "@/funcionalidades/scraping/extraer";

export const maxDuration = 60;

const esquema = z.object({ url: z.string().min(1, "Ingresa una URL.").max(2048), renderizar: z.boolean().optional(),
  selector: z.string().max(200).optional(),
  pulsarBotones: z.boolean().optional(),
});

export async function POST(peticion: Request) {
  const cuerpo = esquema.safeParse(await peticion.json().catch(() => null));
  if (!cuerpo.success) {
    return Response.json({ error: cuerpo.error.issues[0]?.message ?? "Datos inválidos." }, { status: 400 });
  }
  const cupo = consumirCupo(`${ipDe(peticion)}:${cuerpo.data.renderizar ? "js" : "est"}`, cuerpo.data.renderizar ? configuracion.jsPorMinuto() : configuracion.peticionesPorMinuto());
  if (!cupo.permitido) {
    return Response.json(
      { error: `Demasiadas solicitudes. Intenta de nuevo en ${cupo.reintentarEnSegundos} s.` },
      { status: 429, headers: { "Retry-After": String(cupo.reintentarEnSegundos) } },
    );
  }
  let url = cuerpo.data.url.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
  try {
    return Response.json(await extraerPagina(url, {
      renderizar: cuerpo.data.renderizar,
      selector: cuerpo.data.selector?.trim(),
      pulsarBotones: cuerpo.data.pulsarBotones,
    }));
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : "Error desconocido.";
    const tiempo = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return Response.json(
      { error: tiempo ? "La página tardó demasiado en responder." : mensaje },
      { status: 422 },
    );
  }
}
