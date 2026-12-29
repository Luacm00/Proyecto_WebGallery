import { supabaseAdmin } from "../lib/supabase";

export async function cleanupAbandonedUploads(env: Env) {
  const supabase = supabaseAdmin(env);

  // Buscar obras en "uploading" creadas hace más de 24 horas
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data: abandoned, error } = await supabase
    .from("artworks")
    .select("id, artist_id")
    .eq("status", "uploading")
    .lt("created_at", cutoff);

  if (error) {
    console.error("cleanup: error buscando abandonadas", error.message);
    return;
  }

  if (!abandoned || abandoned.length === 0) {
    console.log("cleanup: nada que limpiar");
    return;
  }

  console.log(`cleanup: ${abandoned.length} subidas abandonadas`);

  for (const obra of abandoned) {
    // Intentar borrar archivos parciales de Storage
    const folder = `${obra.artist_id}/${obra.id}/`;
    const { data: files } = await supabase.storage
      .from("artworks")
      .list(folder);

    if (files && files.length > 0) {
      const paths = files.map((f) => `${folder}${f.name}`);
      await supabase.storage.from("artworks").remove(paths);
    }

    // Borrar el registro
    await supabase.from("artworks").delete().eq("id", obra.id);
  }

  console.log("cleanup: listo");
}
