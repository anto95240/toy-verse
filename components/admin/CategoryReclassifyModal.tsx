"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { BaseEntity } from "@/hooks/admin/useReferentialClient";
import { reclassifyCategoryToToys } from "@/app/actions/referential";

interface CategoryReclassifyModalProps {
  category: BaseEntity | null;
  allCategories: BaseEntity[];
  franchises: BaseEntity[];
  toyCount: number;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export function CategoryReclassifyModal({
  category,
  allCategories,
  franchises,
  toyCount,
  onClose,
  onSuccess,
  onError,
}: CategoryReclassifyModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [copyToSeries, setCopyToSeries] = useState(true);
  const [seriesName, setSeriesName] = useState("");
  const [preserveExistingSeries, setPreserveExistingSeries] = useState(true);

  const [assignFranchise, setAssignFranchise] = useState(false);
  const [franchiseMode, setFranchiseMode] = useState<"create" | "existing">("create");
  const [newFranchiseName, setNewFranchiseName] = useState("");
  const [newFranchiseParentId, setNewFranchiseParentId] = useState("");
  const [existingFranchiseId, setExistingFranchiseId] = useState("");

  const [categoryCleanup, setCategoryCleanup] = useState<"remove" | "replace" | "keep">("remove");
  const [replacementCategoryId, setReplacementCategoryId] = useState("");
  const [archiveSourceCategory, setArchiveSourceCategory] = useState(true);

  useEffect(() => {
    if (!category) return;
    setCopyToSeries(true);
    setSeriesName(category.name);
    setPreserveExistingSeries(true);
    setAssignFranchise(false);
    setFranchiseMode("create");
    setNewFranchiseName(category.name);
    setNewFranchiseParentId("");
    setExistingFranchiseId("");
    setCategoryCleanup("remove");
    setReplacementCategoryId("");
    setArchiveSourceCategory(true);
  }, [category]);

  useEffect(() => {
    if (!category) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [category, isPending, onClose]);

  const activeFranchises = useMemo(
    () =>
      franchises
        .filter((f) => f.active)
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [franchises]
  );

  const replacementOptions = useMemo(() => {
    if (!category) return [];
    const byId = new Map(allCategories.map((c) => [c.id, c]));
    return allCategories
      .filter((c) => c.active && c.id !== category.id)
      .map((c) => {
        const parent = c.parent_id ? byId.get(c.parent_id) : null;
        return {
          id: c.id,
          label: parent ? `${parent.name} → ${c.name}` : c.name,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, "fr"));
  }, [allCategories, category]);

  if (!category) return null;

  const canSubmit =
    !isPending &&
    (!copyToSeries || seriesName.trim().length > 0) &&
    (!assignFranchise ||
      (franchiseMode === "existing"
        ? existingFranchiseId.length > 0
        : newFranchiseName.trim().length > 0)) &&
    (categoryCleanup !== "replace" || replacementCategoryId.length > 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!category || !canSubmit) return;

    startTransition(async () => {
      const result = await reclassifyCategoryToToys({
        sourceCategoryId: category.id,
        setSeries: copyToSeries ? seriesName.trim() : null,
        preserveExistingSeries,
        franchiseAction: assignFranchise ? franchiseMode : "none",
        existingFranchiseId:
          assignFranchise && franchiseMode === "existing" ? existingFranchiseId : null,
        newFranchiseName:
          assignFranchise && franchiseMode === "create" ? newFranchiseName.trim() : null,
        newFranchiseParentId:
          assignFranchise && franchiseMode === "create" && newFranchiseParentId
            ? newFranchiseParentId
            : null,
        categoryCleanup,
        replacementCategoryId:
          categoryCleanup === "replace" ? replacementCategoryId : null,
        archiveSourceCategory: categoryCleanup !== "keep" && archiveSourceCategory,
      });

      if (result.success) {
        onSuccess(
          `"${category.name}" reclassé sur ${result.data.updatedCount} jouet(s).`
        );
        router.refresh();
        onClose();
      } else {
        onError(result.error);
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={() => !isPending && onClose()}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              Reclasser « {category.name} »
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              {toyCount} jouet{toyCount > 1 ? "s" : ""} de votre collection utilisent actuellement cette catégorie.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="text-gray-400 hover:text-white text-sm px-2 py-1 rounded hover:bg-white/10"
          >
            Fermer
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          {/* 1. Film / Série / Sous-univers */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-2.5">
            <label className="flex items-center gap-2 font-medium text-white cursor-pointer">
              <input
                type="checkbox"
                checked={copyToSeries}
                onChange={(e) => setCopyToSeries(e.target.checked)}
                className="rounded border-white/30 bg-white/10 text-blue-500"
              />
              Déplacer vers « Film / Série / Sous-univers »
            </label>
            {copyToSeries && (
              <div className="pl-6 space-y-2">
                <input
                  value={seriesName}
                  onChange={(e) => setSeriesName(e.target.value)}
                  placeholder="Ex: Toy Story, Winnie l'ourson..."
                  className="w-full px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveExistingSeries}
                    onChange={(e) => setPreserveExistingSeries(e.target.checked)}
                    className="rounded border-white/30 bg-white/10 text-blue-500"
                  />
                  Ne pas écraser si « Film / Série » est déjà rempli sur le jouet
                </label>
              </div>
            )}
          </div>

          {/* 2. Univers / Franchise */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-2.5">
            <label className="flex items-center gap-2 font-medium text-white cursor-pointer">
              <input
                type="checkbox"
                checked={assignFranchise}
                onChange={(e) => setAssignFranchise(e.target.checked)}
                className="rounded border-white/30 bg-white/10 text-blue-500"
              />
              Associer aussi à un « Univers / Franchise »
            </label>
            {assignFranchise && (
              <div className="pl-6 space-y-2.5">
                <p className="text-xs text-gray-400">
                  La franchise sera ajoutée sans retirer les univers déjà présents (ex: Disney).
                </p>
                <div className="flex gap-4 text-xs text-gray-200">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="franchiseMode"
                      checked={franchiseMode === "create"}
                      onChange={() => setFranchiseMode("create")}
                    />
                    Créer / résoudre
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="franchiseMode"
                      checked={franchiseMode === "existing"}
                      onChange={() => setFranchiseMode("existing")}
                    />
                    Franchise existante
                  </label>
                </div>

                {franchiseMode === "create" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      value={newFranchiseName}
                      onChange={(e) => setNewFranchiseName(e.target.value)}
                      placeholder="Nom de la franchise"
                      className="px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    <select
                      value={newFranchiseParentId}
                      onChange={(e) => setNewFranchiseParentId(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    >
                      <option value="">— Univers parent (optionnel) —</option>
                      {activeFranchises.map((f) => (
                        <option key={f.id} value={f.id}>
                          Parent : {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <select
                    value={existingFranchiseId}
                    onChange={(e) => setExistingFranchiseId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  >
                    <option value="">— Choisir une franchise —</option>
                    {activeFranchises.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* 3. Nettoyage de la catégorie actuelle */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 space-y-2.5">
            <p className="font-medium text-white">Ancienne sous-catégorie (Format / Type)</p>
            <div className="space-y-1.5 text-xs text-gray-200">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="categoryCleanup"
                  checked={categoryCleanup === "remove"}
                  onChange={() => setCategoryCleanup("remove")}
                />
                Retirer « {category.name} » des jouets (conserve la catégorie principale)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="categoryCleanup"
                  checked={categoryCleanup === "replace"}
                  onChange={() => setCategoryCleanup("replace")}
                />
                Remplacer par un vrai Format / Type
              </label>
              {categoryCleanup === "replace" && (
                <select
                  value={replacementCategoryId}
                  onChange={(e) => setReplacementCategoryId(e.target.value)}
                  className="w-full mt-1 px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                >
                  <option value="">— Choisir la catégorie de remplacement —</option>
                  {replacementOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="categoryCleanup"
                  checked={categoryCleanup === "keep"}
                  onChange={() => setCategoryCleanup("keep")}
                />
                Conserver telle quelle
              </label>
            </div>

            {categoryCleanup !== "keep" && (
              <label className="flex items-center gap-2 pt-1 text-xs text-gray-300 cursor-pointer border-t border-white/10">
                <input
                  type="checkbox"
                  checked={archiveSourceCategory}
                  onChange={(e) => setArchiveSourceCategory(e.target.checked)}
                  className="rounded border-white/30 bg-white/10 text-blue-500"
                />
                Archiver « {category.name} » dans la liste des catégories après reclassement
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 text-sm transition-all disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-all disabled:opacity-50"
            >
              {isPending
                ? "Application..."
                : `Appliquer (${toyCount} jouet${toyCount > 1 ? "s" : ""})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
