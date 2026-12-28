import type { Toy } from "@/types/theme";
import {
  ALL_PROFILES,
  applyManufacturerProfile,
  getFieldLabel,
  getThemeProfile,
  releaseYearLabel,
  type FieldKey,
  type ThemeProfile,
} from "@/lib/themeProfile";
import { isAddedWithinDays, type RecentDays } from "@/utils/recentToys";

export const NEW_TAB_SCOPES = ["all", "recent", "incomplete"] as const;
export type NewTabScope = (typeof NEW_TAB_SCOPES)[number];
export const DEFAULT_NEW_SCOPE: NewTabScope = "all";

export function parseNewScope(value: string | null | undefined): NewTabScope {
  if (value === "recent" || value === "incomplete") return value;
  return DEFAULT_NEW_SCOPE;
}

export function resolveThemeProfileForCheck(
  themeName: string,
  profileId?: string | null,
  customProfilesById?: Map<string, ThemeProfile>
): ThemeProfile {
  const base = profileId
    ? customProfilesById?.get(profileId) ||
    ALL_PROFILES.find((p) => p.id === profileId) ||
    getThemeProfile(themeName)
    : getThemeProfile(themeName);

  return applyManufacturerProfile(base, themeName);
}

function isFieldFilled(toy: Toy, key: FieldKey): boolean {
  switch (key) {
    case "numero":
      return Boolean(toy.numero && String(toy.numero).trim());
    case "nb_pieces":
      return toy.nb_pieces != null && Number.isFinite(Number(toy.nb_pieces));
    case "subcategory":
      return (toy.category_ids?.filter(Boolean).length ?? 0) > 1;
    case "studio":
      return Boolean(
        (toy.studio_ids?.filter(Boolean).length ?? 0) > 0 || toy.studio?.trim()
      );
    case "franchise":
      return (toy.franchise_ids?.filter(Boolean).length ?? 0) > 0;
    case "series":
      return Boolean(
        toy.custom_fields_values?.series &&
          String(toy.custom_fields_values.series).trim()
      );
    case "characters":
      return (toy.character_ids?.filter(Boolean).length ?? 0) > 0;
    case "location":
      return (toy.location_ids?.filter(Boolean).length ?? 0) > 0;
    case "taille":
      return Boolean(toy.taille && String(toy.taille).trim());
    default:
      return true;
  }
}

const DEFAULT_LABELS: Record<FieldKey, string> = {
  numero: "Numéro",
  nb_pieces: "Pièces",
  subcategory: "Sous-catégorie",
  franchise: "Franchise",
  series: "Film / Série",
  characters: "Personnage(s)",
  studio: "Studio",
  taille: "Taille",
  location: "Lieu",
};

const OPTIONAL_PRIMARY_FIELDS = new Set<FieldKey>([
  "franchise",
  "series",
  "characters",
  "subcategory",
]);

function isPlusPlusTheme(themeName: string): boolean {
  const normalized = themeName
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  return /\bplus[\s-]*plus\b/i.test(normalized);
}

/**
 * Retourne la liste des champs importants manquants pour un jouet
 * selon le profil dynamique du thème :
 * - Toujours : Nom, Photo, Catégorie, Année (de sortie)
 * - Si null en base : Exposé, Prochainement
 * - Dynamiques (selon `primaryFields` et hors `hiddenFields`) :
 *   nb_pieces, numero (hors thème Plus Plus), studio, location, taille
 *   (franchise, personnage et sous-catégorie restent optionnels).
 */
export function getMissingImportantFields(
  toy: Toy,
  themeName: string,
  profile?: ThemeProfile
): string[] {
  const activeProfile = profile ?? resolveThemeProfileForCheck(themeName);
  const hidden = new Set<FieldKey>(activeProfile.hiddenFields);
  if (isPlusPlusTheme(themeName)) {
    hidden.add("numero");
  }
  const missing: string[] = [];

  if (!toy.nom?.trim()) {
    missing.push("Nom");
  }

  if (!toy.photo_url?.trim()) {
    missing.push("Photo");
  }

  const hasCategory =
    (toy.category_ids?.filter(Boolean).length ?? 0) > 0 ||
    Boolean(toy.categorie?.trim());
  if (!hasCategory) {
    missing.push("Catégorie");
  }

  for (const key of activeProfile.primaryFields) {
    if (hidden.has(key) || OPTIONAL_PRIMARY_FIELDS.has(key)) continue;
    if (!isFieldFilled(toy, key)) {
      missing.push(getFieldLabel(activeProfile, key) ?? DEFAULT_LABELS[key]);
    }
  }

  if (toy.release_date == null) {
    missing.push(releaseYearLabel(themeName));
  }

  if (toy.is_exposed == null) {
    missing.push("Exposé");
  }

  if (toy.is_soon == null) {
    missing.push("Prochainement");
  }

  return missing;
}

export function matchesNewTab(
  toy: Toy,
  options: {
    scope: NewTabScope;
    recentDays: RecentDays;
    missingFields: string[];
    nowMs?: number;
  }
): boolean {
  const isRecent = isAddedWithinDays(
    toy.created_at,
    options.recentDays,
    options.nowMs
  );
  const isIncomplete = options.missingFields.length > 0;

  if (options.scope === "recent") return isRecent;
  if (options.scope === "incomplete") return isIncomplete;
  return isRecent || isIncomplete;
}
