"use client";

import React from "react";
import Link from "next/link"; 
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faFilter,
  faLayerGroup,
  faHeart,
  faClock,
  faChevronRight,
  faHome,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import type { ThemeTab } from "@/utils/themeViewQuery";
import { RECENT_DAYS_OPTIONS, type RecentDays } from "@/utils/recentToys";
import type { NewTabScope } from "@/utils/toyCompleteness";

interface ThemeHeaderProps {
  themeName: string;
  filteredToysCount: number;
  totalToysCount: number;
  showMobileFilters: boolean;
  onToggleMobileFilters: () => void;
  view: ThemeTab;
  onViewChange: (view: ThemeTab) => void;
  recentDays: RecentDays;
  onRecentDaysChange: (days: RecentDays) => void;
  newScope: NewTabScope;
  onNewScopeChange: (scope: NewTabScope) => void;
  recentCount?: number;
  wishlistCount?: number;
  children?: React.ReactNode;
  isSearchActive?: boolean;
  onClearSearch?: () => void;
}

export default function ThemeHeader({
  themeName,
  filteredToysCount,
  totalToysCount,
  showMobileFilters,
  onToggleMobileFilters,
  view,
  onViewChange,
  recentDays,
  onRecentDaysChange,
  newScope,
  onNewScopeChange,
  recentCount,
  wishlistCount,
  children,
  isSearchActive = false,
  onClearSearch,
}: ThemeHeaderProps) {
  return (
    <div className="top-16 z-30 -mx-4 md:-mx-8 px-4 md:px-8 py-4 mb-6 bg-background border-b border-border/40 shadow-sm">
      <div className="flex flex-col gap-4">
        
        <nav className="flex items-center text-sm text-muted-foreground">
          <Link 
            href="/home" 
            className="hover:text-primary transition-colors flex items-center gap-1"
          >
            <FontAwesomeIcon icon={faHome} className="w-3 h-3" />
            <span>Accueil</span>
          </Link>
          
          <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2 mx-2 opacity-50" />
          
          <span className="font-medium text-foreground truncate max-w-[200px]">
            {themeName}
          </span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-2xl md:text-3xl font-black bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text truncate">
              {themeName}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 shrink-0">
              {filteredToysCount} / {totalToysCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-start lg:self-auto max-w-full">
            <div className="flex flex-wrap sm:flex-nowrap p-1 bg-secondary/50 rounded-xl border border-border/50 max-w-full">
              <button
                onClick={() => onViewChange("collection")}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
                  view === "collection"
                    ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/50"
                }`}
              >
                <FontAwesomeIcon icon={faLayerGroup} />
                Collection
              </button>
              <button
                onClick={() => onViewChange("wishlist")}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
                  view === "wishlist"
                    ? "bg-background text-pink-500 shadow-sm ring-1 ring-border/50"
                    : "text-muted-foreground hover:text-pink-500 hover:bg-background/50"
                }`}
              >
                <FontAwesomeIcon icon={faHeart} />
                Wishlist
                {typeof wishlistCount === "number" && wishlistCount > 0 && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-500 font-semibold">
                    {wishlistCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => onViewChange("new")}
                className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
                  view === "new"
                    ? "bg-background text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-border/50"
                    : "text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-background/50"
                }`}
              >
                <FontAwesomeIcon icon={faClock} />
                New
                {typeof recentCount === "number" && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
                    {recentCount}
                  </span>
                )}
              </button>
            </div>

            {view === "new" && (
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center p-1 bg-secondary/50 rounded-xl border border-border/50"
                  role="group"
                  aria-label="Filtre de l'onglet New"
                >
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
                          ? "bg-background text-foreground shadow-sm ring-1 ring-border/50"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {newScope !== "incomplete" && (
                  <div
                    className="flex items-center p-1 bg-emerald-500/10 rounded-xl border border-emerald-500/20"
                    role="group"
                    aria-label="Période des ajouts récents"
                  >
                    {RECENT_DAYS_OPTIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => onRecentDaysChange(days)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          recentDays === days
                            ? "bg-emerald-600 text-white shadow-sm"
                            : "text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                        }`}
                      >
                        {days}j
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onToggleMobileFilters}
              className="2xl:hidden flex items-center justify-center gap-2 px-4 py-2.5 bg-secondary/80 hover:bg-secondary text-secondary-foreground rounded-xl text-sm font-bold transition-colors border border-border/50"
            >
              <FontAwesomeIcon icon={faFilter} />
              {showMobileFilters ? "Masquer les filtres" : "Afficher les filtres"}
            </button>
            
            {isSearchActive && onClearSearch && (
              <button
                onClick={onClearSearch}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-sm font-bold transition-colors border border-primary/30"
              >
                <FontAwesomeIcon icon={faTimes} className="w-4 h-4" />
                <span>Réinitialiser</span>
              </button>
            )}
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-3">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}