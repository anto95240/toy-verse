"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  HomeViewMode,
  PinnedShortcut,
  UniverseCustomizationsMap,
  UniverseGroupingMode,
} from "@/types/universe";

export async function saveHomePreferences(input: {
  homeViewMode?: HomeViewMode;
  universeGroupingMode?: UniverseGroupingMode;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: "Non authentifié" };
  }

  const data: Record<string, unknown> = {};
  if (input.homeViewMode) data.home_view_mode = input.homeViewMode;
  if (input.universeGroupingMode) {
    data.universe_grouping_mode = input.universeGroupingMode;
  }

  const { error } = await supabase.auth.updateUser({ data });
  if (error) return { success: false, error: error.message };

  revalidatePath("/home");
  return { success: true };
}

export async function savePinnedShortcuts(shortcuts: PinnedShortcut[]) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: "Non authentifié" };
  }

  const sanitized = shortcuts.slice(0, 12);
  const { error } = await supabase.auth.updateUser({
    data: { pinned_shortcuts: sanitized },
  });
  if (error) return { success: false, error: error.message };

  revalidatePath("/home");
  return { success: true };
}

export async function saveUniverseCustomization(input: {
  franchiseId: string;
  slug: string;
  accentColor: string | null;
  imageUrl: string | null;
}) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: "Non authentifié" };
  }

  const currentMap =
    (user.user_metadata?.universe_customizations as UniverseCustomizationsMap | undefined) ??
    {};

  const updatedMap: UniverseCustomizationsMap = {
    ...currentMap,
    [input.slug]: {
      accentColor: input.accentColor || null,
      imageUrl: input.imageUrl || null,
    },
  };

  const { error: metaError } = await supabase.auth.updateUser({
    data: { universe_customizations: updatedMap },
  });
  if (metaError) return { success: false, error: metaError.message };

  const isFilm = input.franchiseId.startsWith("film:");

  // Persister aussi sur la table franchises
  if (!isFilm) {
    try {
      const admin = createSupabaseAdmin();
      await admin
        .from("franchises")
        .update({
          accent_color: input.accentColor || null,
          image_url: input.imageUrl || null,
        })
        .eq("id", input.franchiseId);
    } catch {
      // Colonnes optionnelles non encore migrées : la préférence user_metadata suffit
    }
  }

  revalidatePath("/home");
  revalidatePath(isFilm ? `/film/${input.slug}` : `/univers/${input.slug}`);
  return { success: true };
}
