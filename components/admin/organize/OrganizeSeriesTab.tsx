"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  restoreToCategoryInToys,
  updateSeriesInToys,
} from "@/app/actions/referential";
import type {
  OrganizeCategoryItem,
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
} from "@/types/organize";

interface OrganizeSeriesTabProps {
  seriesList: OrganizeSeriesItem[];
  franchises: OrganizeFranchiseItem[];
  rootCategories: OrganizeCategoryItem[];
  onNotify: (type: "success" | "error", message: string) => void;
}

export function OrganizeSeriesTab({
  seriesList,
  franchises,
  rootCategories,
  onNotify,
}: OrganizeSeriesTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());
  const [batchParentCatId, setBatchParentCatId] = useState("");

  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [convertParentId, setConvertParentId] = useState("");
  const [clearAfterConvert, setClearAfterConvert] = useState(false);
  const [restoreParentCatId, setRestoreParentCatId] = useState("");

  const sortedFranchises = useMemo(
    () => [...franchises].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [franchises]
  );

  const sortedRootCategories = useMemo(
    () =>
      [...rootCategories].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [rootCategories]
  );

  const visibleSeries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return seriesList;
    return seriesList.filter((s) => {
      const hay = [
        s.name,
        ...s.sampleToys,
        ...s.linkedFranchises.map((f) => f.name),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [seriesList, search]);

  const selectedVisible = useMemo(
    () => visibleSeries.filter((s) => selectedSlugs.has(s.slug)),
    [visibleSeries, selectedSlugs]
  );

  const allVisibleSelected =
    visibleSeries.length > 0 &&
    visibleSeries.every((s) => selectedSlugs.has(s.slug));

  function toggleOne(slug: string) {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleSeries.forEach((s) => next.delete(s.slug));
      } else {
        visibleSeries.forEach((s) => next.add(s.slug));
      }
      return next;
    });
  }

  function openEdit(item: OrganizeSeriesItem) {
    setActiveSlug(item.slug);
    setDraftName(item.name);
    setConvertParentId(item.linkedFranchises[0]?.id ?? "");
    setClearAfterConvert(false);
    setRestoreParentCatId("");
  }

  function handleRename(item: OrganizeSeriesItem) {
    if (!draftName.trim()) return;
    startTransition(async () => {
      const res = await updateSeriesInToys({
        sourceSlug: item.slug,
        newSeriesName: draftName.trim(),
      });
      if (res.success) {
        onNotify(
          "success",
          `« ${item.name} » renommé en « ${draftName.trim()} » (${res.data.updatedCount} jouet(s)).`
        );
        setActiveSlug(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleConvertToFranchise(item: OrganizeSeriesItem) {
    if (!draftName.trim()) return;
    startTransition(async () => {
      const res = await updateSeriesInToys({
        sourceSlug: item.slug,
        clearSeries: clearAfterConvert,
        newSeriesName: clearAfterConvert ? null : draftName.trim(),
        assignFranchiseName: draftName.trim(),
        assignFranchiseParentId: convertParentId || null,
      });
      if (res.success) {
        onNotify(
          "success",
          `« ${draftName.trim()} » associé comme franchise sur ${res.data.updatedCount} jouet(s).`
        );
        setActiveSlug(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleRestoreToCategory(item: OrganizeSeriesItem) {
    if (!draftName.trim()) return;
    startTransition(async () => {
      const res = await restoreToCategoryInToys({
        sourceType: "series",
        sourceSlug: item.slug,
        categoryName: draftName.trim(),
        parentCategoryId: restoreParentCatId || null,
        clearSource: true,
      });
      if (res.success) {
        onNotify(
          "success",
          `« ${draftName.trim()} » remis dans 4. Format / Type (${res.data.updatedCount} jouet(s)).`
        );
        setActiveSlug(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleBatchRestore() {
    if (selectedVisible.length === 0) return;
    startTransition(async () => {
      let totalToys = 0;
      let doneCount = 0;
      for (const item of selectedVisible) {
        const res = await restoreToCategoryInToys({
          sourceType: "series",
          sourceSlug: item.slug,
          categoryName: item.name,
          parentCategoryId: batchParentCatId || null,
          clearSource: true,
        });
        if (!res.success) {
          onNotify("error", res.error);
          router.refresh();
          return;
        }
        doneCount += 1;
        totalToys += res.data.updatedCount;
      }
      setSelectedSlugs(new Set());
      onNotify(
        "success",
        `${doneCount} film(s) remis dans 4. Format / Type (${totalToys} mise(s) à jour de jouet).`
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <p className="text-xs text-gray-300">
          Retrouvez ici tous les{" "}
          <strong className="text-blue-300">Films / Séries / Sous-univers</strong>{" "}
          renseignés sur vos jouets. Vous pouvez harmoniser une orthographe, promouvoir un titre en{" "}
          <strong className="text-indigo-300">Franchise</strong> ou cocher plusieurs lignes pour les remettre dans{" "}
          <strong className="text-emerald-300">4. Format / Type</strong>.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
            data-lpignore="true"
            suppressHydrationWarning
            placeholder="Filtrer un film ou une série…"
            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-white/15 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {visibleSeries.length > 0 && (
            <button
              type="button"
              onClick={toggleAllVisible}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 text-xs font-medium"
            >
              {allVisibleSelected ? "Tout désélectionner" : "Tout sélectionner"}
            </button>
          )}
        </div>

        {selectedVisible.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30">
            <span className="text-xs text-emerald-200 font-medium">
              {selectedVisible.length} sélectionné(s)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={batchParentCatId}
                onChange={(e) => setBatchParentCatId(e.target.value)}
                suppressHydrationWarning
                className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs"
              >
                <option value="">
                  — Catégorie parente (auto si existante) —
                </option>
                {sortedRootCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    Catégorie : {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBatchRestore}
                disabled={isPending}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all disabled:opacity-50"
              >
                {isPending
                  ? "Rétablissement..."
                  : `Remettre dans 4. Format / Type (${selectedVisible.length})`}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {visibleSeries.map((item) => {
          const isOpen = activeSlug === item.slug;

          return (
            <div
              key={item.slug}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedSlugs.has(item.slug)}
                    onChange={() => toggleOne(item.slug)}
                    disabled={isPending}
                    suppressHydrationWarning
                    className="mt-1 rounded border-white/30 bg-white/10"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white text-sm">
                        {item.name}
                      </span>
                      <span className="text-xs bg-white/10 text-gray-200 px-2 py-0.5 rounded-full">
                        {item.toyCount} jouet{item.toyCount > 1 ? "s" : ""}
                      </span>
                      {item.linkedFranchises.slice(0, 3).map((f) => (
                        <span
                          key={f.id}
                          className="text-[11px] bg-indigo-500/20 text-indigo-200 border border-indigo-400/20 px-2 py-0.5 rounded-full"
                        >
                          {f.name}
                        </span>
                      ))}
                    </div>
                    {item.sampleToys.length > 0 && (
                      <p className="text-xs text-gray-400 mt-1 truncate">
                        Ex. : {item.sampleToys.join(", ")}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => (isOpen ? setActiveSlug(null) : openEdit(item))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 text-xs font-medium shrink-0"
                >
                  {isOpen ? "Fermer" : "Modifier / Convertir"}
                </button>
              </div>

              {isOpen && (
                <div className="pt-2.5 border-t border-white/10 space-y-2.5 pl-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      placeholder="Nom du film / de la franchise"
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleRename(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Renommer le film ({item.toyCount})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={convertParentId}
                      onChange={(e) => setConvertParentId(e.target.value)}
                      suppressHydrationWarning
                      className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs"
                    >
                      <option value="">— Univers parent (aucun = racine) —</option>
                      {sortedFranchises.map((f) => (
                        <option key={f.id} value={f.id}>
                          Parent : {f.name}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clearAfterConvert}
                        onChange={(e) => setClearAfterConvert(e.target.checked)}
                        suppressHydrationWarning
                        className="rounded border-white/30 bg-white/10"
                      />
                      Vider le champ Film après ajout en Franchise
                    </label>
                    <button
                      type="button"
                      onClick={() => handleConvertToFranchise(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Passer en Franchise
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={restoreParentCatId}
                      onChange={(e) => setRestoreParentCatId(e.target.value)}
                      suppressHydrationWarning
                      className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs"
                    >
                      <option value="">
                        — Catégorie parente (auto si existante) —
                      </option>
                      {sortedRootCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          Catégorie : {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleRestoreToCategory(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Remettre dans 4. Format / Type ({item.toyCount})
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {visibleSeries.length === 0 && (
          <p className="text-center text-gray-500 py-8 text-sm">
            Aucun Film / Série renseigné pour le moment. Utilisez l&apos;onglet 4 pour déplacer vos sous-catégories de films ici.
          </p>
        )}
      </div>
    </div>
  );
}
