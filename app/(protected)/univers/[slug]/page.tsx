import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listActiveUniverses } from "@/lib/supabase/universes";
import { createSlug } from "@/utils/slugUtils";
import {
  getUniverseIncludedIds,
  resolveUniverseStyle,
} from "@/utils/universeCatalog";
import { parseRecentDays } from "@/utils/recentToys";
import { parseNewScope } from "@/utils/toyCompleteness";
import UniversePageClient from "@/components/toyGrid/UniversePageClient";
import type {
  PinnedShortcut,
  UniverseCustomizationsMap,
  UniverseGroupingMode,
} from "@/types/universe";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function UniversePage({ params, searchParams }: Props) {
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

  const allUniverses = await listActiveUniverses();
  const target = allUniverses.find(
    (u) => u.slug === slug || createSlug(u.name) === slug
  );

  if (!target) {
    notFound();
  }

  const meta = user.user_metadata || {};
  const groupingMode: UniverseGroupingMode =
    meta.universe_grouping_mode === "license_group"
      ? "license_group"
      : "franchise_first";
  const customizations =
    (meta.universe_customizations as UniverseCustomizationsMap | undefined) ??
    {};
  const pinnedShortcuts: PinnedShortcut[] = Array.isArray(meta.pinned_shortcuts)
    ? (meta.pinned_shortcuts as PinnedShortcut[])
    : [];

  const { accentColor, imageUrl } = resolveUniverseStyle(target, customizations);
  const includedIds = getUniverseIncludedIds(target, allUniverses, groupingMode);
  const childUniverses = allUniverses.filter(
    (u) => u.id !== target.id && includedIds.includes(u.id)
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
        id: target.id,
        name: target.name,
        slug: target.slug || createSlug(target.name),
        description: target.description ?? null,
        accentColor,
        imageUrl,
        includedIds,
        childUniverses: childUniverses.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
        })),
      }}
      initialPinnedShortcuts={pinnedShortcuts}
      initialTab={initialTab}
      initialThemeSlug={readOne("theme")}
      initialRecentDays={parseRecentDays(readOne("days"))}
      initialNewScope={parseNewScope(readOne("scope"))}
    />
  );
}
