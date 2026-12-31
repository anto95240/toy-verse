import { createSupabaseAdmin } from "@/lib/supabase/admin";
import {
  getCategoriesV2,
  getCharacters,
  getFranchises,
  getLocations,
  getStudios,
} from "@/lib/supabase/referential";
import { createSlug } from "@/utils/slugUtils";
import type {
  MergeHistoryEntry,
  OrganizeCategoryItem,
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
  OrganizeSimpleRefItem,
  OrganizeToyItem,
} from "@/types/organize";
import type { SupabaseClient } from "@supabase/supabase-js";

type ToyRow = {
  id: string;
  nom: string;
  theme_id: string;
  category_ids: string[] | null;
  franchise_ids: string[] | null;
  character_ids: string[] | null;
  studio_ids: string[] | null;
  location_ids: string[] | null;
  custom_fields_values: Record<string, unknown> | null;
};

export async function loadOrganizeData(
  supabase: SupabaseClient,
  userId: string,
  userMetadata?: Record<string, unknown> | null
): Promise<{
  categories: OrganizeCategoryItem[];
  franchises: OrganizeFranchiseItem[];
  seriesList: OrganizeSeriesItem[];
  mergeHistory: MergeHistoryEntry[];
  toys: OrganizeToyItem[];
  themes: Array<{ id: string; name: string }>;
  characters: OrganizeSimpleRefItem[];
  studios: OrganizeSimpleRefItem[];
  locations: OrganizeSimpleRefItem[];
}> {
  const adminDb = createSupabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const userDb = supabase as any;

  const [cats, allFranchises, characters, studios, locations, themesRes, toysRes] =
    await Promise.all([
      getCategoriesV2(adminDb),
      getFranchises(adminDb, true),
      getCharacters(adminDb),
      getStudios(adminDb),
      getLocations(adminDb),
      userDb.from("themes").select("id, name").eq("user_id", userId),
      userDb
        .from("toys")
        .select(
          "id, nom, theme_id, category_ids, franchise_ids, character_ids, studio_ids, location_ids, custom_fields_values"
        )
        .eq("user_id", userId)
        .order("nom", { ascending: true }),
    ]);

  const themes = ((themesRes.data ?? []) as Array<{ id: string; name: string }>).sort(
    (a, b) => a.name.localeCompare(b.name, "fr")
  );
  const themeMap = new Map(themes.map((t) => [t.id, t.name]));
  const characterMap = new Map(characters.map((c) => [c.id, c.name]));
  const studioMap = new Map(studios.map((s) => [s.id, s.name]));
  const locationMap = new Map(locations.map((l) => [l.id, l.name]));

  const toys = (toysRes.data ?? []) as ToyRow[];
  const catById = new Map(cats.map((c) => [c.id, c]));
  const allFranchiseById = new Map(allFranchises.map((f) => [f.id, f]));

  const rawFranchiseCounts = new Map<string, number>();
  for (const toy of toys) {
    for (const fid of toy.franchise_ids ?? []) {
      if (allFranchiseById.has(fid)) {
        rawFranchiseCounts.set(fid, (rawFranchiseCounts.get(fid) ?? 0) + 1);
      }
    }
  }

  // Réactiver automatiquement les franchises référencées par des jouets mais restées inactives
  const stuckInactiveIds = allFranchises
    .filter((f) => !f.active && (rawFranchiseCounts.get(f.id) ?? 0) > 0)
    .map((f) => f.id);
  if (stuckInactiveIds.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (adminDb as any)
      .from("franchises")
      .update({ active: true })
      .in("id", stuckInactiveIds);
  }

  const franchises = allFranchises.filter(
    (f) => f.active || (rawFranchiseCounts.get(f.id) ?? 0) > 0
  );
  const franchiseById = new Map(franchises.map((f) => [f.id, f]));

  const catCounts = new Map<string, number>();
  const catSamples = new Map<string, string[]>();
  const catFranchises = new Map<string, Map<string, number>>();
  const subcatIdsUsed = new Set<string>();
  const franchiseCounts = new Map<string, number>();

  const seriesBuckets = new Map<
    string,
    {
      name: string;
      count: number;
      samples: string[];
      franchises: Map<string, number>;
    }
  >();

  for (const toy of toys) {
    const toyFranchiseIds = (toy.franchise_ids ?? []).filter((id) =>
      franchiseById.has(id)
    );

    for (const fid of toyFranchiseIds) {
      franchiseCounts.set(fid, (franchiseCounts.get(fid) ?? 0) + 1);
    }

    const catIds = toy.category_ids ?? [];
    for (let idx = 0; idx < catIds.length; idx += 1) {
      const cid = catIds[idx];
      if (!catById.has(cid)) continue;
      if (idx > 0) subcatIdsUsed.add(cid);
      catCounts.set(cid, (catCounts.get(cid) ?? 0) + 1);
      const samples = catSamples.get(cid) ?? [];
      if (samples.length < 4 && toy.nom) {
        samples.push(toy.nom);
        catSamples.set(cid, samples);
      }
      const fMap = catFranchises.get(cid) ?? new Map<string, number>();
      for (const fid of toyFranchiseIds) {
        fMap.set(fid, (fMap.get(fid) ?? 0) + 1);
      }
      catFranchises.set(cid, fMap);
    }

    const rawSeries =
      typeof toy.custom_fields_values?.series === "string"
        ? toy.custom_fields_values.series.trim()
        : "";
    if (rawSeries) {
      const sSlug = createSlug(rawSeries);
      if (sSlug) {
        const b = seriesBuckets.get(sSlug) ?? {
          name: rawSeries,
          count: 0,
          samples: [],
          franchises: new Map<string, number>(),
        };
        b.count += 1;
        if (b.samples.length < 4 && toy.nom) b.samples.push(toy.nom);
        for (const fid of toyFranchiseIds) {
          b.franchises.set(fid, (b.franchises.get(fid) ?? 0) + 1);
        }
        seriesBuckets.set(sSlug, b);
      }
    }
  }

  const customSeriesNames = Array.isArray(userMetadata?.custom_series_names)
    ? (userMetadata.custom_series_names as string[])
    : [];
  for (const rawName of customSeriesNames) {
    const clean = typeof rawName === "string" ? rawName.trim() : "";
    if (!clean) continue;
    const sSlug = createSlug(clean);
    if (sSlug && !seriesBuckets.has(sSlug)) {
      seriesBuckets.set(sSlug, {
        name: clean,
        count: 0,
        samples: [],
        franchises: new Map<string, number>(),
      });
    }
  }

  const mapLinkedFranchises = (m?: Map<string, number>) =>
    Array.from(m?.entries() ?? [])
      .sort((a, b) => b[1] - a[1])
      .map(([fid]) => franchiseById.get(fid)!)
      .filter(Boolean)
      .map((f) => ({ id: f.id, name: f.name }));

  const categoryItems: OrganizeCategoryItem[] = cats
    .map((c) => ({
      id: c.id,
      name: c.name,
      level: c.level ?? 0,
      parentId: c.parent_id ?? null,
      parentName: c.parent_id ? catById.get(c.parent_id)?.name ?? null : null,
      isSubcategory:
        (c.level ?? 0) > 0 || !!c.parent_id || subcatIdsUsed.has(c.id),
      toyCount: catCounts.get(c.id) ?? 0,
      sampleToys: catSamples.get(c.id) ?? [],
      linkedFranchises: mapLinkedFranchises(catFranchises.get(c.id)),
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const franchiseItems: OrganizeFranchiseItem[] = franchises
    .map((f) => ({
      id: f.id,
      name: f.name,
      slug: f.slug,
      parentId: f.parent_franchise_id ?? null,
      aliases: f.aliases ?? [],
      toyCount: franchiseCounts.get(f.id) ?? 0,
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const seriesItems: OrganizeSeriesItem[] = Array.from(seriesBuckets.entries())
    .map(([slug, b]) => ({
      slug,
      name: b.name,
      toyCount: b.count,
      sampleToys: b.samples,
      linkedFranchises: mapLinkedFranchises(b.franchises),
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const mergeHistory = Array.isArray(userMetadata?.referential_merge_history)
    ? (userMetadata.referential_merge_history as MergeHistoryEntry[])
    : [];

  const characterCounts = new Map<string, number>();
  const studioCounts = new Map<string, number>();
  const locationCounts = new Map<string, number>();

  const toyItems: OrganizeToyItem[] = toys.map((toy) => {
    const fIds = (toy.franchise_ids ?? []).filter((id) => franchiseById.has(id));
    const cIds = (toy.character_ids ?? []).filter((id) => characterMap.has(id));
    const sIds = (toy.studio_ids ?? []).filter((id) => studioMap.has(id));
    const lIds = (toy.location_ids ?? []).filter((id) => locationMap.has(id));

    for (const cid of cIds) characterCounts.set(cid, (characterCounts.get(cid) ?? 0) + 1);
    for (const sid of sIds) studioCounts.set(sid, (studioCounts.get(sid) ?? 0) + 1);
    for (const lid of lIds) locationCounts.set(lid, (locationCounts.get(lid) ?? 0) + 1);

    const series =
      typeof toy.custom_fields_values?.series === "string"
        ? toy.custom_fields_values.series.trim()
        : "";
    return {
      id: toy.id,
      nom: toy.nom,
      themeId: toy.theme_id,
      themeName: themeMap.get(toy.theme_id) ?? "",
      franchiseIds: fIds,
      franchiseNames: fIds.map((id) => franchiseById.get(id)!.name),
      series,
      characterIds: cIds,
      characterNames: cIds.map((id) => characterMap.get(id)!),
      studioIds: sIds,
      studioNames: sIds.map((id) => studioMap.get(id)!),
      locationIds: lIds,
      locationNames: lIds.map((id) => locationMap.get(id)!),
    };
  });

  const characterItems: OrganizeSimpleRefItem[] = characters
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      aliases: [],
      toyCount: characterCounts.get(c.id) ?? 0,
      entityType: "character" as const,
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const studioItems: OrganizeSimpleRefItem[] = studios
    .map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      aliases: s.aliases ?? [],
      toyCount: studioCounts.get(s.id) ?? 0,
      entityType: "studio" as const,
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const locationItems: OrganizeSimpleRefItem[] = locations
    .map((l) => ({
      id: l.id,
      name: l.name,
      slug: l.slug,
      aliases: [],
      toyCount: locationCounts.get(l.id) ?? 0,
      entityType: "location" as const,
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  return {
    categories: categoryItems,
    franchises: franchiseItems,
    seriesList: seriesItems,
    mergeHistory,
    toys: toyItems,
    themes,
    characters: characterItems,
    studios: studioItems,
    locations: locationItems,
  };
}
