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

  // Sélection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Actions par lot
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
  }, [presetFilter]);

  void studios;
  void locations;

  const sortedFranchises = useMemo(
    () => [...franchises].sort((a, b) => a.name.localeCompare(b.name, "fr")),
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

  const selectedVisible = useMemo(
    () => visibleToys.filter((t) => selectedIds.has(t.id)),
    [visibleToys, selectedIds]
  );

  const allVisibleSelected =
    visibleToys.length > 0 && visibleToys.every((t) => selectedIds.has(t.id));

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) visibleToys.forEach((t) => next.delete(t.id));
      else visibleToys.forEach((t) => next.add(t.id));
      return next;
    });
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
      <div className="rounded-2xl border border-border/60 bg-card/80 p-4 space-y-3">
        <p className="text-xs text-muted-foreground">
          Cochez plusieurs jouets pour définir une{" "}
          <strong className="text-foreground">franchise/univers unique</strong>, modifier leur{" "}
          <strong className="text-foreground">film</strong> ou ajouter des{" "}
          <strong className="text-foreground">personnages par lot</strong>.
        </p>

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
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-muted-foreground">
            {visibleToys.length} jouet{visibleToys.length > 1 ? "s" : ""} affiché
            {visibleToys.length > 1 ? "s" : ""}
            {selectedVisible.length > 0 && (
              <>
                {" "}· <strong className="text-primary">{selectedVisible.length} coché(s)</strong>
              </>
            )}
          </span>
          {visibleToys.length > 0 && (
            <button
              type="button"
              onClick={toggleAllVisible}
              className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground"
            >
              {allVisibleSelected
                ? "Tout désélectionner"
                : `Tout sélectionner (${visibleToys.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Panneau d'édition par lot */}
      <div className="rounded-2xl border border-primary/30 bg-card p-4 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">
            Modification par lot ({selectedVisible.length} jouet
            {selectedVisible.length > 1 ? "s" : ""} sélectionné
            {selectedVisible.length > 1 ? "s" : ""})
          </h2>
          <button
            type="button"
            disabled={isPending || selectedVisible.length === 0 || !hasAnyAction}
            onClick={handleApplyBatch}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:bg-primary/90 disabled:opacity-40 transition-all"
          >
            {isPending
              ? "Mise à jour..."
              : `Appliquer aux ${selectedVisible.length} jouet(s)`}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          {/* 1. Univers / Franchise unique */}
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

          {/* 2. Film / Série */}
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

          {/* 3. Personnage(s) */}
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

      {/* Liste des jouets */}
      <div className="rounded-2xl border border-border/60 bg-card divide-y divide-border/50 overflow-hidden shadow-sm">
        {visibleToys.map((toy) => {
          const checked = selectedIds.has(toy.id);
          return (
            <label
              key={toy.id}
              className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                checked ? "bg-primary/5" : "hover:bg-secondary/40"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleOne(toy.id)}
                disabled={isPending}
                suppressHydrationWarning
                className="mt-1 rounded border-border"
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-foreground">
                    {toy.nom}
                  </span>
                  {toy.themeName && (
                    <span className="text-[11px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                      {toy.themeName}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground mt-1">
                  <span>
                    Univers :{" "}
                    <strong className="text-foreground">
                      {toy.franchiseNames.length > 0
                        ? toy.franchiseNames.join(", ")
                        : "—"}
                    </strong>
                  </span>
                  <span>
                    Film :{" "}
                    <strong className="text-foreground">
                      {toy.series || "—"}
                    </strong>
                  </span>
                  <span>
                    Personnage(s) :{" "}
                    <strong className="text-foreground">
                      {toy.characterNames.length > 0
                        ? toy.characterNames.join(", ")
                        : "—"}
                    </strong>
                  </span>
                  {toy.studioNames.length > 0 && (
                    <span>
                      Studio :{" "}
                      <strong className="text-foreground">
                        {toy.studioNames.join(", ")}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            </label>
          );
        })}

        {visibleToys.length === 0 && (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Aucun jouet ne correspond à ces filtres.
          </p>
        )}
      </div>
    </div>
  );
}
