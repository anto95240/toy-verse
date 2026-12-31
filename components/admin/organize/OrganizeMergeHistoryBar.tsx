"use client";

import React, { useTransition } from "react";
import { useRouter } from "next/navigation";
import { unmergeReferentialEntities } from "@/app/actions/referential";
import type { MergeHistoryEntry } from "@/types/organize";

interface OrganizeMergeHistoryBarProps {
  entries: MergeHistoryEntry[];
  onNotify: (type: "success" | "error", message: string) => void;
}

export function OrganizeMergeHistoryBar({
  entries,
  onNotify,
}: OrganizeMergeHistoryBarProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const franchiseMerges = entries.filter((e) => e.entityType === "franchise");
  if (franchiseMerges.length === 0) return null;

  function handleUnmerge(entry: MergeHistoryEntry) {
    startTransition(async () => {
      const res = await unmergeReferentialEntities(entry.id);
      if (res.success) {
        onNotify(
          "success",
          `« ${entry.sourceName} » restauré (${res.data.restoredCount} jouet(s) rétablis).`
        );
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  return (
    <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-amber-200">
          Fusions récentes ({franchiseMerges.length}) — annulables en 1 clic
        </p>
      </div>
      <div className="space-y-1.5">
        {franchiseMerges.slice(0, 5).map((entry) => (
          <div
            key={entry.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/25 px-3 py-2 text-xs"
          >
            <span className="text-gray-200">
              <strong className="text-white">{entry.sourceName}</strong> → fusionné
              dans <strong className="text-white">{entry.targetName}</strong>{" "}
              <span className="text-gray-400">
                ({entry.migratedToyIds.length} jouet
                {entry.migratedToyIds.length > 1 ? "s" : ""})
              </span>
            </span>
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleUnmerge(entry)}
              className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/30 font-semibold transition-all disabled:opacity-50"
            >
              Défusionner
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
