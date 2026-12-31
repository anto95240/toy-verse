"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPen, faEye, faHeart, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import Modal from "@/components/ui/Modal";
import type { Toy } from "@/types/theme";
import type { QuickToggleField } from "@/hooks/toys/useQuickToyUpdate";
import { buildExploreUrl } from "@/utils/toyExplore";
import { createSlug } from "@/utils/slugUtils";
import {
  applyManufacturerProfile,
  getThemeProfile,
  getFieldLabel,
  themeHasOccasionYear,
  releaseYearLabel,
  giftOccasionLabel,
  formatReleaseYear,
  type FieldKey,
  type ThemeProfile,
} from "@/lib/themeProfile";

type DisplayKey = FieldKey | "category" | "release_year" | "gift_year";

interface DetailRow {
  key: DisplayKey;
  label: string;
  value: string;
  links?: Array<{ text: string; href: string }>;
}

interface ToyDetailsModalProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toy: any;
  isOpen: boolean;
  onClose: () => void;
  themeName?: string | null;
  themeProfileId?: string | null;
  onEdit?: (toy: Toy) => void;
  onToggleToyField?: (toy: Toy, field: QuickToggleField) => void;
  isUpdating?: boolean;
  missingFields?: string[];
}

function resolveProfile(themeName?: string | null): ThemeProfile {
  const name = themeName || "";
  return applyManufacturerProfile(getThemeProfile(name), name);
}

/**
 * Essentiels = catégorie + primaryFields + année (toujours importante).
 * Plus de détails = detailsFirst + autres champs non masqués avec valeur.
 * Le bouton n'apparaît que s'il y a vraiment des champs secondaires.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildRows(toy: any, profile: ThemeProfile, themeName: string): { primary: DetailRow[]; secondary: DetailRow[] } {
  const v2 = toy.v2_data;
  const catItem = v2?.category_ids?.[0];
  const subItem = v2?.category_ids?.[1];
  const stuItem = v2?.studio_ids?.[0];
  const fraItems = (v2?.franchise_ids ?? []).filter(
    (f: { id?: string; name?: string; slug?: string }) => f?.name
  );
  const charItems = (v2?.character_ids ?? []).filter((c: { id?: string; name?: string }) => c?.name);
  const locItem = v2?.location_ids?.[0];

  const category = catItem?.name || toy.categorie || null;
  const subcategory = subItem?.name || null;
  const studio = stuItem?.name || toy.studio || null;
  const franchises = fraItems.map((f: { name: string }) => f.name);
  const series = toy.custom_fields_values?.series
    ? String(toy.custom_fields_values.series).trim() || null
    : null;
  const characters = charItems.map((c: { name: string }) => c.name);
  const location = locItem?.name || null;

  const linksByKey: Partial<Record<DisplayKey, Array<{ text: string; href: string }>>> = {
    ...(category ? { category: [{ text: category, href: buildExploreUrl("category", catItem?.id || category, category) }] } : {}),
    ...(subcategory ? { subcategory: [{ text: subcategory, href: buildExploreUrl("category", subItem?.id || subcategory, subcategory) }] } : {}),
    ...(studio ? { studio: [{ text: studio, href: buildExploreUrl("studio", stuItem?.id || studio, studio) }] } : {}),
    ...(fraItems.length > 0
      ? {
          franchise: fraItems.map((f: { id?: string; name: string; slug?: string }) => ({
            text: f.name,
            href: `/univers/${f.slug || createSlug(f.name)}`,
          })),
        }
      : {}),
    ...(charItems.length > 0
      ? {
          characters: charItems.map((c: { id?: string; name: string }) => ({
            text: c.name,
            href: buildExploreUrl("character", c.id || c.name, c.name),
          })),
        }
      : {}),
    ...(location ? { location: [{ text: location, href: buildExploreUrl("location", locItem?.id || location, location) }] } : {}),
  };
  const year = formatReleaseYear(toy.release_date || toy.metadata?.release_date || null);
  const giftYear = formatReleaseYear(toy.gift_year || toy.metadata?.gift_year || null);
  const occasionLabel = giftOccasionLabel(toy.gift_occasion || toy.metadata?.gift_occasion);
  const splitYears = themeHasOccasionYear(themeName);

  const valueByKey: Partial<Record<DisplayKey, string | null>> = {
    category,
    subcategory,
    studio,
    franchise: franchises.length > 0 ? franchises.join(", ") : null,
    series,
    characters: characters.length > 0 ? characters.join(", ") : null,
    location,
    numero: toy.numero ? String(toy.numero) : toy.metadata?.numero ? String(toy.metadata.numero) : null,
    nb_pieces:
      toy.nb_pieces != null
        ? `${toy.nb_pieces} pièces`
        : toy.metadata?.nb_pieces != null
          ? `${toy.metadata.nb_pieces} pièces`
          : null,
    taille: toy.taille || toy.metadata?.taille || null,
    release_year: year,
    gift_year: !splitYears
      ? null
      : giftYear
        ? giftYear
        : occasionLabel,
  };

  const defaultLabels: Record<DisplayKey, string> = {
    category: "Catégorie",
    subcategory: "Sous-catégorie",
    studio: "Studio",
    franchise: "Franchise",
    series: "Film / Série",
    characters: "Personnage(s)",
    location: "Lieu d'achat",
    numero: "Numéro",
    nb_pieces: "Pièces",
    taille: "Taille",
    release_year: splitYears ? "Année de sortie" : "Année",
    gift_year: "Occasion",
  };

  const labelFor = (key: DisplayKey): string => {
    if (key === "category") return "Catégorie";
    if (key === "release_year") return releaseYearLabel(themeName);
    if (key === "gift_year") return occasionLabel && giftYear ? occasionLabel : "Occasion";
    return getFieldLabel(profile, key) ?? defaultLabels[key];
  };

  const hidden = new Set<string>(profile.hiddenFields);

  // Ordre essentiels : catégorie → primaryFields → année
  const essentialOrder: DisplayKey[] = ["category"];
  for (const f of profile.primaryFields) {
    if (!essentialOrder.includes(f) && !hidden.has(f)) essentialOrder.push(f);
  }
  essentialOrder.push("release_year");
  if (splitYears) essentialOrder.push("gift_year");

  // Secondaires : detailsFirst puis le reste non essentiel / non masqué
  const secondaryOrder: DisplayKey[] = [];
  for (const f of profile.detailsFirstFields) {
    if (!essentialOrder.includes(f) && !hidden.has(f) && !secondaryOrder.includes(f)) {
      secondaryOrder.push(f);
    }
  }
  const rest: DisplayKey[] = [
    "subcategory",
    "studio",
    "franchise",
    "series",
    "characters",
    "location",
    "numero",
    "nb_pieces",
    "taille",
  ];
  for (const f of rest) {
    if (
      !essentialOrder.includes(f) &&
      !secondaryOrder.includes(f) &&
      !hidden.has(f)
    ) {
      secondaryOrder.push(f);
    }
  }

  const primary: DetailRow[] = [];
  const secondary: DetailRow[] = [];

  for (const key of essentialOrder) {
    const value = valueByKey[key];
    if (!value) continue;
    primary.push({ key, label: labelFor(key), value, links: linksByKey[key] });
  }

  for (const key of secondaryOrder) {
    const value = valueByKey[key];
    if (!value) continue;
    secondary.push({ key, label: labelFor(key), value, links: linksByKey[key] });
  }

  if (primary.length === 0 && secondary.length > 0) {
    return { primary: secondary, secondary: [] };
  }

  return { primary, secondary };
}

function Row({
  label,
  value,
  links,
  emphasize,
  onNavigate,
}: {
  label: string;
  value: string;
  links?: Array<{ text: string; href: string }>;
  emphasize?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-xs text-muted-foreground uppercase tracking-wider shrink-0 pt-0.5 w-28">
        {label}
      </span>
      <span
        className={`text-sm text-right ${
          emphasize ? "text-foreground font-semibold" : "text-foreground/90"
        }`}
      >
        {links && links.length > 0 ? (
          links.map((item, idx) => (
            <React.Fragment key={`${item.href}-${idx}`}>
              {idx > 0 && ", "}
              <Link
                href={item.href}
                onClick={onNavigate}
                className="text-primary hover:underline transition-colors"
              >
                {item.text}
              </Link>
            </React.Fragment>
          ))
        ) : (
          value
        )}
      </span>
    </div>
  );
}

export function ToyDetailsModal({
  toy,
  isOpen,
  onClose,
  themeName,
  onEdit,
  onToggleToyField,
  isUpdating = false,
  missingFields,
}: ToyDetailsModalProps) {
  const [showMore, setShowMore] = useState(false);

  const profile = useMemo(
    () => resolveProfile(themeName || toy?.theme_name || toy?.themeName),
    [themeName, toy]
  );

  const { primary, secondary } = useMemo(
    () =>
      toy
        ? buildRows(toy, profile, themeName || toy?.theme_name || toy?.themeName || "")
        : { primary: [], secondary: [] },
    [toy, profile, themeName]
  );

  const customEntries = useMemo(() => {
    if (!toy) return [];
    const raw = toy.custom_fields || toy.custom_fields_values;
    if (!raw || typeof raw !== "object") return [];
    return Object.entries(raw)
      .filter(([key, v]) => key !== "series" && v !== null && v !== undefined && v !== "")
      .map(([key, val]) => {
        const label = toy.customFieldsDef?.find((f: { id: string; label: string }) => f.id === key)?.label || key;
        return { label, value: String(val) };
      });
  }, [toy]);

  if (!toy) return null;

  // Bouton uniquement s'il reste des infos secondaires utiles
  const hasMore = secondary.length > 0 || customEntries.length > 0;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Détails du jouet">
      <div className="space-y-5">
        <div className="space-y-2">
          <h3 className="text-xl font-bold text-foreground">{toy.nom}</h3>
          {(toy.theme_name || toy.themeName) && (
            <span className="inline-block bg-secondary text-muted-foreground text-xs px-2.5 py-1 rounded-md border border-border">
              {toy.theme_name || toy.themeName}
            </span>
          )}
          {missingFields && missingFields.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs">
              <FontAwesomeIcon icon={faTriangleExclamation} className="text-[11px] shrink-0" />
              <span className="font-semibold">Champs importants manquants :</span>
              <span>{missingFields.join(", ")}</span>
            </div>
          )}
        </div>

        {primary.length > 0 && (
          <div className="rounded-xl border border-border bg-secondary/40 p-4 space-y-3">
            {primary.map((row) => (
              <Row
                key={row.key}
                label={row.label}
                value={row.value}
                links={row.links}
                onNavigate={onClose}
                emphasize
              />
            ))}
          </div>
        )}

        {hasMore && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-border text-muted-foreground hover:text-foreground text-sm transition-colors"
            >
              <span className={`transition-transform ${showMore ? "rotate-180" : ""}`}>▾</span>
              {showMore ? "Masquer les détails" : "Plus de détails"}
            </button>

            {showMore && (
              <div className="rounded-xl border border-border/60 bg-background/40 p-4 space-y-3">
                {secondary.map((row) => (
                  <Row
                    key={`${row.key}-${row.label}`}
                    label={row.label}
                    value={row.value}
                    links={row.links}
                    onNavigate={onClose}
                  />
                ))}
                {customEntries.map((entry) => (
                  <Row key={entry.label} label={entry.label} value={entry.value} />
                ))}
              </div>
            )}
          </div>
        )}

        {onToggleToyField ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => onToggleToyField(toy, "is_exposed")}
                aria-pressed={!!toy.is_exposed}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all disabled:opacity-60 ${
                  toy.is_exposed
                    ? "border-emerald-500/35 text-emerald-600 dark:text-emerald-400 bg-emerald-500/15"
                    : "border-border text-muted-foreground bg-secondary/40 hover:text-foreground"
                }`}
              >
                <FontAwesomeIcon icon={faEye} className="text-[11px]" />
                Exposé
              </button>
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => onToggleToyField(toy, "is_soon")}
                aria-pressed={!!toy.is_soon}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all disabled:opacity-60 ${
                  toy.is_soon
                    ? "border-pink-500/35 text-pink-600 dark:text-pink-400 bg-pink-500/15"
                    : "border-border text-muted-foreground bg-secondary/40 hover:text-foreground"
                }`}
              >
                <FontAwesomeIcon icon={faHeart} className="text-[11px]" />
                Wishlist
              </button>
            </div>

            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(toy);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                <FontAwesomeIcon icon={faPen} className="text-xs" />
                Modifier
              </button>
            )}
          </div>
        ) : (
          <>
            {(toy.is_exposed || toy.is_soon) && (
              <div className="flex flex-wrap gap-2">
                {toy.is_exposed && (
                  <span className="text-xs px-2.5 py-1 rounded-md border border-green-500/30 text-green-600 dark:text-green-400 bg-green-500/10">
                    Exposé
                  </span>
                )}
                {toy.is_soon && (
                  <span className="text-xs px-2.5 py-1 rounded-md border border-violet-500/30 text-violet-600 dark:text-violet-400 bg-violet-500/10">
                    Prochainement
                  </span>
                )}
              </div>
            )}
            {onEdit && (
              <div className="flex justify-end pt-2 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(toy);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
                >
                  <FontAwesomeIcon icon={faPen} className="text-xs" />
                  Modifier
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
