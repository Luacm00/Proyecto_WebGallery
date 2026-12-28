import { Hono } from "hono";
import { AppEnv } from "../../types";
import { requireAuth } from "../../middleware/auth";
import { supabaseAdmin, supabaseComoUsuario } from "../../lib/supabase";
import { validar } from "../../lib/validate";
import { createArtworkSchema, idSchema, updateArtworkSchema } from "./schemas";
import { AppError } from "../../middleware/errors";

export const artworkRoutes = new Hono<AppEnv>();

artworkRoutes.use("*", requireAuth);

// --- POST /artworks ---
// Crea registro en "uploading" y devuelve URL firmada para subir a Storage
artworkRoutes.post("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const input = validar(createArtworkSchema, body);
  const db = supabaseComoUsuario(c.env, user.token);

  // Crea el registro (RLS verifica que sea artista aprobado)
  const { data: artwork, error } = await db
    .from("artworks")
    .insert({
      artist_id: user.id,
      category_id: input.categoryId,
      title: input.title,
      description: input.description ?? null,
      year: input.year ?? null,
      dimensions: input.dimensions ?? null,
      width: input.width,
      height: input.height,
      dominant_color: input.dominantColor,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "42501")
      throw new AppError(
        403,
        "NOT_APPROVED",
        "Tu cuenta aún no ha sido aprobada",
      );
    throw new Error(`artworks.create: ${error.message}`);
  }

  // Generar URL firmada para subir la imagen
  // Ruta en Storage: {artist_id}/{artwork_id}/{fileName}
  const storagePath = `${user.id}/${artwork.id}/${input.fileName}`;
  const admin = supabaseAdmin(c.env);
  const { data: signed, error: signError } = await admin.storage
    .from("artworks")
    .createSignedUploadUrl(storagePath);

  if (signError) throw new Error(`artworks.signUrl: ${signError.message}`);

  return c.json(
    {
      id: artwork.id,
      uploadUrl: signed.signedUrl,
      storagePath,
    },
    201,
  );
});

// --- POST /artworks/:id/confirm ---
// El frontend llama despues de subir: cerifica que el archivo existe y pasa a "pending"
artworkRoutes.post("/:id/confirm", async (c) => {
  const user = c.get("user");
  const id = validar(idSchema, c.req.param("id"));
  const db = supabaseComoUsuario(c.env, user.token);

  // Leer la obra (RLS asegura que sea suya)
  const { data: artwork, error: readErr } = await db
    .from("artworks")
    .select("id, status, image_key")
    .eq("id", id)
    .single();

  if (readErr || !artwork)
    throw new AppError(404, "NOT_FOUND", "Obra no encontrada");
  if (artwork.status !== "uploading")
    throw new AppError(409, "ALREADY_CONFIRMED", "Esta obra ya fue confirmada");

  // Verificar que el archivo existe en storage
  const body = await c.req.json();
  const storagePath = body.storagePath as string;
  if (!storagePath)
    throw new AppError(400, "MISSING_PATH", "Falta la ruta del archivo");

  const admin = supabaseAdmin(c.env);
  const { error: headErr } = await admin.storage
    .from("artworks")
    .info(storagePath);

  if (headErr)
    throw new AppError(
      400,
      "FILE_NOT_FOUND",
      "El archivo no se subió correctamente",
    );

  //Actualizar: guardar la image_key y pasar a "pending"
  const { error: updateErr } = await db
    .from("artworks")
    .update({ image_key: storagePath, status: "pending" })
    .eq("id", id);

  if (updateErr) throw new Error(`artworks.confirm: ${updateErr.message}`);

  return c.json({ status: "pending" });
});

//---PUT /artworks/:id ---
artworkRoutes.put("/:id", async (c) => {
  const user = c.get("user");
  const id = validar(idSchema, c.req.param("id"));
  const body = await c.req.json();
  const input = validar(updateArtworkSchema, body);
  const db = supabaseComoUsuario(c.env, user.token);

  //Construir solo los campos enviados
  const updates: Record<string, unknown> = {};
  if (input.categoryId !== undefined) updates.category_id = input.categoryId;
  if (input.title !== undefined) updates.title = input.title;
  if (input.description !== undefined) updates.description = input.description;
  if (input.year !== undefined) updates.year = input.year;
  if (input.dimensions !== undefined) updates.dimensions = input.dimensions;

  if (Object.keys(updates).length === 0)
    throw new AppError(
      400,
      "NOTHING_TO_UPDATE",
      "No enviaste campos para actualizar",
    );

  //RLS + trigger: solo puede editar sus obras; si edita una aprobada, vuelve a "pending"
  const { error } = await db.from("artworks").update(updates).eq("id", id);

  if (error) throw new Error(`artworks.update: ${error.message}`);

  return c.json({ updated: true });
});

//---DELETE /artworks/:id ---
artworkRoutes.delete("/:id", async (c) => {
  const user = c.get("user");
  const id = validar(idSchema, c.req.param("id"));
  const db = supabaseComoUsuario(c.env, user.token);

  //Leer la obra para saber que archivos borrar
  const { data: artwork, error: readErr } = await db
    .from("artworks")
    .select("id, artist_id, image_key")
    .eq("id", id)
    .single();

  if (readErr || !artwork)
    throw new AppError(404, "NOT_FOUND", "Obra no encontrada");

  //Borrar archivos de storage (si existen)
  if (artwork.image_key) {
    const admin = supabaseAdmin(c.env);
    //Borra la carpeta entera de la obra: {artist_id}/{artwork_id}
    const folder = `${artwork.artist_id}/${artwork.id}/`;
    const { data: files } = await admin.storage.from("artworks").list(folder);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${folder}${f.name}`);
      await admin.storage.from("artworks").remove(paths);
    }
  }

  //Borrar el registro (RLS verifica que sea suyo)
  const { error: delErr } = await db.from("artworks").delete().eq("id", id);

  if (delErr) throw new Error(`artworks.delete: ${delErr.message}`);

  return c.json({ deleted: true });
});
