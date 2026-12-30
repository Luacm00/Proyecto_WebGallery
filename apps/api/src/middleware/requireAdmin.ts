import { createMiddleware } from "hono/factory";
import { AppEnv } from "../types";
import { supabaseAdmin } from "../lib/supabase";
import { AppError } from "./errors";

export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get("user");

  const supabase = supabaseAdmin(c.env);
  const { data, error } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .single();

  if (error || !data || data.role !== "admin" || data.status !== "approved") {
    throw new AppError(403, "FORBIDDEN", "No tienes permisos de administrador");
  }

  await next();
});
