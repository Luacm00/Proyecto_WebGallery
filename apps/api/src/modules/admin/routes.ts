import { Hono } from "hono";
import { AppEnv } from "../../types";
import { requireAuth } from "../../middleware/auth";
import { requireAdmin } from "../../middleware/requireAdmin";
import { supabaseAdmin } from "../../lib/supabase";
import { AppError } from "../../middleware/errors";
import { validar } from "../../lib/validate";
import { z } from "zod";

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use("*", requireAuth);
adminRoutes.use("*", requireAdmin);

// --- Schemas ---
const idSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const updateArtistStatusSchema = z.object({
  status: z.enum(["approved", "suspended"]),
});

const rejectArtworkSchema = z.object({
  reason: z.string().min(5).max(500),
});

const createCategorySchema = z.object({
  name: z.string().min(2).max(60),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
});

const updateCategorySchema = z.object({
  name: z.string().min(2).max(60).optional(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  active: z.boolean().optional(),
});

// --- GET /admin/artists ---
// Lista todos los perfiles de artistas (con filtro opcional por status)
adminRoutes.get("/artists", async (c) => {
  const statusFilter = c.req.query("status"); // ?status=pending
  const supabase = supabaseAdmin(c.env);

  let query = supabase
    .from("profiles")
    .select(
      "id, display_name, full_name, email:id, role, status, city, created_at",
    )
    .eq("role", "artist")
    .order("created_at", { ascending: false });

  if (statusFilter) {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;
  if (error) throw new Error(`admin.artists.list: ${error.message}`);

  // Obtener emails desde auth.users
  const {
    data: { users },
    error: usersErr,
  } = await supabase.auth.admin.listUsers();
  const emailMap = new Map<string, string>();
  if (!usersErr && users) {
    for (const u of users) {
      emailMap.set(u.id, u.email ?? "");
    }
  }

  return c.json({
    items: data.map((p: any) => ({
      id: p.id,
      displayName: p.display_name,
      fullName: p.full_name,
      email: emailMap.get(p.id) ?? "",
      role: p.role,
      status: p.status,
      city: p.city,
      createdAt: p.created_at,
    })),
  });
});

// --- PUT /admin/artists/:id/status ---
// Aprobar o suspender un artista
adminRoutes.put("/artists/:id/status", async (c) => {
  const id = validar(idSchema, c.req.param("id"));
  const body = await c.req.json();
  const input = validar(updateArtistStatusSchema, body);
  const supabase = supabaseAdmin(c.env);

  // Verificar que el perfil existe y es artista
  const { data: profile, error: readErr } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", id)
    .single();

  if (readErr || !profile) {
    throw new AppError(404, "NOT_FOUND", "Artista no encontrado");
  }
  if (profile.role !== "artist") {
    throw new AppError(400, "NOT_ARTIST", "Este perfil no es un artista");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ status: input.status })
    .eq("id", id);

  if (error) throw new Error(`admin.artists.status: ${error.message}`);

  return c.json({ updated: true, status: input.status });
});

// --- GET /admin/artworks ---
adminRoutes.get("/artworks", async (c) => {
  const statusFilter = c.req.query("status") ?? "pending";
  const supabase = supabaseAdmin(c.env);

  const { data, error } = await supabase
    .from("artworks")
    .select(
      `
      id, title, description, year, dimensions,
      image_key, width, height, dominant_color,
      status, reject_reason, created_at,
      artist_id, profiles!artworks_artist_id_fkey(display_name),
      category_id, categories(name)
    `,
    )
    .eq("status", statusFilter)
    .order("created_at", { ascending: true });

  if (error) throw new Error(`admin.artworks.list: ${error.message}`);

  const mediaBase = c.env.MEDIA_BASE_URL;

  return c.json({
    items: data.map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      year: r.year,
      dimensions: r.dimensions,
      imageUrl: r.image_key ? `${mediaBase}/${r.image_key}` : null,
      width: r.width,
      height: r.height,
      dominantColor: r.dominant_color,
      status: r.status,
      rejectReason: r.reject_reason,
      createdAt: r.created_at,
      artist: {
        id: r.artist_id,
        displayName: r.profiles?.display_name ?? "Desconocido",
      },
      category: r.categories?.name ?? null,
    })),
  });
});

// --- PUT /admin/artworks/:id/approve ---
adminRoutes.put("/artworks/:id/approve", async (c) => {
  const id = validar(idSchema, c.req.param("id"));
  const supabase = supabaseAdmin(c.env);

  const { data: artwork, error: readErr } = await supabase
    .from("artworks")
    .select("id, status")
    .eq("id", id)
    .single();

  if (readErr || !artwork) {
    throw new AppError(404, "NOT_FOUND", "Obra no encontrada");
  }

  const { error } = await supabase
    .from("artworks")
    .update({
      status: "approved",
      reject_reason: null,
      approved_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(`admin.artworks.approve: ${error.message}`);

  return c.json({ updated: true, status: "approved" });
});

// --- PUT /admin/artworks/:id/reject ---
adminRoutes.put("/artworks/:id/reject", async (c) => {
  const id = validar(idSchema, c.req.param("id"));
  const body = await c.req.json();
  const input = validar(rejectArtworkSchema, body);
  const supabase = supabaseAdmin(c.env);

  const { data: artwork, error: readErr } = await supabase
    .from("artworks")
    .select("id, status")
    .eq("id", id)
    .single();

  if (readErr || !artwork) {
    throw new AppError(404, "NOT_FOUND", "Obra no encontrada");
  }

  const { error } = await supabase
    .from("artworks")
    .update({
      status: "rejected",
      reject_reason: input.reason,
      approved_at: null,
    })
    .eq("id", id);

  if (error) throw new Error(`admin.artworks.reject: ${error.message}`);

  return c.json({ updated: true, status: "rejected" });
});

// --- GET /admin/categories ---
adminRoutes.get("/categories", async (c) => {
  const supabase = supabaseAdmin(c.env);

  const { data, error } = await supabase
    .from("categories")
    .select("id, name, slug, active, created_at")
    .order("name");

  if (error) throw new Error(`admin.categories.list: ${error.message}`);

  return c.json({ items: data });
});

// --- POST /admin/categories ---
adminRoutes.post("/categories", async (c) => {
  const body = await c.req.json();
  const input = validar(createCategorySchema, body);
  const supabase = supabaseAdmin(c.env);

  const { data, error } = await supabase
    .from("categories")
    .insert({ name: input.name, slug: input.slug })
    .select("id, name, slug, active")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new AppError(
        409,
        "DUPLICATE",
        "Ya existe una categoría con ese slug",
      );
    }
    throw new Error(`admin.categories.create: ${error.message}`);
  }

  return c.json(data, 201);
});

// --- PUT /admin/categories/:id ---
adminRoutes.put("/categories/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  const input = validar(updateCategorySchema, body);
  const supabase = supabaseAdmin(c.env);

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.slug !== undefined) updates.slug = input.slug;
  if (input.active !== undefined) updates.active = input.active;

  if (Object.keys(updates).length === 0) {
    throw new AppError(
      400,
      "NOTHING_TO_UPDATE",
      "No enviaste campos para actualizar",
    );
  }

  const { error } = await supabase
    .from("categories")
    .update(updates)
    .eq("id", Number(id));

  if (error) {
    if (error.code === "23505") {
      throw new AppError(
        409,
        "DUPLICATE",
        "Ya existe una categoría con ese slug",
      );
    }
    throw new Error(`admin.categories.update: ${error.message}`);
  }

  return c.json({ updated: true });
});
