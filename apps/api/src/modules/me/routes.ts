import { Hono } from "hono";
import type { AppEnv } from "../../types";
import { requireAuth } from "../../middleware/auth";
import { supabaseComoUsuario } from "../../lib/supabase";
import { AppError } from "../../middleware/errors";

export const meRoutes = new Hono<AppEnv>();

meRoutes.use("*", requireAuth); // todo este módulo exige sesión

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
      imageKey: r.image_key,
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
