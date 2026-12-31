"use client";

import React, { useMemo, useState } from "react";
import type {
  MergeHistoryEntry,
  OrganizeCategoryItem,
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
} from "@/types/organize";
import { OrganizeCategoriesTab } from "./OrganizeCategoriesTab";
import { OrganizeFranchisesTab } from "./OrganizeFranchisesTab";
import { OrganizeSeriesTab } from "./OrganizeSeriesTab";

type OrganizeTabKey = "universes" | "franchises" | "series" | "categories";

interface OrganizeWorkspaceClientProps {
  categories: OrganizeCategoryItem[];
  franchises: OrganizeFranchiseItem[];
  seriesList: OrganizeSeriesItem[];
  mergeHistory?: MergeHistoryEntry[];
}

export function OrganizeWorkspaceClient({
  categories,
  franchises,
  seriesList,
  mergeHistory = [],
}: OrganizeWorkspaceClientProps) {
  const [tab, setTab] = useState<OrganizeTabKey>("universes");
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const universeItems = useMemo(
    () => franchises.filter((f) => !f.parentId),
    [franchises]
  );
  const subFranchiseItems = useMemo(
    () => franchises.filter((f) => !!f.parentId),
    [franchises]
  );
  const subcategoryCount = useMemo(
    () => categories.filter((c) => c.isSubcategory && c.toyCount > 0).length,
    [categories]
  );
  const rootCategories = useMemo(
    () => categories.filter((c) => !c.isSubcategory),
    [categories]
  );

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">
          Organiser selon les 4 niveaux
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          1 onglet par type : <strong>Univers</strong> → <strong>Franchises</strong> →{" "}
          <strong>Films &amp; Séries</strong> → <strong>Format / Type</strong>.
        </p>
      </div>

      {notification && (
        <div
          className={`px-4 py-3 rounded-lg text-sm font-medium ${
            notification.type === "success"
              ? "bg-green-500/20 border border-green-400/30 text-green-300"
              : "bg-red-500/20 border border-red-400/30 text-red-300"
          }`}
        >
          {notification.message}
        </div>
      )}

      {/* 4 onglets : 1 par type */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab("universes")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            tab === "universes"
              ? "bg-purple-600 text-white"
              : "bg-white/5 text-gray-300 hover:bg-white/10"
          }`}
        >
          1. Univers ({universeItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("franchises")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            tab === "franchises"
              ? "bg-indigo-600 text-white"
              : "bg-white/5 text-gray-300 hover:bg-white/10"
          }`}
        >
          2. Franchises ({subFranchiseItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("series")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            tab === "series"
              ? "bg-blue-600 text-white"
              : "bg-white/5 text-gray-300 hover:bg-white/10"
          }`}
        >
          3. Films &amp; Séries ({seriesList.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
            tab === "categories"
              ? "bg-emerald-600 text-white"
              : "bg-white/5 text-gray-300 hover:bg-white/10"
          }`}
        >
          4. Format / Type ({subcategoryCount})
        </button>
      </div>

      {tab === "universes" && (
        <OrganizeFranchisesTab
          scope="universes"
          items={universeItems}
          allFranchises={franchises}
          rootCategories={rootCategories}
          mergeHistory={mergeHistory}
          onNotify={notify}
        />
      )}

      {tab === "franchises" && (
        <OrganizeFranchisesTab
          scope="franchises"
          items={subFranchiseItems}
          allFranchises={franchises}
          rootCategories={rootCategories}
          mergeHistory={mergeHistory}
          onNotify={notify}
        />
      )}

      {tab === "series" && (
        <OrganizeSeriesTab
          seriesList={seriesList}
          franchises={franchises}
          rootCategories={rootCategories}
          onNotify={notify}
        />
      )}

      {tab === "categories" && (
        <OrganizeCategoriesTab
          categories={categories}
          franchises={franchises}
          onNotify={notify}
        />
      )}
    </div>
  );
}
