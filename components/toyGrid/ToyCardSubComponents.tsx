import React, { useMemo } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPen, faTrash } from "@fortawesome/free-solid-svg-icons";
import { buildExploreUrl, type ExploreEntityType } from "@/utils/toyExplore";
import { createSlug } from "@/utils/slugUtils";
import {
  applyManufacturerProfile,
  getThemeProfile,
  getFieldLabel,
  themeHasOccasionYear,
  giftOccasionLabel,
  formatReleaseYear,
  type FieldKey,
  type ThemeProfile,
} from "@/lib/themeProfile";

/**
 * Sub-components for ToyCard — aperçu adapté au profil du thème.
 */

export const NumberBadge = ({ n }: { n: string }) => (
  <div className="absolute top-3 left-3 z-30 bg-foreground text-background px-3 py-1.5 rounded-lg shadow-md font-title font-bold text-sm border border-background/20">
    #{n}
  </div>
);

type ToyLike = {
  studio?: string | null;
  categorie?: string | null;
  numero?: string | null;
  nb_pieces?: number | string | null;
  release_date?: string | number | null;
  gift_year?: string | number | null;
  gift_occasion?: string | null;
  taille?: string | number | null;
  theme_name?: string | null;
  custom_fields_values?: Record<string, unknown> | null;
  v2_data?: {
    category_ids?: { id: string; name: string }[];
    studio_ids?: { id: string; name: string }[];
    franchise_ids?: { id: string; name: string; slug?: string }[];
    character_ids?: { id: string; name: string }[];
    location_ids?: { id: string; name: string }[];
  };
};

function resolveToyFields(toy: ToyLike) {
  const v2 = toy.v2_data;
  const cat = v2?.category_ids?.[0];
  const sub = v2?.category_ids?.[1];
  const stu = v2?.studio_ids?.[0];
  const fras = (v2?.franchise_ids ?? []).filter((f) => f?.name);
  const loc = v2?.location_ids?.[0];
  const chars = (v2?.character_ids ?? []).filter((c) => c?.name);
  const rawSeries = toy.custom_fields_values?.series;
  const series = rawSeries ? String(rawSeries).trim() || null : null;

  return {
    category: cat?.name || toy.categorie || null,
    categoryId: cat?.id || toy.categorie || null,
    subcategory: sub?.name || null,
    subcategoryId: sub?.id || null,
    studio: stu?.name || toy.studio || null,
    studioId: stu?.id || toy.studio || null,
    franchiseItems: fras,
    series,
    characters: chars.map((c) => c.name),
    characterItems: chars,
    location: loc?.name || null,
    locationId: loc?.id || null,
    numero: toy.numero || null,
    nb_pieces: toy.nb_pieces ?? null,
    taille: toy.taille ?? null,
  };
}

function glanceKeys(profile: ThemeProfile): FieldKey[] {
  const keys: FieldKey[] = [];
  for (const f of [...profile.primaryFields, ...profile.detailsFirstFields]) {
    if (!keys.includes(f) && !profile.hiddenFields.includes(f)) keys.push(f);
  }
  // Fallback générique si profil vide
  if (keys.length === 0) {
    return (["studio", "subcategory", "franchise", "nb_pieces"] as FieldKey[]).filter(
      (f) => !profile.hiddenFields.includes(f)
    );
  }
  return keys;
}

/** Ligne principale : catégorie + champs glance du profil */
export const ToyCategories = ({
  toy,
  themeName,
}: {
  toy: ToyLike;
  themeName?: string | null;
}) => {
  const profile = useMemo(() => {
    const name = themeName || toy.theme_name || "";
    return applyManufacturerProfile(getThemeProfile(name), name);
  }, [themeName, toy.theme_name]);
  const fields = resolveToyFields(toy);
  const keys = glanceKeys(profile);

  const parts: {
    label?: string;
    text: string;
    strong?: boolean;
    links?: Array<{ text: string; href: string }>;
  }[] = [];

  const linkFor = (entity: ExploreEntityType, id: string | null, name: string) =>
    buildExploreUrl(entity, id || name, name);

  if (fields.category) {
    parts.push({
      text: fields.category,
      strong: true,
      links: [
        {
          text: fields.category,
          href: linkFor("category", fields.categoryId, fields.category),
        },
      ],
    });
  }

  for (const key of keys) {
    if (key === "subcategory" && fields.subcategory) {
      const subHref = linkFor("category", fields.subcategoryId, fields.subcategory);
      if (parts.length > 0 && parts[0].text === fields.category) {
        parts[0].text = `${fields.category} / ${fields.subcategory}`;
        parts[0].links = [
          ...(parts[0].links ?? []),
          { text: fields.subcategory, href: subHref },
        ];
      } else {
        parts.push({
          label: getFieldLabel(profile, "subcategory") || undefined,
          text: fields.subcategory,
          links: [{ text: fields.subcategory, href: subHref }],
        });
      }
    } else if (key === "studio" && fields.studio) {
      parts.push({
        text: fields.studio,
        strong: true,
        links: [
          {
            text: fields.studio,
            href: linkFor("studio", fields.studioId, fields.studio),
          },
        ],
      });
    } else if (key === "franchise" && fields.franchiseItems.length > 0) {
      parts.push({
        text: fields.franchiseItems.map((f) => f.name).join(", "),
        links: fields.franchiseItems.map((f) => ({
          text: f.name,
          href: `/univers/${f.slug || createSlug(f.name)}`,
        })),
      });
    } else if (key === "series" && fields.series) {
      parts.push({
        text: fields.series,
      });
    } else if (key === "characters" && fields.characterItems.length > 0) {
      const topChars = fields.characterItems.slice(0, 2);
      parts.push({
        text: topChars.map((c) => c.name).join(", "),
        links: topChars.map((c) => ({
          text: c.name,
          href: linkFor("character", c.id, c.name),
        })),
      });
    } else if (key === "location" && fields.location) {
      parts.push({
        label: getFieldLabel(profile, "location") || undefined,
        text: fields.location,
        strong: true,
        links: [
          {
            text: fields.location,
            href: linkFor("location", fields.locationId, fields.location),
          },
        ],
      });
    }
  }

  // Dédupliquer texts identiques
  const seen = new Set<string>();
  const unique = parts.filter((p) => {
    if (seen.has(p.text)) return false;
    seen.add(p.text);
    return true;
  });

  if (unique.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-x-2 gap-y-1 mb-3 sm:mb-4 items-center text-xs sm:text-sm">
      {unique.map((p, i) => (
        <span
          key={`${p.text}-${i}`}
          className={
            p.strong
              ? "font-semibold uppercase tracking-wide text-primary/80"
              : "text-muted-foreground/80"
          }
        >
          {i > 0 && <span className="text-muted-foreground/40 mr-2">·</span>}
          {p.label ? `${p.label} : ` : null}
          {p.links && p.links.length > 0 ? (
            p.links.map((l, idx) => (
              <React.Fragment key={`${l.href}-${idx}`}>
                {idx > 0 && (
                  <span className="opacity-60">
                    {p.links!.length === 2 && p.text.includes(" / ") ? " / " : ", "}
                  </span>
                )}
                <Link
                  href={l.href}
                  onClick={(e) => e.stopPropagation()}
                  className="hover:underline hover:text-primary transition-colors"
                >
                  {l.text}
                </Link>
              </React.Fragment>
            ))
          ) : (
            p.text
          )}
        </span>
      ))}
    </div>
  );
};

export const ToyTags = ({
  toy,
}: {
  toy: { is_exposed?: boolean | null; is_soon?: boolean | null };
}) => (
  <div className="flex gap-2">
    {toy.is_exposed && (
      <span
        className="text-[10px] uppercase font-bold bg-green-500/15 text-green-600 dark:text-green-400 px-2.5 py-1 rounded-full border border-green-500/20 sm:w-2.5 sm:h-2.5 sm:p-0 sm:bg-green-500 sm:border-0"
        title="Exposé"
      >
        <span className="sm:hidden">Exposé</span>
      </span>
    )}
    {toy.is_soon && (
      <span
        className="text-[10px] uppercase font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 px-2.5 py-1 rounded-full border border-purple-500/20 sm:w-2.5 sm:h-2.5 sm:p-0 sm:bg-purple-500 sm:border-0"
        title="Wishlist"
      >
        <span className="sm:hidden">Wishlist</span>
      </span>
    )}
  </div>
);

/** Specs secondaires selon le profil (pièces / année / taille / numéro si pas en badge) */
export const ToySpecs = ({
  toy,
  themeName,
  hideNumero = false,
}: {
  toy: ToyLike;
  themeName?: string | null;
  hideNumero?: boolean;
}) => {
  const profile = useMemo(() => {
    const name = themeName || toy.theme_name || "";
    return applyManufacturerProfile(getThemeProfile(name), name);
  }, [themeName, toy.theme_name]);
  const fields = resolveToyFields(toy);
  const show = (key: FieldKey) => !profile.hiddenFields.includes(key);

  const chips: { key: string; text: string; tone: "neutral" | "release" | "occasion" }[] = [];
  if (!hideNumero && show("numero") && fields.numero) {
    chips.push({ key: "numero", text: `#${fields.numero}`, tone: "neutral" });
  }
  if (show("nb_pieces") && fields.nb_pieces != null && fields.nb_pieces !== "") {
    chips.push({ key: "pieces", text: `${fields.nb_pieces} p.`, tone: "neutral" });
  }
  const releaseYear = formatReleaseYear(toy.release_date);
  if (releaseYear) {
    chips.push({ key: "release", text: `Sortie ${releaseYear}`, tone: "release" });
  }
  const splitYears = themeHasOccasionYear(themeName || toy.theme_name || "");
  if (splitYears && (toy.gift_occasion || (toy.gift_year != null && toy.gift_year !== ""))) {
    const label = giftOccasionLabel(toy.gift_occasion) || "Occasion";
    const giftYear = formatReleaseYear(toy.gift_year);
    chips.push({
      key: "occasion",
      text: giftYear ? `${label} ${giftYear}` : label,
      tone: "occasion",
    });
  }
  if (show("taille") && fields.taille != null && fields.taille !== "") {
    chips.push({ key: "taille", text: String(fields.taille), tone: "neutral" });
  }

  if (chips.length === 0) return null;

  const toneClass = {
    neutral: "bg-secondary/60 border-border/50 text-muted-foreground",
    release: "bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-200",
    occasion: "bg-amber-500/15 border-amber-500/35 text-amber-900 dark:text-amber-100",
  };

  return (
    <div className="flex flex-wrap gap-2 text-xs sm:text-sm">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className={`border px-2.5 py-1.5 rounded-lg line-clamp-2 break-words font-medium ${toneClass[chip.tone]}`}
        >
          {chip.text}
        </span>
      ))}
    </div>
  );
};

export const ToyActionButtons = ({
  onEdit,
  onDelete,
  className = "",
}: {
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}) => (
  <div className={`flex gap-1 shrink-0 ${className}`}>
    <button
      aria-label="modification d'un jouet"
      onClick={onEdit}
      className="w-8 h-8 flex items-center justify-center rounded-full bg-green-500/10 text-green-600 hover:bg-green-500/20"
    >
      <FontAwesomeIcon icon={faPen} className="text-xs" />
    </button>
    <button
      aria-label="suppression d'un jouet"
      onClick={onDelete}
      className="w-8 h-8 flex items-center justify-center rounded-full bg-destructive/10 text-destructive hover:bg-destructive/20"
    >
      <FontAwesomeIcon icon={faTrash} className="text-xs" />
    </button>
  </div>
);
