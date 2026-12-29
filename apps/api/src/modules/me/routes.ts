import { Hono } from "hono";
import type { AppEnv } from "../../types";
import { requireAuth } from "../../middleware/auth";
import { AppError } from "../../middleware/errors";
import { supabaseComoUsuario, supabaseAdmin } from "../../lib/supabase";
import { validar } from "../../lib/validate";
import { z } from "zod";
import { mediaUrl } from "../../lib/media";

export const meRoutes = new Hono<AppEnv>();

meRoutes.use("*", requireAuth); // todo este módulo exige sesión

const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(60).optional(),
  fullName: z.string().min(3).max(120).optional(),
  phone: z
    .string()
    .regex(/^\+[1-9][0-9]{7,14}$/)
    .optional(),
  city: z.string().max(80).optional(),
  bio: z.string().max(1000).optional(),
  whatsappPublic: z.boolean().optional(),
});

const deleteAccountSchema = z.object({
  confirm: z.literal(true),
});

meRoutes.get("/", async (c) => {
  const user = c.get("user");
  const db = supabaseComoUsuario(c.env, user.token);

  const { data: perfil, error } = await db
    .from("profiles")
    .select(
      "id, role, status, display_name, full_name, phone_e164, city, bio, whatsapp_public",
    )
    .eq("id", user.id)
    .single(); // exactamente una fila (o error)

  if (error || !perfil) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "No encontramos tu perfil");
  }

  return c.json({
    id: user.id,
    email: user.email,
    role: perfil.role,
    status: perfil.status,
    displayName: perfil.display_name,
    fullName: perfil.full_name,
    phone: perfil.phone_e164,
    city: perfil.city,
    bio: perfil.bio,
    whatsappPublic: perfil.whatsapp_public,
  });
});

// --- GET /me/artworks ---
// Lista todas las obras del artista logueado (RLS filtra por artist_id)
meRoutes.get("/artworks", async (c) => {
  const user = c.get("user");
  const db = supabaseComoUsuario(c.env, user.token);

  const { data, error } = await db
    .from("artworks")
    .select(
      `
            id, title, description, year, dimensions,
            image_key, width, height, dominant_color,
            status, reject_reason, created_at, updated_at,
            category_id, categories(slug, name)    
        `,
    )
    .eq("artist_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`artworks.list: ${error.message}`);

  return c.json({
    items: data.map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      year: r.year,
      dimensions: r.dimensions,
      imageUrl: mediaUrl(c.env, r.image_key),
      width: r.width,
      height: r.height,
      dominantColor: r.dominant_color,
      status: r.status,
      rejectReason: r.reject_reason,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      category: r.categories
        ? {
            id: r.category_id,
            slug: r.categories.slug,
            name: r.categories.name,
          }
        : null,
    })),
  });
});

// --- PUT /me/profile ---
meRoutes.put("/profile", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  const input = validar(updateProfileSchema, body);
  const db = supabaseComoUsuario(c.env, user.token);

  const updates: Record<string, unknown> = {};
  if (input.displayName !== undefined) updates.display_name = input.displayName;
  if (input.fullName !== undefined) updates.full_name = input.fullName;
  if (input.phone !== undefined) updates.phone_e164 = input.phone;
  if (input.city !== undefined) updates.city = input.city;
  if (input.bio !== undefined) updates.bio = input.bio;
  if (input.whatsappPublic !== undefined)
    updates.whatsapp_public = input.whatsappPublic;

  if (Object.keys(updates).length === 0)
    throw new AppError(
      400,
      "NOTHING_TO_UPDATE",
      "No enviaste campos para actualizar",
    );

  //RLS asegura que solo edite su propio perfil; profiles_guard bloquea role y status
  const { error } = await db.from("profiles").update(updates).eq("id", user.id);

  if (error) throw new Error(`profile.update: ${error.message}`);

  return c.json({ updated: true });
});

// --- DELETE /me ---
meRoutes.delete("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json();
  validar(deleteAccountSchema, body); // exige { confirm: true }

  const admin = supabaseAdmin(c.env);

  //Borrar Todos los archivos del artista en storage
  const folder = `${user.id}/`;
  const { data: files } = await admin.storage.from("artworks").list(folder);
  if (files && files.length > 0) {
    //Storage.list devuelve archivos y carpetas; las carpetas hay que listarlas también
    for (const item of files) {
      if (item.id) {
        //Es un archivo
        await admin.storage.from("artworks").remove([`${folder}${item.name}/`]);
      } else {
        //Es una subcarpeta: listar sus archivos y borrarlos
        const subPath = `${folder}${item.name}/`;
        const { data: subFiles } = await admin.storage
          .from("artworks")
          .list(subPath);
        if (subFiles && subFiles.length > 0) {
          const paths = subFiles.map((f) => `${subPath}${f.name}`);
          await admin.storage.from("artworks").remove(paths);
        }
      }
    }
  }

  //Borrar el usuario de Auth (cascade borra profiles y artworks automáticamente)
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw new Error(`account delete: ${error.message}`);

  return c.json({ deleted: true });
});
