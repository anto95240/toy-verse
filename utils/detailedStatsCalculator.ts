import type { Toy, Theme } from "@/types/theme";
import type { ThemeProfile } from "@/lib/themeProfile";
import { createSlug } from "@/utils/slugUtils";
import {
  getMissingImportantFields,
  resolveThemeProfileForCheck,
} from "@/utils/toyCompleteness";

export interface ReferentialLookupItem {
  id: string;
  name: string;
  slug?: string;
}

export interface YearlyStatRow {
  year: string;
  total: number;
  collection: number;
  wishlist: number;
  byTheme: Record<string, number>;
}

export interface ThemeBreakdownRow {
  id: string;
  name: string;
  slug: string;
  total: number;
  collection: number;
  wishlist: number;
  exposed: number;
  pieces: number;
  percentage: number;
}

export interface FranchiseBreakdownRow {
  id: string;
  name: string;
  slug: string;
  total: number;
  exposed: number;
  percentage: number;
}

export interface RankedStatRow {
  name: string;
  count: number;
  percentage: number;
}

export interface DetailedProfileStats {
  summary: {
    totalToys: number;
    collectionCount: number;
    wishlistCount: number;
    exposedCount: number;
    exposedPercentage: number;
    totalPieces: number;
    themesCount: number;
    activeThemesCount: number;
    franchisesCount: number;
    studiosCount: number;
    categoriesCount: number;
    charactersCount: number;
    locationsCount: number;
    completeCount: number;
    incompleteCount: number;
    missingPhotoCount: number;
    completionRate: number;
    oldestYear: number | null;
    newestYear: number | null;
    recentAdditions: number;
  };
  toysByAddedYear: YearlyStatRow[];
  toysByReleaseYear: YearlyStatRow[];
  themeStats: ThemeBreakdownRow[];
  franchiseStats: FranchiseBreakdownRow[];
  studioStats: RankedStatRow[];
  categoryStats: RankedStatRow[];
  characterStats: RankedStatRow[];
  locationStats: RankedStatRow[];
  giftOccasionStats: {
    noel: number;
    anniversaire: number;
    avent: number;
  };
}

function addYearEntry(
  map: Map<string, YearlyStatRow>,
  yearKey: string,
  themeId: string,
  isSoon: boolean
) {
  let row = map.get(yearKey);
  if (!row) {
    row = { year: yearKey, total: 0, collection: 0, wishlist: 0, byTheme: {} };
    map.set(yearKey, row);
  }
  row.total += 1;
  if (isSoon) row.wishlist += 1;
  else row.collection += 1;
  row.byTheme[themeId] = (row.byTheme[themeId] ?? 0) + 1;
}

export function calculateDetailedStats(params: {
  toys: Toy[];
  themes: Theme[];
  franchises: ReferentialLookupItem[];
  studios: ReferentialLookupItem[];
  categories: ReferentialLookupItem[];
  characters: ReferentialLookupItem[];
  locations: ReferentialLookupItem[];
  customProfilesById?: Map<string, ThemeProfile>;
  scope?: "all" | "collection" | "wishlist";
}): DetailedProfileStats {
  const {
    toys: allToys,
    themes,
    franchises,
    studios,
    categories,
    characters,
    locations,
    customProfilesById,
    scope = "all",
  } = params;

  const toys =
    scope === "collection"
      ? allToys.filter((t) => !t.is_soon)
      : scope === "wishlist"
        ? allToys.filter((t) => t.is_soon)
        : allToys;

  const themeById = new Map(themes.map((t) => [t.id, t]));
  const franchiseById = new Map(franchises.map((f) => [f.id, f]));
  const studioById = new Map(studios.map((s) => [s.id, s]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const characterById = new Map(characters.map((c) => [c.id, c]));
  const locationById = new Map(locations.map((l) => [l.id, l]));

  const totalToys = toys.length;
  const wishlistCount = toys.filter((t) => t.is_soon).length;
  const collectionCount = totalToys - wishlistCount;
  const exposedCount = toys.filter((t) => t.is_exposed).length;
  const exposedPercentage =
    totalToys > 0 ? Math.round((exposedCount / totalToys) * 100) : 0;
  const totalPieces = toys.reduce((acc, t) => acc + (t.nb_pieces || 0), 0);

  let completeCount = 0;
  let incompleteCount = 0;
  let missingPhotoCount = 0;

  const addedYearBuckets = new Map<string, YearlyStatRow>();
  const releaseYearBuckets = new Map<string, YearlyStatRow>();
  const themeBuckets = new Map<string, ThemeBreakdownRow>();
  const franchiseBuckets = new Map<string, FranchiseBreakdownRow>();
  const studioCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const characterCounts = new Map<string, number>();
  const locationCounts = new Map<string, number>();

  for (const theme of themes) {
    themeBuckets.set(theme.id, {
      id: theme.id,
      name: theme.name,
      slug: theme.slug || createSlug(theme.name),
      total: 0,
      collection: 0,
      wishlist: 0,
      exposed: 0,
      pieces: 0,
      percentage: 0,
    });
  }

  const releaseYears: number[] = [];
  const currentYear = new Date().getFullYear();
  let recentAdditions = 0;
  const giftOccasionStats = { noel: 0, anniversaire: 0, avent: 0 };

  for (const toy of toys) {
    const theme = themeById.get(toy.theme_id);
    const themeName = theme?.name || "Inconnu";

    if (!toy.photo_url?.trim()) missingPhotoCount += 1;
    const profile = resolveThemeProfileForCheck(
      themeName,
      theme?.profile_id,
      customProfilesById
    );
    if (getMissingImportantFields(toy, themeName, profile).length === 0) {
      completeCount += 1;
    } else {
      incompleteCount += 1;
    }

    const tBucket = themeBuckets.get(toy.theme_id);
    if (tBucket) {
      tBucket.total += 1;
      if (toy.is_soon) tBucket.wishlist += 1;
      else tBucket.collection += 1;
      if (toy.is_exposed) tBucket.exposed += 1;
      tBucket.pieces += toy.nb_pieces || 0;
    }

    if (toy.created_at) {
      const addedDate = new Date(toy.created_at);
      if (Number.isFinite(addedDate.getTime())) {
        const y = addedDate.getFullYear();
        if (y === currentYear) recentAdditions += 1;
        addYearEntry(addedYearBuckets, String(y), toy.theme_id, toy.is_soon);
      }
    }

    if (typeof toy.release_date === "number" && toy.release_date > 1900) {
      releaseYears.push(toy.release_date);
      addYearEntry(
        releaseYearBuckets,
        String(toy.release_date),
        toy.theme_id,
        toy.is_soon
      );
    }

    if (toy.gift_occasion === "noel") giftOccasionStats.noel += 1;
    else if (toy.gift_occasion === "anniversaire") giftOccasionStats.anniversaire += 1;
    else if (toy.gift_occasion === "avent") giftOccasionStats.avent += 1;

    for (const fid of new Set(toy.franchise_ids ?? [])) {
      const f = franchiseById.get(fid);
      if (!f) continue;
      let fb = franchiseBuckets.get(f.id);
      if (!fb) {
        fb = {
          id: f.id,
          name: f.name,
          slug: f.slug || createSlug(f.name),
          total: 0,
          exposed: 0,
          percentage: 0,
        };
        franchiseBuckets.set(f.id, fb);
      }
      fb.total += 1;
      if (toy.is_exposed) fb.exposed += 1;
    }

    const stuIds = (toy.studio_ids ?? []).filter((id) => studioById.has(id));
    if (stuIds.length > 0) {
      for (const sid of new Set(stuIds)) {
        const name = studioById.get(sid)!.name;
        studioCounts.set(name, (studioCounts.get(name) ?? 0) + 1);
      }
    } else if (toy.studio?.trim()) {
      const sName = toy.studio.trim();
      studioCounts.set(sName, (studioCounts.get(sName) ?? 0) + 1);
    }

    const catIds = (toy.category_ids ?? []).filter((id) => categoryById.has(id));
    if (catIds.length > 0) {
      const rootCat = categoryById.get(catIds[0])!;
      categoryCounts.set(rootCat.name, (categoryCounts.get(rootCat.name) ?? 0) + 1);
    } else if (toy.categorie?.trim()) {
      const cName = toy.categorie.trim();
      categoryCounts.set(cName, (categoryCounts.get(cName) ?? 0) + 1);
    }

    for (const cid of new Set(toy.character_ids ?? [])) {
      const ch = characterById.get(cid);
      if (ch) characterCounts.set(ch.name, (characterCounts.get(ch.name) ?? 0) + 1);
    }

    for (const lid of new Set(toy.location_ids ?? [])) {
      const loc = locationById.get(lid);
      if (loc) locationCounts.set(loc.name, (locationCounts.get(loc.name) ?? 0) + 1);
    }
  }

  const toRanked = (counts: Map<string, number>): RankedStatRow[] =>
    Array.from(counts.entries())
      .map(([name, count]) => ({
        name,
        count,
        percentage: totalToys > 0 ? Math.round((count / totalToys) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));

  const themeStats = Array.from(themeBuckets.values())
    .map((row) => ({
      ...row,
      percentage: totalToys > 0 ? Math.round((row.total / totalToys) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "fr"));

  const franchiseStats = Array.from(franchiseBuckets.values())
    .map((row) => ({
      ...row,
      percentage: totalToys > 0 ? Math.round((row.total / totalToys) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "fr"));

  return {
    summary: {
      totalToys,
      collectionCount,
      wishlistCount,
      exposedCount,
      exposedPercentage,
      totalPieces,
      themesCount: themes.length,
      activeThemesCount: themeStats.filter((t) => t.total > 0).length,
      franchisesCount: franchiseStats.length,
      studiosCount: studioCounts.size,
      categoriesCount: categoryCounts.size,
      charactersCount: characterCounts.size,
      locationsCount: locationCounts.size,
      completeCount,
      incompleteCount,
      missingPhotoCount,
      completionRate:
        totalToys > 0 ? Math.round((completeCount / totalToys) * 100) : 0,
      oldestYear: releaseYears.length ? Math.min(...releaseYears) : null,
      newestYear: releaseYears.length ? Math.max(...releaseYears) : null,
      recentAdditions,
    },
    toysByAddedYear: Array.from(addedYearBuckets.values()).sort(
      (a, b) => Number(a.year) - Number(b.year)
    ),
    toysByReleaseYear: Array.from(releaseYearBuckets.values()).sort(
      (a, b) => Number(a.year) - Number(b.year)
    ),
    themeStats,
    franchiseStats,
    studioStats: toRanked(studioCounts),
    categoryStats: toRanked(categoryCounts),
    characterStats: toRanked(characterCounts),
    locationStats: toRanked(locationCounts),
    giftOccasionStats,
  };
}
