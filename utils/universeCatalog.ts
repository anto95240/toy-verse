import type { Theme, Toy } from "@/types/theme";
import type { ThemeProfile } from "@/lib/themeProfile";
import { createSlug } from "@/utils/slugUtils";
import {
  getMissingImportantFields,
  resolveThemeProfileForCheck,
} from "@/utils/toyCompleteness";
import type {
  ThemeWithoutUniverseItem,
  UniverseCatalogItem,
  UniverseCustomizationsMap,
  UniverseGroupingMode,
  UniverseRecord,
} from "@/types/universe";

export const UNIVERSE_COLOR_PRESETS = [
  "#3b82f6", // Bleu
  "#6366f1", // Indigo
  "#8b5cf6", // Violet
  "#ec4899", // Rose
  "#ef4444", // Rouge
  "#f59e0b", // Ambre
  "#10b981", // Émeraude
  "#06b6d4", // Cyan
  "#f97316", // Orange
  "#64748b", // Ardoise
] as const;

const KNOWN_UNIVERSE_PALETTE: Array<{ match: string; color: string }> = [
  { match: "star-wars", color: "#3b82f6" },
  { match: "marvel", color: "#ef4444" },
  { match: "harry-potter", color: "#f59e0b" },
  { match: "disney", color: "#6366f1" },
  { match: "toy-story", color: "#0ea5e9" },
  { match: "pixar", color: "#06b6d4" },
  { match: "pokemon", color: "#eab308" },
  { match: "dc", color: "#2563eb" },
  { match: "jurassic", color: "#10b981" },
  { match: "seigneur-des-anneaux", color: "#d97706" },
  { match: "lord-of-the-rings", color: "#d97706" },
  { match: "nintendo", color: "#ef4444" },
  { match: "mario", color: "#ef4444" },
  { match: "zelda", color: "#10b981" },
];

export function getDefaultUniverseAccent(slugOrName: string): string {
  const slug = createSlug(slugOrName || "univers");
  for (const entry of KNOWN_UNIVERSE_PALETTE) {
    if (slug.includes(entry.match)) return entry.color;
  }
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return UNIVERSE_COLOR_PRESETS[hash % UNIVERSE_COLOR_PRESETS.length];
}

export function resolveUniverseStyle(
  universe: Pick<UniverseRecord, "id" | "slug" | "name" | "accent_color" | "image_url">,
  customizations?: UniverseCustomizationsMap
): { accentColor: string; imageUrl: string | null } {
  const bySlug = customizations?.[universe.slug];
  const byId = customizations?.[universe.id];
  const custom = bySlug || byId;

  const accentColor =
    custom?.accentColor ||
    universe.accent_color ||
    getDefaultUniverseAccent(universe.slug || universe.name);

  const imageUrl = custom?.imageUrl ?? universe.image_url ?? null;

  return { accentColor, imageUrl };
}

function getRootFranchise(
  franchiseId: string,
  byId: Map<string, UniverseRecord>
): UniverseRecord | null {
  const start = byId.get(franchiseId);
  if (!start) return null;
  let current: UniverseRecord = start;
  const visited = new Set<string>([current.id]);
  while (current.parent_franchise_id) {
    const parent: UniverseRecord | undefined = byId.get(
      current.parent_franchise_id
    );
    if (!parent || visited.has(parent.id)) break;
    visited.add(parent.id);
    current = parent;
  }
  return current;
}

function isAncestorInSet(
  candidateId: string,
  allIdsOnToy: string[],
  byId: Map<string, UniverseRecord>
): boolean {
  for (const otherId of allIdsOnToy) {
    if (otherId === candidateId) continue;
    let curr = byId.get(otherId);
    const visited = new Set<string>();
    while (curr?.parent_franchise_id) {
      if (curr.parent_franchise_id === candidateId) return true;
      if (visited.has(curr.parent_franchise_id)) break;
      visited.add(curr.parent_franchise_id);
      curr = byId.get(curr.parent_franchise_id);
    }
  }
  return false;
}

function buildSeriesBuckets(params: {
  toys: Toy[];
  themeById: Map<string, Theme>;
  customizations?: UniverseCustomizationsMap;
  customProfilesById?: Map<string, ThemeProfile>;
}): UniverseCatalogItem[] {
  const { toys, themeById, customizations, customProfilesById } = params;
  type SeriesBucket = {
    slug: string;
    name: string;
    toyIds: Set<string>;
    collectionCount: number;
    wishlistCount: number;
    exposedCount: number;
    incompleteCount: number;
    themeCounts: Map<string, number>;
  };

  const buckets = new Map<string, SeriesBucket>();
  for (const toy of toys) {
    const theme = themeById.get(toy.theme_id);
    if (!theme) continue;

    const rawSeries =
      typeof toy.custom_fields_values?.series === "string"
        ? toy.custom_fields_values.series.trim()
        : "";
    if (!rawSeries) continue;

    const slug = createSlug(rawSeries);
    if (!slug) continue;

    const themeName = theme.name || "";
    const profile = resolveThemeProfileForCheck(
      themeName,
      theme.profile_id,
      customProfilesById
    );
    const isIncomplete =
      getMissingImportantFields(toy, themeName, profile).length > 0;

    let bucket = buckets.get(slug);
    if (!bucket) {
      bucket = {
        slug,
        name: rawSeries,
        toyIds: new Set(),
        collectionCount: 0,
        wishlistCount: 0,
        exposedCount: 0,
        incompleteCount: 0,
        themeCounts: new Map(),
      };
      buckets.set(slug, bucket);
    }

    if (!bucket.toyIds.has(toy.id)) {
      bucket.toyIds.add(toy.id);
      if (toy.is_soon) bucket.wishlistCount += 1;
      else bucket.collectionCount += 1;
      if (toy.is_exposed) bucket.exposedCount += 1;
      if (isIncomplete) bucket.incompleteCount += 1;
      bucket.themeCounts.set(
        theme.id,
        (bucket.themeCounts.get(theme.id) ?? 0) + 1
      );
    }
  }

  return Array.from(buckets.values())
    .map((b) => {
      const totalCount = b.toyIds.size;
      const record = {
        id: `film:${b.slug}`,
        slug: b.slug,
        name: b.name,
        accent_color: null,
        image_url: null,
      };
      const { accentColor, imageUrl } = resolveUniverseStyle(record, customizations);
      const themesPresent = Array.from(b.themeCounts.entries())
        .map(([themeId, count]) => {
          const theme = themeById.get(themeId)!;
          return {
            themeId,
            themeName: theme.name,
            themeSlug: theme.slug || createSlug(theme.name),
            count,
            percentage: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
          };
        })
        .sort((a, b2) => b2.count - a.count || a.themeName.localeCompare(b2.themeName, "fr"));

      return {
        id: record.id,
        name: b.name,
        slug: b.slug,
        href: `/film/${b.slug}`,
        kind: "film" as const,
        accentColor,
        imageUrl,
        isParentGroup: false,
        includedFranchiseIds: [],
        childFranchises: [],
        totalCount,
        collectionCount: b.collectionCount,
        wishlistCount: b.wishlistCount,
        exposedCount: b.exposedCount,
        incompleteCount: b.incompleteCount,
        exposedPercentage:
          totalCount > 0 ? Math.round((b.exposedCount / totalCount) * 100) : 0,
        themesPresent,
      };
    })
    .sort((a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name, "fr"));
}

export function buildUniverseCatalog(params: {
  toys: Toy[];
  themes: Theme[];
  franchises: UniverseRecord[];
  groupingMode: UniverseGroupingMode;
  customizations?: UniverseCustomizationsMap;
  customProfilesById?: Map<string, ThemeProfile>;
}): {
  universes: UniverseCatalogItem[];
  themesWithoutUniverse: ThemeWithoutUniverseItem[];
} {
  const {
    toys,
    themes,
    franchises,
    groupingMode,
    customizations,
    customProfilesById,
  } = params;

  const themeById = new Map(themes.map((t) => [t.id, t]));
  const franchiseById = new Map(franchises.map((f) => [f.id, f]));

  type Bucket = {
    record: UniverseRecord;
    toyIds: Set<string>;
    collectionCount: number;
    wishlistCount: number;
    exposedCount: number;
    incompleteCount: number;
    themeCounts: Map<string, number>;
    childCounts: Map<string, number>;
    includedIds: Set<string>;
  };

  const buckets = new Map<string, Bucket>();
  const themeWithoutCount = new Map<string, number>();
  const themeTotalCount = new Map<string, number>();

  for (const toy of toys) {
    const theme = themeById.get(toy.theme_id);
    if (!theme) continue;
    themeTotalCount.set(theme.id, (themeTotalCount.get(theme.id) ?? 0) + 1);

    const rawFranchiseIds = (toy.franchise_ids ?? []).filter((id) =>
      franchiseById.has(id)
    );

    if (rawFranchiseIds.length === 0) {
      themeWithoutCount.set(
        theme.id,
        (themeWithoutCount.get(theme.id) ?? 0) + 1
      );
      continue;
    }

    const themeName = theme.name || "";
    const profile = resolveThemeProfileForCheck(
      themeName,
      theme.profile_id,
      customProfilesById
    );
    const isIncomplete =
      getMissingImportantFields(toy, themeName, profile).length > 0;

    // Éviter de compter deux fois le même jouet dans le même bucket parent
    const targetRecordsForToy = new Map<string, { target: UniverseRecord; childId?: string }>();

    for (const fid of rawFranchiseIds) {
      const f = franchiseById.get(fid);
      if (!f) continue;

      if (groupingMode === "license_group") {
        const root = getRootFranchise(fid, franchiseById) ?? f;
        targetRecordsForToy.set(root.id, {
          target: root,
          childId: root.id !== f.id ? f.id : undefined,
        });
      } else if (
        f.parent_franchise_id &&
        !isAncestorInSet(fid, rawFranchiseIds, franchiseById)
      ) {
        targetRecordsForToy.set(f.id, { target: f });
      }
    }

    for (const { target, childId } of targetRecordsForToy.values()) {
      let bucket = buckets.get(target.id);
      if (!bucket) {
        bucket = {
          record: target,
          toyIds: new Set(),
          collectionCount: 0,
          wishlistCount: 0,
          exposedCount: 0,
          incompleteCount: 0,
          themeCounts: new Map(),
          childCounts: new Map(),
          includedIds: new Set([target.id]),
        };
        buckets.set(target.id, bucket);
      }

      if (childId) {
        bucket.includedIds.add(childId);
        bucket.childCounts.set(childId, (bucket.childCounts.get(childId) ?? 0) + 1);
      }

      if (!bucket.toyIds.has(toy.id)) {
        bucket.toyIds.add(toy.id);
        if (toy.is_soon) bucket.wishlistCount += 1;
        else bucket.collectionCount += 1;
        if (toy.is_exposed) bucket.exposedCount += 1;
        if (isIncomplete) bucket.incompleteCount += 1;
        bucket.themeCounts.set(
          theme.id,
          (bucket.themeCounts.get(theme.id) ?? 0) + 1
        );
      }
    }
  }

  const universes: UniverseCatalogItem[] = Array.from(buckets.values())
    .map((b) => {
      const totalCount = b.toyIds.size;
      const { accentColor, imageUrl } = resolveUniverseStyle(
        b.record,
        customizations
      );

      const themesPresent = Array.from(b.themeCounts.entries())
        .map(([themeId, count]) => {
          const theme = themeById.get(themeId)!;
          return {
            themeId,
            themeName: theme.name,
            themeSlug: theme.slug || createSlug(theme.name),
            count,
            percentage: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
          };
        })
        .sort((a, b) => b.count - a.count || a.themeName.localeCompare(b.themeName, "fr"));

      const childFranchises = Array.from(b.childCounts.entries())
        .map(([fid, count]) => {
          const f = franchiseById.get(fid)!;
          return { id: f.id, name: f.name, slug: f.slug, count };
        })
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));

      const isParentGroup =
        groupingMode === "license_group" && childFranchises.length > 0;
      const slug = b.record.slug || createSlug(b.record.name);
      return {
        id: b.record.id,
        name: b.record.name,
        slug,
        href: `/univers/${slug}`,
        kind: isParentGroup ? ("universe" as const) : ("franchise" as const),
        accentColor,
        imageUrl,
        isParentGroup,
        includedFranchiseIds: Array.from(b.includedIds),
        childFranchises,
        totalCount,
        collectionCount: b.collectionCount,
        wishlistCount: b.wishlistCount,
        exposedCount: b.exposedCount,
        incompleteCount: b.incompleteCount,
        exposedPercentage:
          totalCount > 0 ? Math.round((b.exposedCount / totalCount) * 100) : 0,
        themesPresent,
      };
    })
    .sort((a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name, "fr"));

  const finalUniverses =
    groupingMode === "series_group"
      ? buildSeriesBuckets({
          toys,
          themeById,
          customizations,
          customProfilesById,
        })
      : universes;

  const themesWithoutUniverse: ThemeWithoutUniverseItem[] = themes
    .filter((theme) => {
      const withoutCount = themeWithoutCount.get(theme.id) ?? 0;
      const total = themeTotalCount.get(theme.id) ?? 0;
      return withoutCount > 0 || total === 0;
    })
    .map((theme) => ({
      id: theme.id,
      name: theme.name,
      slug: theme.slug || createSlug(theme.name),
      image_url: theme.image_url,
      withoutUniverseCount: themeWithoutCount.get(theme.id) ?? 0,
      totalCount: themeTotalCount.get(theme.id) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.withoutUniverseCount - a.withoutUniverseCount ||
        a.name.localeCompare(b.name, "fr")
    );

  return { universes: finalUniverses, themesWithoutUniverse };
}

export function getUniverseIncludedIds(
  franchise: UniverseRecord,
  allFranchises: UniverseRecord[],
  _groupingMode?: UniverseGroupingMode
): string[] {
  void _groupingMode;
  const ids = new Set<string>([franchise.id]);
  const queue = [franchise.id];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const f of allFranchises) {
      if (f.parent_franchise_id === curr && !ids.has(f.id)) {
        ids.add(f.id);
        queue.push(f.id);
      }
    }
  }
  return Array.from(ids);
}
