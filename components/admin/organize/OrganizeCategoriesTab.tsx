"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reclassifyCategoryToToys } from "@/app/actions/referential";
import type {
  OrganizeCategoryItem,
  OrganizeFranchiseItem,
} from "@/types/organize";

export type CategoryTargetKind = "keep" | "series" | "franchise" | "universe";

type RowDraft = {
  kind: CategoryTargetKind;
  targetName: string;
  parentFranchiseId: string;
  selected: boolean;
};

interface OrganizeCategoriesTabProps {
  categories: OrganizeCategoryItem[];
  franchises: OrganizeFranchiseItem[];
  onNotify: (type: "success" | "error", message: string) => void;
}

const KIND_OPTIONS: Array<{
  kind: CategoryTargetKind;
  label: string;
  hint: string;
  activeCls: string;
}> = [
  {
    kind: "keep",
    label: "Format / Type",
    hint: "Garder en sous-catégorie (ex. Côté lumineux, Côté obscur, Articulée)",
    activeCls: "bg-emerald-600 text-white border-emerald-500",
  },
  {
    kind: "series",
    label: "Film / Série",
    hint: "Déplacer vers le champ Film / Série et retirer de Format / Type",
    activeCls: "bg-blue-600 text-white border-blue-500",
  },
  {
    kind: "franchise",
    label: "Franchise",
    hint: "Convertir en sous-franchise rattachée à un univers parent (ex. Toy Story → Disney)",
    activeCls: "bg-indigo-600 text-white border-indigo-500",
  },
  {
    kind: "universe",
    label: "Univers",
    hint: "Convertir en grand univers racine sans parent",
    activeCls: "bg-purple-600 text-white border-purple-500",
  },
];

export function OrganizeCategoriesTab({
  categories,
  franchises,
  onNotify,
}: OrganizeCategoriesTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [universeFilter, setUniverseFilter] = useState<string>("all");
  const [includeRoots, setIncludeRoots] = useState(false);
  const [onlyWithToys, setOnlyWithToys] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});

  const getDraft = (item: OrganizeCategoryItem): RowDraft =>
    drafts[item.id] ?? {
      kind: "keep",
      targetName: item.name,
      parentFranchiseId: item.linkedFranchises[0]?.id ?? "",
      selected: false,
    };

  const patchDraft = (item: OrganizeCategoryItem, patch: Partial<RowDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [item.id]: { ...getDraft(item), ...patch },
    }));
  };

  const sortedFranchises = useMemo(
    () => [...franchises].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [franchises]
  );

  const visibleCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (!includeRoots && !c.isSubcategory) return false;
      if (onlyWithToys && c.toyCount === 0) return false;
      if (universeFilter === "none" && c.linkedFranchises.length > 0) return false;
      if (
        universeFilter !== "all" &&
        universeFilter !== "none" &&
        !c.linkedFranchises.some((f) => f.id === universeFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = [
          c.name,
          c.parentName ?? "",
          ...c.sampleToys,
          ...c.linkedFranchises.map((f) => f.name),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categories, includeRoots, onlyWithToys, universeFilter, search]);

  const actionableSelected = useMemo(
    () =>
      visibleCategories.filter((c) => {
        const d = drafts[c.id];
        return d?.selected && d.kind !== "keep" && d.targetName.trim().length > 0;
      }),
    [visibleCategories, drafts]
  );

  async function applyOne(item: OrganizeCategoryItem, d: RowDraft) {
    if (d.kind === "keep") return { ok: true, count: 0 };
    const cleanName = d.targetName.trim();
    if (!cleanName) return { ok: false, error: `Nom vide pour ${item.name}` };

    const res = await reclassifyCategoryToToys({
      sourceCategoryId: item.id,
      setSeries: d.kind === "series" ? cleanName : null,
      preserveExistingSeries: false,
      franchiseAction:
        d.kind === "franchise" || d.kind === "universe" ? "create" : "none",
      newFranchiseName:
        d.kind === "franchise" || d.kind === "universe" ? cleanName : null,
      newFranchiseParentId:
        d.kind === "franchise" ? d.parentFranchiseId || null : null,
      categoryCleanup: "remove",
      archiveSourceCategory: true,
    });

    if (!res.success) return { ok: false, error: res.error };
    return { ok: true, count: res.data.updatedCount };
  }

  function handleApplySingle(item: OrganizeCategoryItem) {
    const d = getDraft(item);
    if (d.kind === "keep") return;
    startTransition(async () => {
      const result = await applyOne(item, d);
      if (result.ok) {
        onNotify(
          "success",
          `« ${item.name} » reclassé (${result.count} jouet(s) mis à jour).`
        );
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        router.refresh();
      } else {
        onNotify("error", result.error || "Erreur lors du reclassement");
      }
    });
  }

  function handleApplyBatch() {
    if (actionableSelected.length === 0) return;
    startTransition(async () => {
      let totalToys = 0;
      let processed = 0;
      for (const item of actionableSelected) {
        const d = getDraft(item);
        const res = await applyOne(item, d);
        if (!res.ok) {
          onNotify("error", res.error || `Échec sur ${item.name}`);
          router.refresh();
          return;
        }
        processed += 1;
        totalToys += res.count ?? 0;
      }
      setDrafts({});
      onNotify(
        "success",
        `${processed} sous-catégorie(s) reclassée(s) (${totalToys} mise(s) à jour de jouet).`
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <p className="text-xs text-gray-300">
          Choisissez pour chaque sous-catégorie si elle doit rester un{" "}
          <strong className="text-emerald-300">Format / Type</strong> (ex.{" "}
          <em>Côté lumineux</em>, <em>Côté obscur</em>), passer en{" "}
          <strong className="text-blue-300">Film / Série</strong>, devenir une{" "}
          <strong className="text-indigo-300">Franchise</strong> ou un{" "}
          <strong className="text-purple-300">Univers</strong>.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoComplete="off"
            data-lpignore="true"
            suppressHydrationWarning
            placeholder="Filtrer (ex. Toy Story, Côté obscur, Buzz…)"
            className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-white/15 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <select
            value={universeFilter}
            onChange={(e) => setUniverseFilter(e.target.value)}
            suppressHydrationWarning
            className="px-3 py-2 rounded-lg border border-white/15 bg-gray-800 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="all">Tous les univers</option>
            <option value="none">Sans univers associé</option>
            {sortedFranchises.map((f) => (
              <option key={f.id} value={f.id}>
                Univers : {f.name} ({f.toyCount})
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWithToys}
              onChange={(e) => setOnlyWithToys(e.target.checked)}
              suppressHydrationWarning
              className="rounded border-white/30 bg-white/10"
            />
            Avec jouets uniquement
          </label>
          <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeRoots}
              onChange={(e) => setIncludeRoots(e.target.checked)}
              suppressHydrationWarning
              className="rounded border-white/30 bg-white/10"
            />
            Inclure catégories racines
          </label>
        </div>

        {actionableSelected.length > 0 && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-blue-500/15 border border-blue-400/30">
            <span className="text-xs text-blue-200 font-medium">
              {actionableSelected.length} ligne(s) cochée(s) prête(s) à être reclassée(s)
            </span>
            <button
              type="button"
              onClick={handleApplyBatch}
              disabled={isPending}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all disabled:opacity-50"
            >
              {isPending
                ? "Application..."
                : `Tout appliquer (${actionableSelected.length})`}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {visibleCategories.map((item) => {
          const d = getDraft(item);
          const isModified = d.kind !== "keep";

          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3.5 transition-all space-y-3 ${
                isModified
                  ? "border-blue-400/40 bg-blue-500/5"
                  : "border-white/10 bg-white/5"
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={d.selected}
                    onChange={(e) => patchDraft(item, { selected: e.target.checked })}
                    disabled={isPending || d.kind === "keep"}
                    suppressHydrationWarning
                    title={
                      d.kind === "keep"
                        ? "Choisissez d'abord Film / Franchise / Univers pour cocher"
                        : "Inclure dans le traitement groupé"
                    }
                    className="mt-1 rounded border-white/30 bg-white/10 disabled:opacity-30"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.parentName && (
                        <span className="text-xs text-gray-400">
                          {item.parentName} ›
                        </span>
                      )}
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

                {/* Sélecteur 4 choix */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {KIND_OPTIONS.map((opt) => (
                    <button
                      key={opt.kind}
                      type="button"
                      title={opt.hint}
                      disabled={isPending}
                      onClick={() =>
                        patchDraft(item, {
                          kind: opt.kind,
                          selected: opt.kind !== "keep",
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        d.kind === opt.kind
                          ? opt.activeCls
                          : "bg-white/5 text-gray-300 border-white/15 hover:bg-white/10"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {isModified && (
                <div className="flex flex-wrap items-center gap-2.5 pl-7 pt-2 border-t border-white/10">
                  <input
                    value={d.targetName}
                    onChange={(e) => patchDraft(item, { targetName: e.target.value })}
                    autoComplete="off"
                    data-lpignore="true"
                    suppressHydrationWarning
                    placeholder="Nom corrigé (ex. 101 Dalmatiens)"
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                  {d.kind === "franchise" && (
                    <select
                      value={d.parentFranchiseId}
                      onChange={(e) =>
                        patchDraft(item, { parentFranchiseId: e.target.value })
                      }
                      suppressHydrationWarning
                      className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    >
                      <option value="">— Univers parent (optionnel) —</option>
                      {sortedFranchises.map((f) => (
                        <option key={f.id} value={f.id}>
                          Parent : {f.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => handleApplySingle(item)}
                    disabled={isPending || !d.targetName.trim()}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all disabled:opacity-50"
                  >
                    Appliquer ({item.toyCount})
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {visibleCategories.length === 0 && (
          <p className="text-center text-gray-500 py-8 text-sm">
            Aucune sous-catégorie ne correspond à ce filtre.
          </p>
        )}
      </div>
    </div>
  );
}
