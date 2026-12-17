import { z } from "zod";
import { extraerPagina } from "@/funcionalidades/scraping/extraer";

export const maxDuration = 60;

const esquema = z.object({ url: z.string().min(1, "Ingresa una URL.").max(2048), renderizar: z.boolean().optional(),
  selector: z.string().max(200).optional(),
});

export async function POST(peticion: Request) {
  const cuerpo = esquema.safeParse(await peticion.json().catch(() => null));
  if (!cuerpo.success) {
    return Response.json({ error: cuerpo.error.issues[0]?.message ?? "Datos inválidos." }, { status: 400 });
  }
  let url = cuerpo.data.url.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
  try {
    return Response.json(await extraerPagina(url, cuerpo.data.renderizar ?? false, cuerpo.data.selector?.trim() ?? ""));
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : "Error desconocido.";
    const tiempo = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return Response.json(
      { error: tiempo ? "La página tardó demasiado en responder." : mensaje },
      { status: 422 },
    );
  }
}
