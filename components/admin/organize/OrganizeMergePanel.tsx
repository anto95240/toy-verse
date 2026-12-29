"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  getToysForFranchiseSplit,
  mergeReferentialEntities,
  splitFranchiseToys,
} from "@/app/actions/referential";
import type {
  OrganizeFranchiseItem,
  SplitToyCandidate,
} from "@/types/organize";

interface OrganizeMergePanelProps {
  item: OrganizeFranchiseItem;
  allFranchises: OrganizeFranchiseItem[];
  rootUniverses: OrganizeFranchiseItem[];
  onDone: () => void;
  onNotify: (type: "success" | "error", message: string) => void;
}

export function OrganizeMergePanel({
  item,
  allFranchises,
  rootUniverses,
  onDone,
  onNotify,
}: OrganizeMergePanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [mergeTargetId, setMergeTargetId] = useState("");
  const [splitOpen, setSplitOpen] = useState(false);
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitToys, setSplitToys] = useState<SplitToyCandidate[]>([]);
  const [selectedToyIds, setSelectedToyIds] = useState<Set<string>>(new Set());
  const [splitName, setSplitName] = useState(item.aliases[0] ?? "");
  const [splitParentId, setSplitParentId] = useState("");
  const [removeSource, setRemoveSource] = useState(true);

  const candidates = allFranchises
    .filter((f) => f.id !== item.id)
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const selectedTarget = candidates.find((c) => c.id === mergeTargetId);

  function handleConfirmMerge() {
    if (!selectedTarget) return;
    startTransition(async () => {
      const res = await mergeReferentialEntities(
        "franchise",
        item.id,
        selectedTarget.id
      );
      if (res.success) {
        onNotify(
          "success",
          `« ${item.name} » fusionné dans « ${selectedTarget.name} ». Vous pouvez annuler à tout moment via Défusionner.`
        );
        onDone();
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  async function toggleSplitPanel() {
    if (splitOpen) {
      setSplitOpen(false);
      return;
    }
    setSplitOpen(true);
    if (splitToys.length === 0 && item.toyCount > 0) {
      setSplitLoading(true);
      const res = await getToysForFranchiseSplit(item.id);
      if (res.success) {
        setSplitToys(res.data);
      } else {
        onNotify("error", res.error);
      }
      setSplitLoading(false);
    }
  }

  function toggleToy(toyId: string) {
    setSelectedToyIds((prev) => {
      const next = new Set(prev);
      if (next.has(toyId)) next.delete(toyId);
      else next.add(toyId);
      return next;
    });
  }

  function handleSplitSubmit() {
    if (!splitName.trim() || selectedToyIds.size === 0) return;
    startTransition(async () => {
      const res = await splitFranchiseToys({
        sourceFranchiseId: item.id,
        toyIds: Array.from(selectedToyIds),
        newFranchiseName: splitName.trim(),
        parentFranchiseId: splitParentId || null,
        removeSourceFranchise: removeSource,
      });
      if (res.success) {
        onNotify(
          "success",
          `${res.data.updatedCount} jouet(s) séparés vers « ${splitName.trim()} ».`
        );
        onDone();
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  return (
    <div className="space-y-3 pt-2 border-t border-white/10">
      {/* 1. Fusionner un doublon (visuel clair source -> cible) */}
      <div className="rounded-lg border border-amber-400/20 bg-amber-500/5 p-3 space-y-2.5">
        <div className="text-xs font-semibold text-amber-200">
          Fusionner un doublon
        </div>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
          <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-400/25 text-red-200">
            <span className="block text-[10px] uppercase tracking-wide text-red-300/80">
              Entrée supprimée (archivée)
            </span>
            <strong className="text-white">{item.name}</strong>{" "}
            <span className="text-red-200/80">({item.toyCount} jouet{item.toyCount > 1 ? "s" : ""})</span>
          </div>
          <span className="text-gray-400 font-bold text-center">→ vers →</span>
          <div>
            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              suppressHydrationWarning
              aria-label={`Entrée conservée pour fusionner ${item.name}`}
              className="w-full px-3 py-2 rounded-lg border border-emerald-400/30 bg-gray-800 text-white text-xs"
            >
              <option value="">
                — Choisir l&apos;entrée à conserver —
              </option>
              {candidates.map((cand) => (
                <option key={cand.id} value={cand.id}>
                  Garder : {cand.name} ({cand.toyCount} jouet{cand.toyCount > 1 ? "s" : ""})
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedTarget && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/25 px-3 py-2 text-xs text-gray-200">
            <div className="space-y-0.5">
              <p>
                • <strong>{item.name}</strong> sera archivé et conservé en alias de{" "}
                <strong>{selectedTarget.name}</strong>.
              </p>
              <p>
                • Ses <strong>{item.toyCount} jouet{item.toyCount > 1 ? "s" : ""}</strong>{" "}
                passeront sur <strong>{selectedTarget.name}</strong> (annulable via <em>Défusionner</em>).
              </p>
            </div>
            <button
              type="button"
              onClick={handleConfirmMerge}
              disabled={isPending}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0 disabled:opacity-50"
            >
              Confirmer la fusion
            </button>
          </div>
        )}
      </div>

      {/* 2. Défusionner / Séparer manuellement (pour d'anciennes fusions) */}
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-gray-300">
            Besoin de séparer une ancienne fusion ou extraire des jouets ?
          </span>
          <button
            type="button"
            onClick={() => void toggleSplitPanel()}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-medium text-gray-200"
          >
            {splitOpen ? "Masquer" : "Séparer / Défusionner manuellement"}
          </button>
        </div>

        {splitOpen && (
          <div className="space-y-2.5 pt-2 border-t border-white/10 text-xs">
            {item.aliases.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-gray-400">Alias actuels :</span>
                {item.aliases.map((alias) => (
                  <button
                    key={alias}
                    type="button"
                    onClick={() => setSplitName(alias)}
                    className={`px-2 py-0.5 rounded-full border transition-all ${
                      splitName === alias
                        ? "bg-amber-500/25 border-amber-400/50 text-amber-200"
                        : "bg-white/5 border-white/15 text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    {alias}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={splitName}
                onChange={(e) => setSplitName(e.target.value)}
                autoComplete="off"
                data-lpignore="true"
                suppressHydrationWarning
                placeholder="Nom à restaurer / créer (ex. DC)"
                className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 text-white"
              />
              <select
                value={splitParentId}
                onChange={(e) => setSplitParentId(e.target.value)}
                suppressHydrationWarning
                className="px-3 py-1.5 rounded-lg border border-white/20 bg-gray-800 text-white"
              >
                <option value="">— Univers racine (aucun parent) —</option>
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
              <p className="text-gray-400">Chargement des jouets…</p>
            ) : splitToys.length > 0 ? (
              <div className="max-h-44 overflow-y-auto rounded-lg border border-white/10 bg-black/25 divide-y divide-white/5">
                {splitToys.map((t) => (
                  <label
                    key={t.id}
                    className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedToyIds.has(t.id)}
                      onChange={() => toggleToy(t.id)}
                      suppressHydrationWarning
                      className="rounded border-white/30 bg-white/10"
                    />
                    <span className="text-white truncate">{t.nom}</span>
                    {t.themeName && (
                      <span className="text-[11px] text-gray-400 ml-auto shrink-0">
                        {t.themeName}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-gray-400">Aucun jouet lié à cette entrée.</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={removeSource}
                  onChange={(e) => setRemoveSource(e.target.checked)}
                  suppressHydrationWarning
                  className="rounded border-white/30 bg-white/10"
                />
                Retirer « {item.name} » des jouets déplacés
              </label>
              <button
                type="button"
                onClick={handleSplitSubmit}
                disabled={isPending || !splitName.trim() || selectedToyIds.size === 0}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-50"
              >
                Défusionner les jouets cochés ({selectedToyIds.size})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
