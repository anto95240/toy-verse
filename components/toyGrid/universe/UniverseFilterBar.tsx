"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faSearch, faTimes } from "@fortawesome/free-solid-svg-icons";
import ToySortControls from "@/components/toyGrid/ToySortControls";
import { RECENT_DAYS_OPTIONS, type RecentDays } from "@/utils/recentToys";
import type { NewTabScope } from "@/utils/toyCompleteness";
import type { SortCriteria } from "@/utils/themeViewQuery";
import type { Theme } from "@/types/theme";

interface UniverseFilterBarProps {
  universeName: string;
  totalUniverseCount: number;
  tab: "collection" | "wishlist" | "new";
  onTabChange: (tab: "collection" | "wishlist" | "new") => void;
  tabCounts: { collection: number; wishlist: number; recent: number };
  newScope: NewTabScope;
  onNewScopeChange: (scope: NewTabScope) => void;
  recentDays: RecentDays;
  onRecentDaysChange: (days: RecentDays) => void;
  themePills: Array<{ theme: Theme; slug: string; count: number }>;
  selectedThemeSlug: string;
  onSelectThemeSlug: (slug: string) => void;
  activeThemeName: string | null;
  childUniverses: Array<{ id: string; name: string; slug: string }>;
  selectedChildId: string;
  onSelectChildId: (id: string) => void;
  characterOptions: Array<{ id: string; name: string; count: number }>;
  selectedCharacterId: string;
  onSelectCharacterId: (id: string) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  exposedOnly: boolean | null;
  onExposedOnlyChange: (val: boolean | null) => void;
  sortCriteria: SortCriteria;
  setSortCriteria: (s: SortCriteria) => void;
  itemsPerPage: number;
  setItemsPerPage: (n: number) => void;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  totalItems: number;
  onContextualAdd: () => void;
}

export function UniverseFilterBar({
  universeName,
  totalUniverseCount,
  tab,
  onTabChange,
  tabCounts,
  newScope,
  onNewScopeChange,
  recentDays,
  onRecentDaysChange,
  themePills,
  selectedThemeSlug,
  onSelectThemeSlug,
  activeThemeName,
  childUniverses,
  selectedChildId,
  onSelectChildId,
  characterOptions,
  selectedCharacterId,
  onSelectCharacterId,
  searchQuery,
  onSearchQueryChange,
  exposedOnly,
  onExposedOnlyChange,
  sortCriteria,
  setSortCriteria,
  itemsPerPage,
  setItemsPerPage,
  currentPage,
  setCurrentPage,
  totalPages,
  totalItems,
  onContextualAdd,
}: UniverseFilterBarProps) {
  return (
    <div className="bg-card border border-border/60 rounded-2xl p-4 space-y-4 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex p-1 bg-secondary/60 rounded-xl border border-border/50">
            <button
              type="button"
              onClick={() => onTabChange("collection")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold transition-all ${
                tab === "collection"
                  ? "bg-background text-primary shadow-sm ring-1 ring-border/50"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Collection
              <span className="text-xs opacity-75">({tabCounts.collection})</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange("wishlist")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold transition-all ${
                tab === "wishlist"
                  ? "bg-background text-pink-500 shadow-sm ring-1 ring-border/50"
                  : "text-muted-foreground hover:text-pink-500"
              }`}
            >
              Wishlist
              <span className="text-xs opacity-75">({tabCounts.wishlist})</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange("new")}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold transition-all ${
                tab === "new"
                  ? "bg-background text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-border/50"
                  : "text-muted-foreground hover:text-emerald-600"
              }`}
            >
              New
              <span className="text-xs opacity-75">({tabCounts.recent})</span>
            </button>
          </div>

          {tab === "new" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex p-1 bg-secondary/50 rounded-xl border border-border/50">
                {(
                  [
                    { id: "all", label: "Tout" },
                    { id: "recent", label: "Récents" },
                    { id: "incomplete", label: "À compléter" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onNewScopeChange(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      newScope === opt.id
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {newScope !== "incomplete" && (
                <div className="flex p-1 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                  {RECENT_DAYS_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onRecentDaysChange(d)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        recentDays === d
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {d}j
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onContextualAdd}
          className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 shadow-sm transition-all self-start lg:self-auto"
        >
          <FontAwesomeIcon icon={faPlus} />
          {activeThemeName ? `Ajouter un ${activeThemeName}` : `Ajouter dans ${universeName}`}
        </button>
      </div>

      {/* Pilules par thème */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
        <button
          type="button"
          onClick={() => onSelectThemeSlug("")}
          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
            !selectedThemeSlug
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-secondary/60 text-muted-foreground border-border/50 hover:text-foreground"
          }`}
        >
          Tous ({totalUniverseCount})
        </button>
        {themePills.map((tp) => {
          const isSelected = selectedThemeSlug === tp.slug;
          return (
            <button
              key={tp.theme.id}
              type="button"
              onClick={() => onSelectThemeSlug(isSelected ? "" : tp.slug)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                isSelected
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-secondary/60 text-muted-foreground border-border/50 hover:text-foreground"
              }`}
            >
              {tp.theme.name} ({tp.count})
            </button>
          );
        })}
      </div>

      {childUniverses.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground font-medium mr-1">Sous-univers :</span>
          <button
            type="button"
            onClick={() => onSelectChildId("all")}
            className={`px-2.5 py-1 rounded-lg border ${
              selectedChildId === "all"
                ? "bg-secondary text-foreground border-primary/40 font-bold"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            Tous
          </button>
          {childUniverses.map((child) => (
            <button
              key={child.id}
              type="button"
              onClick={() =>
                onSelectChildId(selectedChildId === child.id ? "all" : child.id)
              }
              className={`px-2.5 py-1 rounded-lg border ${
                selectedChildId === child.id
                  ? "bg-secondary text-foreground border-primary/40 font-bold"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {child.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-border/40">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial min-w-[210px]">
            <FontAwesomeIcon
              icon={faSearch}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              autoComplete="off"
              data-lpignore="true"
              suppressHydrationWarning
              placeholder="Rechercher dans cet univers..."
              className="w-full pl-8 pr-8 py-2 text-sm bg-secondary border border-border/50 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange("")}
                aria-label="Effacer"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <FontAwesomeIcon icon={faTimes} className="text-xs" />
              </button>
            )}
          </div>

          {characterOptions.length > 0 && (
            <select
              value={selectedCharacterId}
              onChange={(e) => onSelectCharacterId(e.target.value)}
              suppressHydrationWarning
              aria-label="Filtrer par personnage"
              className="px-3 py-2 text-xs sm:text-sm bg-secondary border border-border/50 rounded-xl text-foreground focus:ring-2 focus:ring-primary/20 outline-none"
            >
              <option value="all">Tous les personnages ({characterOptions.length})</option>
              {characterOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          )}

          <div className="flex p-1 bg-secondary/50 rounded-xl border border-border/50">
            {(
              [
                { id: null, label: "Tous", title: "Tous les jouets" },
                { id: true, label: "Exposés", title: "Jouets exposés" },
                { id: false, label: "Rangés", title: "Jouets non exposés" },
              ] as const
            ).map((opt) => (
              <button
                key={String(opt.id)}
                type="button"
                title={opt.title}
                onClick={() => onExposedOnlyChange(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                  exposedOnly === opt.id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <ToySortControls
          sortCriteria={sortCriteria}
          setSortCriteria={setSortCriteria}
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          totalPages={totalPages}
          totalItems={totalItems}
        />
      </div>
    </div>
  );
}
