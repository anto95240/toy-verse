export type HomeViewMode = "themes" | "universes";

export type UniverseGroupingMode = "franchise_first" | "license_group" | "series_group";

export interface UniverseRecord {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  parent_franchise_id?: string | null;
  aliases?: string[];
  active?: boolean;
  accent_color?: string | null;
  image_url?: string | null;
}

export interface UniverseThemeBreakdown {
  themeId: string;
  themeName: string;
  themeSlug: string;
  count: number;
  percentage: number;
}

export interface UniverseCatalogItem {
  id: string;
  name: string;
  slug: string;
  href?: string;
  kind?: "franchise" | "universe" | "film";
  accentColor: string;
  imageUrl: string | null;
  isParentGroup: boolean;
  includedFranchiseIds: string[];
  childFranchises: Array<{ id: string; name: string; slug: string; count: number }>;
  totalCount: number;
  collectionCount: number;
  wishlistCount: number;
  exposedCount: number;
  incompleteCount: number;
  exposedPercentage: number;
  themesPresent: UniverseThemeBreakdown[];
}

export interface ThemeWithoutUniverseItem {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  withoutUniverseCount: number;
  totalCount: number;
}

export interface PinnedShortcut {
  id: string;
  label: string;
  href: string;
  kind: "universe" | "universe_theme" | "theme" | "global";
  accentColor?: string;
  subtitle?: string;
  universeSlug?: string;
  themeSlug?: string;
}

export interface UniverseCustomization {
  accentColor?: string | null;
  imageUrl?: string | null;
}

export type UniverseCustomizationsMap = Record<string, UniverseCustomization>;

export interface UserHomePreferences {
  homeViewMode: HomeViewMode;
  universeGroupingMode: UniverseGroupingMode;
  pinnedShortcuts: PinnedShortcut[];
  universeCustomizations: UniverseCustomizationsMap;
}
