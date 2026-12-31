import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { UniverseRecord } from "@/types/universe";

/**
 * Charge les franchises actives depuis Supabase via le client Admin,
 * en restant tolérant aux colonnes optionnelles (aliases, accent_color, image_url).
 */
export async function listActiveUniverses(): Promise<UniverseRecord[]> {
  const admin = createSupabaseAdmin();

  const full = await admin
    .from("franchises")
    .select("id, name, slug, description, parent_franchise_id, aliases, active, accent_color, image_url")
    .eq("active", true)
    .order("name", { ascending: true });

  if (!full.error) {
    return (full.data ?? []) as UniverseRecord[];
  }

  // Fallback sans accent_color / image_url
  const medium = await admin
    .from("franchises")
    .select("id, name, slug, description, parent_franchise_id, aliases, active")
    .eq("active", true)
    .order("name", { ascending: true });

  if (!medium.error) {
    return (medium.data ?? []) as UniverseRecord[];
  }

  // Fallback minimal
  const minimal = await admin
    .from("franchises")
    .select("id, name, slug, description, parent_franchise_id, active")
    .eq("active", true)
    .order("name", { ascending: true });

  if (minimal.error) {
    console.error("[listActiveUniverses] Erreur:", minimal.error.message);
    return [];
  }

  return ((minimal.data ?? []) as UniverseRecord[]).map((row) => ({
    ...row,
    aliases: [],
  }));
}
