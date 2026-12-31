import type { Toy, Theme } from "@/types/theme";
import type { ThemeProfile } from "@/lib/themeProfile";
import {
  getMissingImportantFields,
  resolveThemeProfileForCheck,
} from "@/utils/toyCompleteness";

export type {
  DetailedProfileStats,
  FranchiseBreakdownRow,
  RankedStatRow,
  ReferentialLookupItem,
  ThemeBreakdownRow,
  YearlyStatRow,
} from "./detailedStatsCalculator";
export { calculateDetailedStats } from "./detailedStatsCalculator";

export function calculateProfileStats(
  toys: Toy[],
  themes: Theme[],
  customProfilesById?: Map<string, ThemeProfile>
) {
  const themeMap = new Map(themes.map((t) => [t.id, t.name]));
  const themeObjMap = new Map(themes.map((t) => [t.id, t]));

  const totalToys = toys.length;
  const wishlistCount = toys.filter((t) => t.is_soon).length;
  const exposedCount = toys.filter((t) => t.is_exposed).length;
  const exposedPercentage =
    totalToys > 0 ? Math.round((exposedCount / totalToys) * 100) : 0;
  const totalPieces = toys.reduce((acc, t) => acc + (t.nb_pieces || 0), 0);

  const getTop = (key: keyof Toy | "theme_id", map?: Map<string, string>) => {
    const counts: Record<string, number> = {};
    toys.forEach((t) => {
      const rawVal =
        key === "theme_id"
          ? map?.get(t.theme_id) || "Inconnu"
          : t[key as keyof Toy];

      const val = String(rawVal || "");
      if (val && val !== "null") counts[val] = (counts[val] || 0) + 1;
    });
    const entry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return { name: entry?.[0] || "Aucun", count: entry?.[1] || 0 };
  };

  const topTheme = getTop("theme_id", themeMap).name;
  const favoriteBrand = getTop("studio");
  const topCategory = getTop("categorie").name;

  const sortedToys = [...toys].sort(
    (a, b) =>
      new Date(b.created_at || 0).getTime() -
      new Date(a.created_at || 0).getTime()
  );
  const lastToy = sortedToys[0];

  const releaseYears = toys
    .map((t) => t.release_date)
    .filter((d): d is number => typeof d === "number" && d > 1900);
  const oldestYear = releaseYears.length ? Math.min(...releaseYears) : null;
  const currentYear = new Date().getFullYear();
  const recentAdditions = toys.filter(
    (t) => t.created_at && new Date(t.created_at).getFullYear() === currentYear
  ).length;

  const distinctFranchises = new Set<string>();
  const distinctStudios = new Set<string>();
  let completeCount = 0;

  for (const toy of toys) {
    for (const fid of toy.franchise_ids ?? []) {
      if (fid) distinctFranchises.add(fid);
    }
    if ((toy.studio_ids ?? []).length > 0) {
      for (const sid of toy.studio_ids ?? []) {
        if (sid) distinctStudios.add(sid);
      }
    } else if (toy.studio?.trim()) {
      distinctStudios.add(toy.studio.trim().toLowerCase());
    }
    const th = themeObjMap.get(toy.theme_id);
    const themeName = th?.name || "";
    const profile = resolveThemeProfileForCheck(
      themeName,
      th?.profile_id,
      customProfilesById
    );
    if (getMissingImportantFields(toy, themeName, profile).length === 0) {
      completeCount += 1;
    }
  }

  return {
    totalToys,
    wishlistCount,
    exposedCount,
    exposedPercentage,
    totalPieces,
    topTheme,
    topCategory,
    favoriteBrand,
    lastToy: {
      name: lastToy?.nom || "-",
      theme: lastToy ? themeMap.get(lastToy.theme_id) || "" : "",
    },
    oldestYear,
    recentAdditions,
    themesCount: themes.length,
    franchisesCount: distinctFranchises.size,
    studiosCount: distinctStudios.size,
    completionRate:
      totalToys > 0 ? Math.round((completeCount / totalToys) * 100) : 0,
  };
}
