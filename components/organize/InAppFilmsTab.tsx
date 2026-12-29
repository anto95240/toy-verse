"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createCustomSeries,
  removeCustomSeries,
  updateSeriesInToys,
} from "@/app/actions/referential";
import type {
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
} from "@/types/organize";

interface InAppFilmsTabProps {
  seriesList: OrganizeSeriesItem[];
  franchises: OrganizeFranchiseItem[];
  onNotify: (type: "success" | "error", message: string) => void;
}

export function InAppFilmsTab({
  seriesList,
  franchises,
  onNotify,
}: InAppFilmsTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newFilmName, setNewFilmName] = useState("");
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [mergeTargetSlug, setMergeTargetSlug] = useState("");
  const [convertParentId, setConvertParentId] = useState("");
  const [clearAfterConvert, setClearAfterConvert] = useState(false);

  const sortedFranchises = useMemo(
    () => [...franchises].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [franchises]
  );

  const visibleSeries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return seriesList;
    return seriesList.filter((s) =>
      [s.name, ...s.sampleToys, ...s.linkedFranchises.map((f) => f.name)]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [seriesList, search]);

  function startManage(item: OrganizeSeriesItem) {
    setOpenSlug(item.slug);
    setDraftName(item.name);
    setMergeTargetSlug("");
    setConvertParentId(item.linkedFranchises[0]?.id ?? "");
    setClearAfterConvert(false);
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
        setOpenSlug(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleMergeFilm(item: OrganizeSeriesItem) {
    const target = seriesList.find((s) => s.slug === mergeTargetSlug);
    if (!target) return;
    startTransition(async () => {
      const res = await updateSeriesInToys({
        sourceSlug: item.slug,
        newSeriesName: target.name,
      });
      if (res.success) {
        onNotify(
          "success",
          `« ${item.name} » regroupé avec « ${target.name} » (${res.data.updatedCount} jouet(s)).`
        );
        setOpenSlug(null);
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
          `« ${draftName.trim()} » associé en Franchise (${res.data.updatedCount} jouet(s)).`
        );
        setOpenSlug(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleCreateFilm(e: React.FormEvent) {
    e.preventDefault();
    if (!newFilmName.trim()) return;
    startTransition(async () => {
      const res = await createCustomSeries(newFilmName.trim());
      if (res.success) {
        onNotify("success", `Film « ${res.data.name} » ajouté.`);
        setNewFilmName("");
        setShowCreate(false);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleDeleteEmptyFilm(item: OrganizeSeriesItem) {
    startTransition(async () => {
      const res = await removeCustomSeries(item.slug);
      if (res.success) {
        onNotify("success", `« ${item.name} » retiré.`);
        setOpenSlug(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground flex-1 min-w-[220px]">
            Ajoutez de nouveaux titres de <strong className="text-foreground">Films / Séries</strong>,
            harmonisez vos titres, regroupez deux variantes identiques ensemble ou passez un titre en{" "}
            <strong className="text-foreground">Franchise</strong>.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:bg-primary/90 shrink-0"
          >
            {showCreate ? "Fermer" : "+ Ajouter un film / série"}
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreateFilm}
            className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60"
          >
            <input
              value={newFilmName}
              onChange={(e) => setNewFilmName(e.target.value)}
              autoComplete="off"
              data-lpignore="true"
              suppressHydrationWarning
              placeholder="Nom du film ou de la série (ex. Vice-Versa, Toy Story 2…)"
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground"
            />
            <button
              type="submit"
              disabled={isPending || !newFilmName.trim()}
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
          placeholder="Filtrer un film ou une série…"
          className="w-full px-3.5 py-2 rounded-xl border border-border bg-secondary/60 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      <div className="space-y-2.5">
        {visibleSeries.map((item) => {
          const isOpen = openSlug === item.slug;
          const mergeTarget = seriesList.find((s) => s.slug === mergeTargetSlug);
          const otherSeries = seriesList.filter((s) => s.slug !== item.slug);

          return (
            <div
              key={item.slug}
              className="rounded-2xl border border-border/60 bg-card px-4 py-3.5 space-y-3 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground text-sm">
                      {item.name}
                    </span>
                    <span className="text-xs bg-secondary text-secondary-foreground px-2.5 py-0.5 rounded-full font-medium">
                      {item.toyCount} jouet{item.toyCount > 1 ? "s" : ""}
                    </span>
                    {item.linkedFranchises.slice(0, 3).map((f) => (
                      <span
                        key={f.id}
                        className="text-[11px] bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-full font-medium"
                      >
                        {f.name}
                      </span>
                    ))}
                  </div>
                  {item.sampleToys.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      Ex. : {item.sampleToys.join(", ")}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => (isOpen ? setOpenSlug(null) : startManage(item))}
                  className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground shrink-0 transition-colors"
                >
                  {isOpen ? "Fermer" : "Gérer"}
                </button>
              </div>

              {isOpen && (
                <div className="pt-3 border-t border-border/60 space-y-3 text-xs">
                  {/* Renommer */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      placeholder="Nouveau nom du film / série"
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                    />
                    <button
                      type="button"
                      onClick={() => handleRename(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
                    >
                      Renommer ({item.toyCount})
                    </button>
                    {item.toyCount === 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteEmptyFilm(item)}
                        disabled={isPending}
                        className="px-3 py-1.5 rounded-xl bg-destructive/15 text-destructive hover:bg-destructive/25 font-semibold"
                      >
                        Supprimer
                      </button>
                    )}
                  </div>

                  {/* Regrouper deux films identiques */}
                  {otherSeries.length > 0 && (
                    <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-2">
                      <div className="font-semibold text-foreground">
                        Regrouper deux films ensemble
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <div className="px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/20 text-foreground">
                          <span className="block text-[10px] uppercase text-muted-foreground">
                            Titre remplacé
                          </span>
                          <strong>{item.name}</strong> ({item.toyCount})
                        </div>
                        <span className="text-muted-foreground font-bold text-center">
                          → vers →
                        </span>
                        <select
                          value={mergeTargetSlug}
                          onChange={(e) => setMergeTargetSlug(e.target.value)}
                          suppressHydrationWarning
                          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-foreground"
                        >
                          <option value="">— Choisir le film à conserver —</option>
                          {otherSeries.map((cand) => (
                            <option key={cand.slug} value={cand.slug}>
                              Garder : {cand.name} ({cand.toyCount})
                            </option>
                          ))}
                        </select>
                      </div>
                      {mergeTarget && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="text-muted-foreground">
                            Les <strong>{item.toyCount} jouet(s)</strong> de{" "}
                            <strong>{item.name}</strong> passeront sur{" "}
                            <strong>{mergeTarget.name}</strong>.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleMergeFilm(item)}
                            disabled={isPending}
                            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-50"
                          >
                            Confirmer le regroupement
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Passer en Franchise */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                    <select
                      value={convertParentId}
                      onChange={(e) => setConvertParentId(e.target.value)}
                      suppressHydrationWarning
                      className="px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                    >
                      <option value="">— Univers racine (aucun parent) —</option>
                      {sortedFranchises.map((f) => (
                        <option key={f.id} value={f.id}>
                          Parent : {f.name}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-1.5 text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clearAfterConvert}
                        onChange={(e) => setClearAfterConvert(e.target.checked)}
                        suppressHydrationWarning
                        className="rounded border-border"
                      />
                      Retirer ensuite du champ Film
                    </label>
                    <button
                      type="button"
                      onClick={() => handleConvertToFranchise(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-semibold disabled:opacity-50"
                    >
                      Passer en Franchise
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {visibleSeries.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
            Aucun film / série trouvé.
          </div>
        )}
      </div>
    </div>
  );
}
