"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  convertFranchiseToSeries,
  restoreToCategoryInToys,
  updateReferentialEntity,
} from "@/app/actions/referential";
import type {
  MergeHistoryEntry,
  OrganizeCategoryItem,
  OrganizeFranchiseItem,
} from "@/types/organize";
import { OrganizeMergeHistoryBar } from "./OrganizeMergeHistoryBar";
import { OrganizeMergePanel } from "./OrganizeMergePanel";

interface OrganizeFranchisesTabProps {
  scope: "universes" | "franchises";
  items: OrganizeFranchiseItem[];
  allFranchises: OrganizeFranchiseItem[];
  rootCategories: OrganizeCategoryItem[];
  mergeHistory?: MergeHistoryEntry[];
  onNotify: (type: "success" | "error", message: string) => void;
}

export function OrganizeFranchisesTab({
  scope,
  items,
  allFranchises,
  rootCategories,
  mergeHistory = [],
  onNotify,
}: OrganizeFranchisesTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchParentCatId, setBatchParentCatId] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftAliases, setDraftAliases] = useState("");
  const [restoreParentCatId, setRestoreParentCatId] = useState("");
  const [seriesUniverseId, setSeriesUniverseId] = useState("");

  const byId = useMemo(
    () => new Map(allFranchises.map((f) => [f.id, f])),
    [allFranchises]
  );

  const rootUniverses = useMemo(
    () =>
      allFranchises
        .filter((f) => !f.parentId)
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [allFranchises]
  );

  const sortedAllForSelect = useMemo(
    () => [...allFranchises].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [allFranchises]
  );

  const sortedRootCategories = useMemo(
    () =>
      [...rootCategories].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [rootCategories]
  );

  const childCountByParent = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of allFranchises) {
      if (f.parentId) map.set(f.parentId, (map.get(f.parentId) ?? 0) + 1);
    }
    return map;
  }, [allFranchises]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((f) => {
      const parentName = f.parentId ? byId.get(f.parentId)?.name ?? "" : "";
      const hay = [f.name, parentName, ...f.aliases].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [items, search, byId]);

  const selectedVisible = useMemo(
    () => visibleItems.filter((f) => selectedIds.has(f.id)),
    [visibleItems, selectedIds]
  );

  const allVisibleSelected =
    visibleItems.length > 0 && visibleItems.every((f) => selectedIds.has(f.id));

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
      if (allVisibleSelected) visibleItems.forEach((f) => next.delete(f.id));
      else visibleItems.forEach((f) => next.add(f.id));
      return next;
    });
  }

  function handleParentChange(item: OrganizeFranchiseItem, parentId: string) {
    startTransition(async () => {
      const res = await updateReferentialEntity({
        entityType: "franchise",
        id: item.id,
        parentId: parentId || null,
      });
      if (res.success) {
        const parentName = parentId ? byId.get(parentId)?.name : null;
        onNotify(
          "success",
          parentName
            ? `« ${item.name} » rattaché comme Franchise de « ${parentName} ».`
            : `« ${item.name} » défini comme Univers racine.`
        );
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function startManage(item: OrganizeFranchiseItem) {
    setEditingId(item.id);
    setDraftName(item.name);
    setDraftAliases(item.aliases.join(", "));
    setRestoreParentCatId("");
    setSeriesUniverseId(item.parentId ?? "");
  }

  function handleSaveRename(item: OrganizeFranchiseItem) {
    if (!draftName.trim()) return;
    startTransition(async () => {
      const res = await updateReferentialEntity({
        entityType: "franchise",
        id: item.id,
        name: draftName.trim(),
        aliases: draftAliases
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
      });
      if (res.success) {
        onNotify("success", `« ${draftName.trim()} » mis à jour.`);
        setEditingId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleConvertToFilm(item: OrganizeFranchiseItem) {
    const cleanSeries = (draftName || item.name).trim();
    if (!cleanSeries) return;
    startTransition(async () => {
      const res = await convertFranchiseToSeries({
        sourceFranchiseId: item.id,
        seriesName: cleanSeries,
        targetUniverseId: seriesUniverseId || null,
      });
      if (res.success) {
        const uName = seriesUniverseId ? byId.get(seriesUniverseId)?.name : null;
        onNotify(
          "success",
          uName
            ? `« ${cleanSeries} » passé dans 3. Films & Séries sous « ${uName} » (${res.data.updatedCount} jouet(s)).`
            : `« ${cleanSeries} » passé dans 3. Films & Séries (${res.data.updatedCount} jouet(s)).`
        );
        setEditingId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleRestoreToCategory(item: OrganizeFranchiseItem) {
    const cleanName = (draftName || item.name).trim();
    if (!cleanName) return;
    startTransition(async () => {
      const res = await restoreToCategoryInToys({
        sourceType: "franchise",
        sourceFranchiseId: item.id,
        categoryName: cleanName,
        parentCategoryId: restoreParentCatId || null,
        clearSource: true,
      });
      if (res.success) {
        onNotify(
          "success",
          `« ${cleanName} » remis dans 4. Format / Type (${res.data.updatedCount} jouet(s)).`
        );
        setEditingId(null);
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
          sourceType: "franchise",
          sourceFranchiseId: item.id,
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
      setSelectedIds(new Set());
      onNotify(
        "success",
        `${doneCount} élément(s) remis dans 4. Format / Type (${totalToys} mise(s) à jour).`
      );
      router.refresh();
    });
  }

  const isUniverseTab = scope === "universes";

  return (
    <div className="space-y-4">
      <OrganizeMergeHistoryBar entries={mergeHistory} onNotify={onNotify} />

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        {isUniverseTab ? (
          <p className="text-xs text-gray-300">
            Grands <strong className="text-purple-300">Univers racines</strong>{" "}
            indépendants (ex. <em>Disney</em>, <em>Pixar</em>, <em>Star Wars</em>,{" "}
            <em>DC Comics</em>). Si une entrée est en réalité une sous-licence, choisissez son parent dans le menu de droite (elle passera dans <strong>2. Franchises</strong>), ou ouvrez <strong>Gérer</strong> pour fusionner un doublon (<em>DC → DC Comics</em>) ou passer un film (<em>Cars → Film sous Pixar</em>).
          </p>
        ) : (
          <p className="text-xs text-gray-300">
            Sous-licences et sagas rattachées à un <strong className="text-purple-300">Univers parent</strong>{" "}
            (ex. <em>Batman → DC Comics</em>, <em>How to Train Your Dragon → DreamWorks</em>). Choisissez <em>Univers racine</em> pour la séparer, ou <strong>Gérer</strong> pour fusionner / passer en Film.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
            data-lpignore="true"
            suppressHydrationWarning
            placeholder={
              isUniverseTab
                ? "Filtrer un univers…"
                : "Filtrer une franchise…"
            }
            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-white/15 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {visibleItems.length > 0 && (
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
        {visibleItems.map((item) => {
          const parent = item.parentId ? byId.get(item.parentId) : null;
          const childCount = childCountByParent.get(item.id) ?? 0;
          const isEditing = editingId === item.id;

          return (
            <div
              key={item.id}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(item.id)}
                    onChange={() => toggleOne(item.id)}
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
                      {parent ? (
                        <span className="text-xs bg-indigo-500/20 text-indigo-200 border border-indigo-400/25 px-2 py-0.5 rounded-full">
                          Franchise de {parent.name}
                        </span>
                      ) : (
                        <span className="text-xs bg-purple-500/20 text-purple-200 border border-purple-400/25 px-2 py-0.5 rounded-full">
                          Univers racine
                        </span>
                      )}
                      {childCount > 0 && (
                        <span className="text-xs bg-white/5 text-gray-300 px-2 py-0.5 rounded-full">
                          {childCount} franchise{childCount > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {item.aliases.length > 0 && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">
                        Alias : {item.aliases.join(", ")}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={item.parentId ?? ""}
                    disabled={isPending}
                    onChange={(e) => handleParentChange(item, e.target.value)}
                    aria-label={`Parent pour ${item.name}`}
                    suppressHydrationWarning
                    className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-50"
                  >
                    <option value="">— Univers racine (aucun parent) —</option>
                    {sortedAllForSelect
                      .filter((cand) => cand.id !== item.id)
                      .map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          Parent : {cand.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingId(null) : startManage(item))}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 text-xs transition-all"
                  >
                    {isEditing ? "Fermer" : "Gérer"}
                  </button>
                </div>
              </div>

              {isEditing && (
                <div className="pt-2 border-t border-white/10 space-y-2.5 pl-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      placeholder="Nom"
                      className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-xs"
                    />
                    <input
                      value={draftAliases}
                      onChange={(e) => setDraftAliases(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      placeholder="Alias séparés par des virgules"
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-lg bg-slate-600 hover:bg-slate-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Renommer
                    </button>
                  </div>

                  {/* Fusionner un doublon / Défusionner manuellement */}
                  <OrganizeMergePanel
                    item={item}
                    allFranchises={allFranchises}
                    rootUniverses={rootUniverses}
                    onDone={() => setEditingId(null)}
                    onNotify={onNotify}
                  />

                  {/* Passer en Film / Série */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={seriesUniverseId}
                      onChange={(e) => setSeriesUniverseId(e.target.value)}
                      suppressHydrationWarning
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs"
                    >
                      <option value="">
                        — Lier aussi à un Univers (ex. Cars → Pixar) —
                      </option>
                      {rootUniverses
                        .filter((u) => u.id !== item.id)
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            Univers : {u.name}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleConvertToFilm(item)}
                      disabled={isPending || !(draftName || item.name).trim()}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Passer en 3. Film ({item.toyCount})
                    </button>
                  </div>

                  {/* Remettre en Format / Type */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={restoreParentCatId}
                      onChange={(e) => setRestoreParentCatId(e.target.value)}
                      suppressHydrationWarning
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs"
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
                      disabled={isPending || !(draftName || item.name).trim()}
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

        {visibleItems.length === 0 && (
          <p className="text-center text-gray-500 py-8 text-sm">
            {isUniverseTab
              ? "Aucun univers trouvé."
              : "Aucune sous-franchise rattachée pour le moment. Pour en créer une, choisissez un Parent sur une entrée de l'onglet 1. Univers ou reclassez une sous-catégorie dans l'onglet 4."}
          </p>
        )}
      </div>
    </div>
  );
}
