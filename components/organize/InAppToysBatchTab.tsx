"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import SmartSelect, { type SmartSelectItem } from "@/components/ui/SmartSelect";
import SmartSelectMulti from "@/components/ui/SmartSelectMulti";
import { batchUpdateToysInOrganize } from "@/app/actions/referential";
import type {
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
  OrganizeSimpleRefItem,
  OrganizeToyItem,
} from "@/types/organize";
import { InAppToyInlineRow } from "./InAppToyInlineRow";

export type BatchPresetFilterKey =
  | "no_franchise"
  | "multi_franchise"
  | "no_series"
  | "no_character";

interface InAppToysBatchTabProps {
  toys: OrganizeToyItem[];
  themes: Array<{ id: string; name: string }>;
  franchises: OrganizeFranchiseItem[];
  seriesList: OrganizeSeriesItem[];
  characters: OrganizeSimpleRefItem[];
  studios: OrganizeSimpleRefItem[];
  locations: OrganizeSimpleRefItem[];
  presetFilter?: { key: BatchPresetFilterKey; nonce: number } | null;
  onNotify: (type: "success" | "error", message: string) => void;
}

const PAGE_SIZE = 40;

export function InAppToysBatchTab({
  toys,
  themes,
  franchises,
  seriesList,
  characters,
  studios,
  locations,
  presetFilter,
  onNotify,
}: InAppToysBatchTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Filtres
  const [search, setSearch] = useState("");
  const [themeFilter, setThemeFilter] = useState("all");
  const [franchiseFilter, setFranchiseFilter] = useState("all");
  const [seriesFilter, setSeriesFilter] = useState("all");
  const [characterFilter, setCharacterFilter] = useState("all");
  const [page, setPage] = useState(1);

  // Sélection pour édition par lot
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Champs d'action par lot
  const [franchiseMode, setFranchiseMode] = useState<
    "keep" | "replace" | "add" | "clear"
  >("keep");
  const [singleFranchise, setSingleFranchise] = useState<SmartSelectItem | null>(
    null
  );
  const [multiFranchises, setMultiFranchises] = useState<SmartSelectItem[]>([]);

  const [seriesMode, setSeriesMode] = useState<"keep" | "set" | "clear">("keep");
  const [seriesValue, setSeriesValue] = useState("");

  const [characterMode, setCharacterMode] = useState<
    "keep" | "add" | "replace" | "clear"
  >("keep");
  const [selectedChars, setSelectedChars] = useState<SmartSelectItem[]>([]);

  const [showExtraBatch, setShowExtraBatch] = useState(false);
  const [studioMode, setStudioMode] = useState<"keep" | "set" | "clear">("keep");
  const [selectedStudio, setSelectedStudio] = useState<SmartSelectItem | null>(
    null
  );
  const [locationMode, setLocationMode] = useState<"keep" | "set" | "clear">(
    "keep"
  );
  const [selectedLocation, setSelectedLocation] =
    useState<SmartSelectItem | null>(null);

  useEffect(() => {
    if (!presetFilter) return;
    setSearch("");
    setThemeFilter("all");
    setFranchiseFilter(
      presetFilter.key === "no_franchise"
        ? "none"
        : presetFilter.key === "multi_franchise"
          ? "multi"
          : "all"
    );
    setSeriesFilter(presetFilter.key === "no_series" ? "none" : "all");
    setCharacterFilter(presetFilter.key === "no_character" ? "none" : "all");
    setSelectedIds(new Set());
    setPage(1);
  }, [presetFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, themeFilter, franchiseFilter, seriesFilter, characterFilter]);

  const sortedFranchises = useMemo(
    () =>
      [...franchises].sort((a, b) => {
        if (!!a.parentId !== !!b.parentId) return a.parentId ? 1 : -1;
        return a.name.localeCompare(b.name, "fr");
      }),
    [franchises]
  );

  const visibleToys = useMemo(() => {
    const q = search.trim().toLowerCase();
    return toys.filter((toy) => {
      if (themeFilter !== "all" && toy.themeId !== themeFilter) return false;

      if (franchiseFilter === "none" && toy.franchiseIds.length > 0) return false;
      if (franchiseFilter === "multi" && toy.franchiseIds.length < 2) return false;
      if (
        franchiseFilter !== "all" &&
        franchiseFilter !== "none" &&
        franchiseFilter !== "multi" &&
        !toy.franchiseIds.includes(franchiseFilter)
      ) {
        return false;
      }

      if (seriesFilter === "none" && toy.series) return false;
      if (
        seriesFilter !== "all" &&
        seriesFilter !== "none" &&
        toy.series !== seriesFilter
      ) {
        return false;
      }

      if (characterFilter === "none" && toy.characterIds.length > 0) return false;
      if (
        characterFilter !== "all" &&
        characterFilter !== "none" &&
        !toy.characterIds.includes(characterFilter)
      ) {
        return false;
      }

      if (q) {
        const hay = [
          toy.nom,
          toy.themeName,
          toy.series,
          ...toy.franchiseNames,
          ...toy.characterNames,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [toys, search, themeFilter, franchiseFilter, seriesFilter, characterFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleToys.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedToys = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return visibleToys.slice(start, start + PAGE_SIZE);
  }, [visibleToys, safePage]);

  const selectedVisible = useMemo(
    () => visibleToys.filter((t) => selectedIds.has(t.id)),
    [visibleToys, selectedIds]
  );

  const allPageSelected =
    paginatedToys.length > 0 && paginatedToys.every((t) => selectedIds.has(t.id));

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectPage() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) paginatedToys.forEach((t) => next.delete(t.id));
      else paginatedToys.forEach((t) => next.add(t.id));
      return next;
    });
  }

  function selectAllFiltered() {
    setSelectedIds(new Set(visibleToys.map((t) => t.id)));
  }

  const hasAnyAction =
    (franchiseMode === "replace" && !!singleFranchise) ||
    (franchiseMode === "add" && multiFranchises.length > 0) ||
    franchiseMode === "clear" ||
    (seriesMode === "set" && seriesValue.trim().length > 0) ||
    seriesMode === "clear" ||
    ((characterMode === "add" || characterMode === "replace") &&
      selectedChars.length > 0) ||
    characterMode === "clear" ||
    (studioMode === "set" && !!selectedStudio) ||
    studioMode === "clear" ||
    (locationMode === "set" && !!selectedLocation) ||
    locationMode === "clear";

  function handleApplyBatch() {
    if (selectedVisible.length === 0 || !hasAnyAction) return;

    const franchiseIds =
      franchiseMode === "replace" && singleFranchise
        ? [singleFranchise.id]
        : franchiseMode === "add"
          ? multiFranchises.map((f) => f.id)
          : [];

    startTransition(async () => {
      const res = await batchUpdateToysInOrganize({
        toyIds: selectedVisible.map((t) => t.id),
        franchiseMode,
        franchiseIds,
        seriesMode,
        seriesName: seriesMode === "set" ? seriesValue.trim() : null,
        characterMode,
        characterIds: selectedChars.map((c) => c.id),
        studioMode,
        studioIds: studioMode === "set" && selectedStudio ? [selectedStudio.id] : [],
        locationMode,
        locationIds:
          locationMode === "set" && selectedLocation ? [selectedLocation.id] : [],
      });
      if (res.success) {
        onNotify(
          "success",
          `${res.data.updatedCount} jouet(s) mis à jour en lot.`
        );
        setSelectedIds(new Set());
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="rounded-2xl border border-border/60 bg-card/85 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            Modifiez <strong className="text-foreground">directement ligne par ligne</strong> ci-dessous (enregistrement instantané), ou{" "}
            <strong className="text-foreground">cochez plusieurs jouets</strong> pour appliquer une modification groupée.
          </p>
          {(search ||
            themeFilter !== "all" ||
            franchiseFilter !== "all" ||
            seriesFilter !== "all" ||
            characterFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setThemeFilter("all");
                setFranchiseFilter("all");
                setSeriesFilter("all");
                setCharacterFilter("all");
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
            data-lpignore="true"
            suppressHydrationWarning
            placeholder="Rechercher un jouet…"
            className="sm:col-span-2 lg:col-span-1 px-3 py-2 rounded-xl border border-border bg-secondary/60 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />

          <select
            value={themeFilter}
            onChange={(e) => setThemeFilter(e.target.value)}
            suppressHydrationWarning
            className="px-3 py-2 rounded-xl border border-border bg-secondary/60 text-xs text-foreground"
          >
            <option value="all">Tous les thèmes</option>
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                Thème : {t.name}
              </option>
            ))}
          </select>

          <select
            value={franchiseFilter}
            onChange={(e) => setFranchiseFilter(e.target.value)}
            suppressHydrationWarning
            className="px-3 py-2 rounded-xl border border-border bg-secondary/60 text-xs text-foreground"
          >
            <option value="all">Tous univers / franchises</option>
            <option value="none">Sans univers / franchise</option>
            <option value="multi">Avec plusieurs franchises</option>
            {sortedFranchises.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.toyCount})
              </option>
            ))}
          </select>

          <select
            value={seriesFilter}
            onChange={(e) => setSeriesFilter(e.target.value)}
            suppressHydrationWarning
            className="px-3 py-2 rounded-xl border border-border bg-secondary/60 text-xs text-foreground"
          >
            <option value="all">Tous les films</option>
            <option value="none">Sans film renseigné</option>
            {seriesList.map((s) => (
              <option key={s.slug} value={s.name}>
                {s.name} ({s.toyCount})
              </option>
            ))}
          </select>

          <select
            value={characterFilter}
            onChange={(e) => setCharacterFilter(e.target.value)}
            suppressHydrationWarning
            className="px-3 py-2 rounded-xl border border-border bg-secondary/60 text-xs text-foreground"
          >
            <option value="all">Tous les personnages</option>
            <option value="none">Sans personnage</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.toyCount})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-muted-foreground">
            {visibleToys.length} jouet{visibleToys.length > 1 ? "s" : ""} trouvé
            {visibleToys.length > 1 ? "s" : ""}
            {selectedVisible.length > 0 && (
              <>
                {" "}· <strong className="text-primary">{selectedVisible.length} sélectionné(s)</strong>
              </>
            )}
          </span>
          {visibleToys.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectPage}
                className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground"
              >
                {allPageSelected
                  ? "Désélectionner la page"
                  : `Cocher cette page (${paginatedToys.length})`}
              </button>
              {visibleToys.length > paginatedToys.length && (
                <button
                  type="button"
                  onClick={
                    selectedVisible.length === visibleToys.length
                      ? () => setSelectedIds(new Set())
                      : selectAllFiltered
                  }
                  className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground"
                >
                  {selectedVisible.length === visibleToys.length
                    ? "Tout désélectionner"
                    : `Tout cocher (${visibleToys.length})`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Panneau d'édition par lot — affiché clairement dès qu'au moins 1 jouet est coché */}
      {selectedVisible.length > 0 && (
        <div className="rounded-2xl border border-primary/40 bg-card p-4 space-y-4 shadow-md animate-in fade-in duration-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Modification groupée ({selectedVisible.length} jouet
                {selectedVisible.length > 1 ? "s" : ""} coché
                {selectedVisible.length > 1 ? "s" : ""})
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Seuls les champs ci-dessous où vous choisissez une action seront modifiés.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-2 rounded-xl bg-secondary text-foreground text-xs font-semibold"
              >
                Annuler sélection
              </button>
              <button
                type="button"
                disabled={isPending || !hasAnyAction}
                onClick={handleApplyBatch}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:bg-primary/90 disabled:opacity-40 transition-all"
              >
                {isPending
                  ? "Application..."
                  : `Appliquer aux ${selectedVisible.length} jouet(s)`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl border border-border/60 bg-secondary/30 p-3 space-y-2.5">
              <label className="font-semibold text-foreground block">
                Univers / Franchise
              </label>
              <select
                value={franchiseMode}
                onChange={(e) =>
                  setFranchiseMode(
                    e.target.value as "keep" | "replace" | "add" | "clear"
                  )
                }
                suppressHydrationWarning
                className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
              >
                <option value="keep">Ne pas modifier</option>
                <option value="replace">Remplacer par 1 franchise unique</option>
                <option value="add">Ajouter sans retirer l&apos;existant</option>
                <option value="clear">Retirer les franchises</option>
              </select>

              {franchiseMode === "replace" && (
                <SmartSelect
                  id="batch-single-franchise"
                  entityType="franchise"
                  label="Franchise unique"
                  placeholder="Ex. Pixar, DC Comics, Star Wars…"
                  value={singleFranchise}
                  onChange={setSingleFranchise}
                  disabled={isPending}
                />
              )}
              {franchiseMode === "add" && (
                <SmartSelectMulti
                  id="batch-multi-franchise"
                  entityType="franchise"
                  label="Franchises à ajouter"
                  placeholder="Rechercher ou créer…"
                  values={multiFranchises}
                  onChange={setMultiFranchises}
                  disabled={isPending}
                />
              )}
            </div>

            <div className="rounded-xl border border-border/60 bg-secondary/30 p-3 space-y-2.5">
              <label className="font-semibold text-foreground block">
                Film / Série / Sous-univers
              </label>
              <select
                value={seriesMode}
                onChange={(e) =>
                  setSeriesMode(e.target.value as "keep" | "set" | "clear")
                }
                suppressHydrationWarning
                className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
              >
                <option value="keep">Ne pas modifier</option>
                <option value="set">Définir / remplacer le film</option>
                <option value="clear">Vider le champ film</option>
              </select>

              {seriesMode === "set" && (
                <>
                  <input
                    list="batch-series-suggestions"
                    value={seriesValue}
                    onChange={(e) => setSeriesValue(e.target.value)}
                    autoComplete="off"
                    data-lpignore="true"
                    suppressHydrationWarning
                    placeholder="Ex. Toy Story, Cars, Zootopie…"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                  />
                  <datalist id="batch-series-suggestions">
                    {seriesList.map((s) => (
                      <option key={s.slug} value={s.name} />
                    ))}
                  </datalist>
                </>
              )}
            </div>

            <div className="rounded-xl border border-border/60 bg-secondary/30 p-3 space-y-2.5">
              <label className="font-semibold text-foreground block">
                Personnage(s)
              </label>
              <select
                value={characterMode}
                onChange={(e) =>
                  setCharacterMode(
                    e.target.value as "keep" | "add" | "replace" | "clear"
                  )
                }
                suppressHydrationWarning
                className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
              >
                <option value="keep">Ne pas modifier</option>
                <option value="add">Ajouter aux personnages existants</option>
                <option value="replace">Remplacer les personnages</option>
                <option value="clear">Vider les personnages</option>
              </select>

              {(characterMode === "add" || characterMode === "replace") && (
                <SmartSelectMulti
                  id="batch-characters"
                  entityType="character"
                  label="Personnages"
                  placeholder="Ex. Buzz l'éclair, Stitch…"
                  values={selectedChars}
                  onChange={setSelectedChars}
                  disabled={isPending}
                />
              )}
            </div>
          </div>

          <div className="pt-1 border-t border-border/50 space-y-3">
            <button
              type="button"
              onClick={() => setShowExtraBatch((v) => !v)}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {showExtraBatch
                ? "− Masquer Studio & Lieu d'achat"
                : "+ Modifier aussi Studio / Fabricant & Lieu d'achat"}
            </button>

            {showExtraBatch && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-border/60 bg-secondary/30 p-3 space-y-2.5">
                  <label className="font-semibold text-foreground block">
                    Studio / Fabricant
                  </label>
                  <select
                    value={studioMode}
                    onChange={(e) =>
                      setStudioMode(e.target.value as "keep" | "set" | "clear")
                    }
                    suppressHydrationWarning
                    className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
                  >
                    <option value="keep">Ne pas modifier</option>
                    <option value="set">Définir / remplacer le studio</option>
                    <option value="clear">Vider le studio</option>
                  </select>
                  {studioMode === "set" && (
                    <SmartSelect
                      id="batch-studio"
                      entityType="studio"
                      label="Studio"
                      placeholder="Ex. The LEGO Group, Funko…"
                      value={selectedStudio}
                      onChange={setSelectedStudio}
                      disabled={isPending}
                    />
                  )}
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/30 p-3 space-y-2.5">
                  <label className="font-semibold text-foreground block">
                    Lieu d&apos;achat
                  </label>
                  <select
                    value={locationMode}
                    onChange={(e) =>
                      setLocationMode(e.target.value as "keep" | "set" | "clear")
                    }
                    suppressHydrationWarning
                    className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
                  >
                    <option value="keep">Ne pas modifier</option>
                    <option value="set">Définir / remplacer le lieu</option>
                    <option value="clear">Vider le lieu</option>
                  </select>
                  {locationMode === "set" && (
                    <SmartSelect
                      id="batch-location"
                      entityType="location"
                      label="Lieu d'achat"
                      placeholder="Ex. Disneyland Paris, Bretagne…"
                      value={selectedLocation}
                      onChange={setSelectedLocation}
                      disabled={isPending}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* En-tête colonnes desktop + liste des jouets avec édition directe */}
      <div className="rounded-2xl border border-border/60 bg-card divide-y divide-border/50 overflow-hidden shadow-sm">
        {paginatedToys.length > 0 && (
          <div className="hidden xl:grid xl:grid-cols-[minmax(200px,1.2fr)_minmax(170px,1fr)_minmax(170px,1fr)_minmax(220px,1.3fr)_auto] items-center gap-2.5 px-4 py-2.5 bg-secondary/40 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            <span>Jouet</span>
            <span>Univers / Franchise</span>
            <span>Film / Série</span>
            <span>Personnage(s)</span>
            <span className="text-right">Détails</span>
          </div>
        )}

        {paginatedToys.map((toy) => (
          <InAppToyInlineRow
            key={toy.id}
            toy={toy}
            checked={selectedIds.has(toy.id)}
            franchises={sortedFranchises}
            seriesList={seriesList}
            characters={characters}
            studios={studios}
            locations={locations}
            onToggleSelect={toggleOne}
            onSaved={() => {
              router.refresh();
            }}
            onError={(err) => onNotify("error", err)}
          />
        ))}

        {visibleToys.length === 0 && (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Aucun jouet ne correspond à ces filtres.
          </p>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-1 text-xs">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-xl bg-card border border-border font-semibold disabled:opacity-40"
          >
            ← Précédent
          </button>
          <span className="text-muted-foreground font-medium">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-xl bg-card border border-border font-semibold disabled:opacity-40"
          >
            Suivant →
          </button>
        </div>
      )}
    </div>
  );
}
