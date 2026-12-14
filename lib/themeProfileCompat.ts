/**
 * lib/themeProfileCompat.ts
 *
 * Couche de compatibilité entre les profils "legacy" codés en dur
 * et les profils en base de données (ThemeProfileDB).
 *
 * Permet à ToyForm/ThemeForm de fonctionner avec les deux formats
 * pendant la période de transition.
 */

import type { ThemeProfile, FieldKey } from "@/lib/themeProfile";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";

const VALID_FIELD_KEYS = new Set<string>([
  "numero",
  "nb_pieces",
  "subcategory",
  "franchise",
  "characters",
  "studio",
  "taille",
  "location",
]);

function filterFields(fields: string[] | null | undefined): FieldKey[] {
  return (fields ?? []).filter((f): f is FieldKey => VALID_FIELD_KEYS.has(f));
}

function filterFieldRecord(
  record: Record<string, string> | null | undefined
): Partial<Record<FieldKey, string>> {
  const out: Partial<Record<FieldKey, string>> = {};
  for (const [k, v] of Object.entries(record ?? {})) {
    if (VALID_FIELD_KEYS.has(k)) {
      out[k as FieldKey] = v;
    }
  }
  return out;
}

/**
 * Convertit un ThemeProfileDB (base de données) vers le format ThemeProfile
 * utilisé par ToyForm et useToyForm.
 * Filtre les clés obsolètes (ex. "license") pouvant encore exister dans les profils en base.
 */
export function dbProfileToThemeProfile(db: ThemeProfileDB): ThemeProfile {
  return {
    id:                  db.id,
    label:               db.label,
    emoji:               db.emoji,
    primaryFields:       filterFields(db.primary_fields),
    detailsFirstFields:  filterFields(db.details_first_fields),
    hiddenFields:        filterFields(db.hidden_fields),
    fieldLabels:         filterFieldRecord(db.field_labels),
    fieldPlaceholders:   filterFieldRecord(db.field_placeholders),
    suggestedCategoryNames: db.suggested_category_names ?? [],
    hint:                db.hint ?? undefined,
    autoOpenDetails:     db.auto_open_details,
  };
}

/**
 * Convertit un ThemeProfile (legacy) vers le format ThemeProfileDB
 * (pour le script de migration des données).
 */
export function themeProfileToDbInput(
  p: ThemeProfile,
  userId: string
): Omit<ThemeProfileDB, "id" | "created_at" | "updated_at"> {
  return {
    user_id:               userId,
    label:                 p.label,
    emoji:                 p.emoji ?? "",
    primary_fields:        p.primaryFields,
    details_first_fields:  p.detailsFirstFields,
    hidden_fields:         p.hiddenFields,
    field_labels:          (p.fieldLabels ?? {}) as Record<string, string>,
    field_placeholders:    (p.fieldPlaceholders ?? {}) as Record<string, string>,
    suggested_category_names: p.suggestedCategoryNames ?? [],
    hint:                  p.hint ?? null,
    auto_open_details:     p.autoOpenDetails,
    custom_fields_definition: p.custom_fields_definition ?? [],
  };
}
