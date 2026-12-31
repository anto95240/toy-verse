"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveReferentialEntity,
  convertFranchiseToSeries,
  createReferentialEntity,
  getToysForFranchiseSplit,
  mergeReferentialEntities,
  splitFranchiseToys,
  unmergeReferentialEntities,
  updateReferentialEntity,
} from "@/app/actions/referential";
import type {
  MergeHistoryEntry,
  OrganizeFranchiseItem,
  SplitToyCandidate,
} from "@/types/organize";

interface InAppUniversesTabProps {
  scope: "universes" | "franchises";
  items: OrganizeFranchiseItem[];
  allFranchises: OrganizeFranchiseItem[];
  mergeHistory: MergeHistoryEntry[];
  onNotify: (type: "success" | "error", message: string) => void;
}

export function InAppUniversesTab({
  scope,
  items,
  allFranchises,
  mergeHistory,
  onNotify,
}: InAppUniversesTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAliases, setNewAliases] = useState("");
  const [newParentId, setNewParentId] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftAliases, setDraftAliases] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState("");
  const [seriesUniverseId, setSeriesUniverseId] = useState("");

  const [splitOpen, setSplitOpen] = useState(false);
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitToys, setSplitToys] = useState<SplitToyCandidate[]>([]);
  const [selectedToyIds, setSelectedToyIds] = useState<Set<string>>(new Set());
  const [splitName, setSplitName] = useState("");
  const [splitParentId, setSplitParentId] = useState("");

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

  const sortedAll = useMemo(
    () => [...allFranchises].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [allFranchises]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((f) => {
      const parentName = f.parentId ? byId.get(f.parentId)?.name ?? "" : "";
      return [f.name, parentName, ...f.aliases].join(" ").toLowerCase().includes(q);
    });
  }, [items, search, byId]);

  const franchiseMerges = mergeHistory.filter((m) => m.entityType === "franchise");

  function openManage(item: OrganizeFranchiseItem) {
    setOpenId(item.id);
    setDraftName(item.name);
    setDraftAliases(item.aliases.join(", "));
    setMergeTargetId("");
    setSeriesUniverseId(item.parentId ?? "");
    setSplitOpen(false);
    setSplitToys([]);
    setSelectedToyIds(new Set());
    setSplitName(item.aliases[0] ?? "");
    setSplitParentId("");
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
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleConfirmMerge(item: OrganizeFranchiseItem) {
    const target = byId.get(mergeTargetId);
    if (!target || target.id === item.id) return;
    startTransition(async () => {
      const res = await mergeReferentialEntities("franchise", item.id, target.id);
      if (res.success) {
        onNotify(
          "success",
          `« ${item.name} » regroupé avec « ${target.name} » (annulable via Défusionner).`
        );
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleUnmerge(entry: MergeHistoryEntry) {
    startTransition(async () => {
      const res = await unmergeReferentialEntities(entry.id);
      if (res.success) {
        onNotify(
          "success",
          `« ${entry.sourceName} » défusionné (${res.data.restoredCount} jouet(s) rétablis).`
        );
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
        onNotify(
          "success",
          `« ${cleanSeries} » passé dans Films (${res.data.updatedCount} jouet(s)).`
        );
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  async function toggleSplit(item: OrganizeFranchiseItem) {
    if (splitOpen) {
      setSplitOpen(false);
      return;
    }
    setSplitOpen(true);
    if (splitToys.length === 0 && item.toyCount > 0) {
      setSplitLoading(true);
      const res = await getToysForFranchiseSplit(item.id);
      if (res.success) setSplitToys(res.data);
      else onNotify("error", res.error);
      setSplitLoading(false);
    }
  }

  function handleSplitSubmit(item: OrganizeFranchiseItem) {
    if (!splitName.trim() || selectedToyIds.size === 0) return;
    startTransition(async () => {
      const res = await splitFranchiseToys({
        sourceFranchiseId: item.id,
        toyIds: Array.from(selectedToyIds),
        newFranchiseName: splitName.trim(),
        parentFranchiseId: splitParentId || null,
        removeSourceFranchise: true,
      });
      if (res.success) {
        onNotify(
          "success",
          `${res.data.updatedCount} jouet(s) déplacés vers « ${splitName.trim()} ».`
        );
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  const isUniverseTab = scope === "universes";

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    startTransition(async () => {
      const res = await createReferentialEntity({
        entityType: "franchise",
        name: newName.trim(),
        aliases: newAliases
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        parentId: isUniverseTab ? null : newParentId || null,
      });
      if (res.success) {
        onNotify("success", `« ${newName.trim()} » créé.`);
        setNewName("");
        setNewAliases("");
        setNewParentId("");
        setShowCreate(false);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleArchive(item: OrganizeFranchiseItem) {
    startTransition(async () => {
      const res = await archiveReferentialEntity("franchise", item.id);
      if (res.success) {
        onNotify("success", `« ${item.name} » archivé.`);
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      {franchiseMerges.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
          <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
            Regroupements récents ({franchiseMerges.length}) — annulables en 1 clic
          </p>
          <div className="space-y-1.5">
            {franchiseMerges.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/70 border border-border/50 px-3 py-2 text-xs"
              >
                <span className="text-foreground">
                  <strong>{entry.sourceName}</strong> → regroupé dans{" "}
                  <strong>{entry.targetName}</strong>{" "}
                  <span className="text-muted-foreground">
                    ({entry.migratedToyIds.length} jouet(s))
                  </span>
                </span>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleUnmerge(entry)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 font-semibold disabled:opacity-50"
                >
                  Défusionner
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border/60 bg-card/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground flex-1 min-w-[220px]">
            {isUniverseTab
              ? "Grands univers indépendants (Disney, Pixar, Star Wars, DC Comics…). Utilisez le menu Parent pour passer une entrée en Franchise ou ouvrez Gérer pour regrouper deux doublons / passer en Film."
              : "Sous-licences rattachées à un Univers parent (Batman → DC Comics, Les Gardiens de la Galaxie → Marvel…)."}
          </p>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:bg-primary/90 shrink-0"
          >
            {showCreate
              ? "Fermer"
              : isUniverseTab
                ? "+ Ajouter un univers"
                : "+ Ajouter une franchise"}
          </button>
        </div>
        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60"
          >
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoComplete="off"
              data-lpignore="true"
              suppressHydrationWarning
              placeholder={
                isUniverseTab ? "Nom du nouvel univers…" : "Nom de la franchise…"
              }
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground"
            />
            <input
              value={newAliases}
              onChange={(e) => setNewAliases(e.target.value)}
              autoComplete="off"
              data-lpignore="true"
              suppressHydrationWarning
              placeholder="Alias (optionnel, ex. JP, JW)"
              className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground"
            />
            {!isUniverseTab && (
              <select
                value={newParentId}
                onChange={(e) => setNewParentId(e.target.value)}
                suppressHydrationWarning
                className="px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground"
              >
                <option value="">— Choisir l&apos;Univers parent —</option>
                {rootUniverses.map((u) => (
                  <option key={u.id} value={u.id}>
                    Parent : {u.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              disabled={isPending || !newName.trim()}
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
            >
              Créer
            </button>
          </form>
        )}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoComplete="off"
          data-lpignore="true"
          suppressHydrationWarning
          placeholder={isUniverseTab ? "Filtrer un univers…" : "Filtrer une franchise…"}
          className="w-full px-3.5 py-2 rounded-xl border border-border bg-secondary/60 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      <div className="space-y-2.5">
        {visibleItems.map((item) => {
          const parent = item.parentId ? byId.get(item.parentId) : null;
          const isOpen = openId === item.id;
          const mergeTarget = byId.get(mergeTargetId);
          const mergeCandidates = sortedAll.filter((cand) => cand.id !== item.id);

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-border/60 bg-card px-4 py-3.5 space-y-3 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground text-sm">
                      {item.name}
                    </span>
                    <span className="text-xs bg-secondary text-secondary-foreground px-2.5 py-0.5 rounded-full font-medium">
                      {item.toyCount} jouet{item.toyCount > 1 ? "s" : ""}
                    </span>
                    {parent ? (
                      <span className="text-xs bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 rounded-full font-medium">
                        Franchise de {parent.name}
                      </span>
                    ) : (
                      <span className="text-xs bg-secondary/80 text-muted-foreground px-2.5 py-0.5 rounded-full">
                        Univers racine
                      </span>
                    )}
                  </div>
                  {item.aliases.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      Alias : {item.aliases.join(", ")}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={item.parentId ?? ""}
                    disabled={isPending}
                    onChange={(e) => handleParentChange(item, e.target.value)}
                    aria-label={`Parent pour ${item.name}`}
                    suppressHydrationWarning
                    className="px-3 py-1.5 rounded-xl border border-border bg-secondary/60 text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">— Univers racine (aucun parent) —</option>
                    {sortedAll
                      .filter((cand) => cand.id !== item.id)
                      .map((cand) => (
                        <option key={cand.id} value={cand.id}>
                          Parent : {cand.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => (isOpen ? setOpenId(null) : openManage(item))}
                    className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground"
                  >
                    {isOpen ? "Fermer" : "Gérer"}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="pt-3 border-t border-border/60 space-y-3 text-xs">
                  {/* Renommer & Alias */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      placeholder="Nom"
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                    />
                    <input
                      value={draftAliases}
                      onChange={(e) => setDraftAliases(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      placeholder="Alias séparés par des virgules"
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(item)}
                      disabled={isPending}
                      className="px-3 py-1.5 rounded-xl bg-destructive/15 text-destructive hover:bg-destructive/25 font-semibold"
                    >
                      Archiver
                    </button>
                  </div>

                  {/* Regrouper / Fusionner */}
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-2">
                    <div className="font-semibold text-foreground">
                      Regrouper deux entrées identiques
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <div className="px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/20 text-foreground">
                        <span className="block text-[10px] uppercase text-muted-foreground">
                          Entrée archivée
                        </span>
                        <strong>{item.name}</strong> ({item.toyCount})
                      </div>
                      <span className="text-muted-foreground font-bold text-center">
                        → vers →
                      </span>
                      <select
                        value={mergeTargetId}
                        onChange={(e) => setMergeTargetId(e.target.value)}
                        suppressHydrationWarning
                        className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                      >
                        <option value="">— Choisir l&apos;entrée à conserver —</option>
                        {mergeCandidates.map((cand) => (
                          <option key={cand.id} value={cand.id}>
                            Garder : {cand.name} ({cand.toyCount})
                          </option>
                        ))}
                      </select>
                    </div>
                    {mergeTarget && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-muted-foreground">
                          <strong>{item.name}</strong> devient un alias de{" "}
                          <strong>{mergeTarget.name}</strong> et ses{" "}
                          <strong>{item.toyCount} jouet(s)</strong> sont regroupés dedans.
                        </span>
                        <button
                          type="button"
                          onClick={() => handleConfirmMerge(item)}
                          disabled={isPending}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-50"
                        >
                          Confirmer le regroupement
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Passer en Film */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                    <select
                      value={seriesUniverseId}
                      onChange={(e) => setSeriesUniverseId(e.target.value)}
                      suppressHydrationWarning
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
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
                      className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-semibold disabled:opacity-50"
                    >
                      Passer en Film ({item.toyCount})
                    </button>
                  </div>

                  {/* Séparer / Défusionner manuellement */}
                  <div className="pt-2 border-t border-border/50 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        Séparer manuellement des jouets vers une autre entrée :
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleSplit(item)}
                        className="px-2.5 py-1 rounded-lg bg-secondary border border-border text-foreground font-medium"
                      >
                        {splitOpen ? "Masquer" : "Défusionner manuellement"}
                      </button>
                    </div>

                    {splitOpen && (
                      <div className="space-y-2 rounded-xl bg-secondary/40 border border-border/60 p-3">
                        {item.aliases.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-muted-foreground">Alias :</span>
                            {item.aliases.map((alias) => (
                              <button
                                key={alias}
                                type="button"
                                onClick={() => setSplitName(alias)}
                                className="px-2 py-0.5 rounded-full border border-border bg-background text-foreground hover:border-primary"
                              >
                                {alias}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={splitName}
                            onChange={(e) => setSplitName(e.target.value)}
                            autoComplete="off"
                            data-lpignore="true"
                            suppressHydrationWarning
                            placeholder="Nom à restaurer / créer"
                            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
                          />
                          <select
                            value={splitParentId}
                            onChange={(e) => setSplitParentId(e.target.value)}
                            suppressHydrationWarning
                            className="px-3 py-1.5 rounded-lg border border-border bg-background text-foreground"
                          >
                            <option value="">— Univers racine —</option>
                            {rootUniverses
                              .filter((u) => u.id !== item.id)
                              .map((u) => (
                                <option key={u.id} value={u.id}>
                                  Parent : {u.name}
                                </option>
                              ))}
                          </select>
                        </div>

                        {splitLoading ? (
                          <p className="text-muted-foreground">Chargement…</p>
                        ) : splitToys.length > 0 ? (
                          <div className="max-h-40 overflow-y-auto rounded-lg border border-border bg-background divide-y divide-border/50">
                            {splitToys.map((t) => (
                              <label
                                key={t.id}
                                className="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-secondary/40"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedToyIds.has(t.id)}
                                  onChange={() =>
                                    setSelectedToyIds((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(t.id)) next.delete(t.id);
                                      else next.add(t.id);
                                      return next;
                                    })
                                  }
                                  suppressHydrationWarning
                                />
                                <span className="text-foreground truncate">{t.nom}</span>
                                {t.themeName && (
                                  <span className="text-[11px] text-muted-foreground ml-auto">
                                    {t.themeName}
                                  </span>
                                )}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <p className="text-muted-foreground">Aucun jouet lié.</p>
                        )}

                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleSplitSubmit(item)}
                            disabled={
                              isPending || !splitName.trim() || selectedToyIds.size === 0
                            }
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-50"
                          >
                            Défusionner ({selectedToyIds.size})
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {visibleItems.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
            {isUniverseTab
              ? "Aucun univers trouvé."
              : "Aucune franchise rattachée à un univers parent pour le moment."}
          </div>
        )}
      </div>
    </div>
  );
}
