import { Hono } from "hono";
import { AppEnv } from "../../types";
import { supabaseAdmin } from "../../lib/supabase";

export const mediaRoutes = new Hono<AppEnv>();

mediaRoutes.get("/*", async (c) => {
  //La ruta viene como /media/artworks/{artist_id}/archivo.webp
  // c.req.path da "/artworks/{artist_id}/archivo.webp" sin prefijo media
  const path = c.req.path.replace(/^\/media\//, "");
  if (!path) {
    return c.json({ error: "Ruta inválida" }, 400);
  }

  //Separar bucket del resto: "artworks" / "{artist_id}/archivo.webp"
  const slashIndex = path.indexOf("/");
  if (slashIndex === -1) {
    return c.json({ error: "Ruta inválida" }, 400);
  }

  const bucket = path.substring(0, slashIndex); //"artworks"
  const filePath = path.substring(slashIndex + 1); //"{artist_id}/archivo.webp"

  if (!filePath || bucket !== "artworks") {
    return c.json({ error: "Bucket no permitido" }, 403);
  }

  const supabase = supabaseAdmin(c.env);
  const { data, error } = await supabase.storage
    .from(bucket)
    .download(filePath);

  if (error || !data) {
    return c.json({ error: "Archivo no encontrado" }, 404);
  }

  //Detectar el Content-Type por la extensión
  const ext = filePath.split(".").pop()?.toLowerCase();
  const contentTypes: Record<string, string> = {
    webp: "image/webp",
    jpg: "image/jpg",
    jpeg: "image/jpeg",
    png: "image/png",
  };
  const contentType = contentTypes[ext ?? ""] ?? "application/octet-stream";

  c.header("Content-Type", contentType);
  c.header("Cache-Control", "public, max-age=31536000, immutable");
  c.header("Cross-Origin-Resource-Policy", "cross-origin");
  return c.body(data);
});
