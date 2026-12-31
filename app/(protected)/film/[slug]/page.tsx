import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSlug } from "@/utils/slugUtils";
import { resolveUniverseStyle } from "@/utils/universeCatalog";
import { parseRecentDays } from "@/utils/recentToys";
import { parseNewScope } from "@/utils/toyCompleteness";
import UniversePageClient from "@/components/toyGrid/UniversePageClient";
import type {
  PinnedShortcut,
  UniverseCustomizationsMap,
} from "@/types/universe";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function FilmPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/auth");
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseAny = supabase as any;
  const { data: userToys } = await supabaseAny
    .from("toys")
    .select("custom_fields_values")
    .eq("user_id", user.id);

  let seriesName: string | null = null;
  for (const row of (userToys as Array<{ custom_fields_values?: { series?: unknown } | null }> | null) ?? []) {
    const raw =
      typeof row.custom_fields_values?.series === "string"
        ? row.custom_fields_values.series.trim()
        : "";
    if (raw && createSlug(raw) === slug) {
      seriesName = raw;
      break;
    }
  }

  if (!seriesName) {
    notFound();
  }

  const meta = user.user_metadata || {};
  const customizations =
    (meta.universe_customizations as UniverseCustomizationsMap | undefined) ??
    {};
  const pinnedShortcuts: PinnedShortcut[] = Array.isArray(meta.pinned_shortcuts)
    ? (meta.pinned_shortcuts as PinnedShortcut[])
    : [];

  const filmId = `film:${slug}`;
  const { accentColor, imageUrl } = resolveUniverseStyle(
    {
      id: filmId,
      slug,
      name: seriesName,
      accent_color: null,
      image_url: null,
    },
    customizations
  );

  const readOne = (key: string) => {
    const val = query[key];
    return Array.isArray(val) ? val[0] ?? "" : val ?? "";
  };

  const tabRaw = readOne("tab");
  const initialTab =
    tabRaw === "wishlist" || tabRaw === "new" ? tabRaw : "collection";

  return (
    <UniversePageClient
      userId={user.id}
      prenom={meta.first_name || ""}
      universe={{
        id: filmId,
        kind: "film",
        name: seriesName,
        slug,
        description: null,
        accentColor,
        imageUrl,
        includedIds: [],
        childUniverses: [],
      }}
      initialPinnedShortcuts={pinnedShortcuts}
      initialTab={initialTab}
      initialThemeSlug={readOne("theme")}
      initialRecentDays={parseRecentDays(readOne("days"))}
      initialNewScope={parseNewScope(readOne("scope"))}
    />
  );
}
