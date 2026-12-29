import { createSupabaseServerClient } from "@/lib/supabase/server";
import HomePageClient from "./HomePageClient";
import type { Theme, Toy } from "@/types/theme";
import type { ThemeProfile } from "@/lib/themeProfile";
import { dbProfileToThemeProfile } from "@/lib/themeProfileCompat";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";
import { DEFAULT_RECENT_DAYS } from "@/utils/recentToys";
import {
  getMissingImportantFields,
  matchesNewTab,
  resolveThemeProfileForCheck,
} from "@/utils/toyCompleteness";
import { listActiveUniverses } from "@/lib/supabase/universes";
import { buildUniverseCatalog } from "@/utils/universeCatalog";
import type {
  HomeViewMode,
  PinnedShortcut,
  UniverseCustomizationsMap,
  UniverseGroupingMode,
} from "@/types/universe";

export const dynamic = "force-dynamic";

interface ThemeWithToys extends Theme {
  toys: { count: number }[];
}

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return <div>Veuillez vous reconnecter.</div>;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseAny = supabase as any;

  const [{ data: themes, error }, { data: profilesData }, activeUniverses] =
    await Promise.all([
      supabase
        .from("themes")
        .select(
          `
        *,
        toys(count)
      `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .returns<ThemeWithToys[]>(),
      supabaseAny
        .from("theme_profiles")
        .select("*")
        .eq("user_id", user.id),
      listActiveUniverses(),
    ]);

  if (error) {
    console.error(error);
    return <div>Erreur chargement des thèmes</div>;
  }

  const sortedThemes = (themes || [])
    .map((theme) => ({
      ...theme,
      toys_count: theme.toys?.[0]?.count || 0,
    }))
    .sort((a, b) => b.toys_count - a.toys_count);

  const themeIds = sortedThemes.map((t) => t.id);
  const { data: toysSummary, error: toysError } =
    themeIds.length > 0
      ? await supabase
          .from("toys")
          .select("*")
          .in("theme_id", themeIds)
          .returns<Toy[]>()
      : { data: [] as Toy[], error: null };

  if (toysError) {
    console.error("[HomePage] Erreur chargement des jouets:", toysError);
  }

  const customProfilesById = new Map<string, ThemeProfile>();
  for (const p of ((profilesData as ThemeProfileDB[] | null) ?? [])) {
    customProfilesById.set(p.id, dbProfileToThemeProfile(p));
  }
  const themeById = new Map(sortedThemes.map((t) => [t.id, t]));

  let recentCount = 0;
  let wishlistCount = 0;
  const nowMs = Date.now();

  for (const toy of toysSummary || []) {
    if (toy.is_soon) wishlistCount += 1;
    const theme = themeById.get(toy.theme_id);
    const themeName = theme?.name || "";
    const profile = resolveThemeProfileForCheck(
      themeName,
      theme?.profile_id,
      customProfilesById
    );
    const missingFields = getMissingImportantFields(toy, themeName, profile);
    if (
      matchesNewTab(toy, {
        scope: "all",
        recentDays: DEFAULT_RECENT_DAYS,
        missingFields,
        nowMs,
      })
    ) {
      recentCount += 1;
    }
  }

  const prenom = user.user_metadata?.first_name || "Utilisateur";
  const meta = user.user_metadata || {};

  const initialViewMode: HomeViewMode =
    meta.home_view_mode === "universes" ? "universes" : "themes";
  const initialGroupingMode: UniverseGroupingMode =
    meta.universe_grouping_mode === "franchise_first"
      ? "franchise_first"
      : meta.universe_grouping_mode === "series_group"
        ? "series_group"
        : "license_group";
  const initialPinnedShortcuts: PinnedShortcut[] = Array.isArray(
    meta.pinned_shortcuts
  )
    ? (meta.pinned_shortcuts as PinnedShortcut[])
    : [];
  const customizations =
    (meta.universe_customizations as UniverseCustomizationsMap | undefined) ??
    {};

  const toysList = toysSummary || [];
  const franchiseFirstCatalog = buildUniverseCatalog({
    toys: toysList,
    themes: sortedThemes,
    franchises: activeUniverses,
    groupingMode: "franchise_first",
    customizations,
    customProfilesById,
  });

  const licenseGroupCatalog = buildUniverseCatalog({
    toys: toysList,
    themes: sortedThemes,
    franchises: activeUniverses,
    groupingMode: "license_group",
    customizations,
    customProfilesById,
  });

  const seriesGroupCatalog = buildUniverseCatalog({
    toys: toysList,
    themes: sortedThemes,
    franchises: activeUniverses,
    groupingMode: "series_group",
    customizations,
    customProfilesById,
  });

  return (
    <HomePageClient
      initialThemes={sortedThemes}
      userId={user.id}
      prenom={prenom}
      recentCount={recentCount}
      wishlistCount={wishlistCount}
      totalToysCount={toysList.length}
      initialViewMode={initialViewMode}
      initialGroupingMode={initialGroupingMode}
      initialPinnedShortcuts={initialPinnedShortcuts}
      franchiseFirstCatalog={franchiseFirstCatalog}
      licenseGroupCatalog={licenseGroupCatalog}
      seriesGroupCatalog={seriesGroupCatalog}
    />
  );
}
