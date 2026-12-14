"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronRight,
  faClock,
  faCompass,
  faHeart,
  faHome,
  faLayerGroup,
  faSearch,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import Navbar from "@/components/layout/Navbar";
import ScrollToTop from "@/components/common/ScrollToTop";
import ToyGrid from "@/components/toyGrid/ToyGrid";
import ToySortControls from "@/components/toyGrid/ToySortControls";
import Pagination from "@/components/common/Pagination";
import ToyModal from "@/components/toys/ToyModal";
import DeleteConfirmationModal from "@/components/common/DeleteConfirmationModal";
import { useGlobalToys } from "@/hooks/toys/useGlobalToys";
import { useToySorting } from "@/hooks/toys/useToySorting";
import {
  DEFAULT_RECENT_DAYS,
  RECENT_DAYS_OPTIONS,
  type RecentDays,
} from "@/utils/recentToys";
import {
  DEFAULT_NEW_SCOPE,
  getMissingImportantFields,
  matchesNewTab,
  resolveThemeProfileForCheck,
  type NewTabScope,
} from "@/utils/toyCompleteness";

interface GlobalToysViewProps {
  mode: "new" | "wishlist";
  userId: string;
  prenom: string;
  initialRecentDays?: RecentDays;
  initialNewScope?: NewTabScope;
}

export default function GlobalToysView({
  mode,
  userId,
  prenom,
  initialRecentDays = DEFAULT_RECENT_DAYS,
  initialNewScope = DEFAULT_NEW_SCOPE,
}: GlobalToysViewProps) {
  const {
    allToys,
    themes,
    themeMap,
    customProfilesById,
    isLoading,
    toyImageUrls,
    toggleToyField,
    updatingIds,
    toyToEdit,
    setToyToEdit,
    toyToDeleteId,
    setToyToDeleteId,
    isDeleting,
    handleSaveToy,
    handleConfirmDelete,
  } = useGlobalToys(userId);

  const [recentDays, setRecentDays] = useState<RecentDays>(initialRecentDays);
  const [newScope, setNewScope] = useState<NewTabScope>(initialNewScope);
  const [selectedThemeId, setSelectedThemeId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "collection" | "wishlist">("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (mode !== "new") return;
    const params = new URLSearchParams(window.location.search);
    if (recentDays === DEFAULT_RECENT_DAYS) params.delete("days");
    else params.set("days", String(recentDays));
    if (newScope === DEFAULT_NEW_SCOPE) params.delete("scope");
    else params.set("scope", newScope);
    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [mode, recentDays, newScope]);

  const missingFieldsByToyId = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const toy of allToys) {
      const theme = themeMap.get(toy.theme_id);
      const themeName = toy.theme_name || theme?.name || "";
      const profile = resolveThemeProfileForCheck(
        themeName,
        theme?.profile_id,
        customProfilesById
      );
      const missing = getMissingImportantFields(toy, themeName, profile);
      if (missing.length > 0) map[toy.id] = missing;
    }
    return map;
  }, [allToys, themeMap, customProfilesById]);

  const baseToys = useMemo(() => {
    if (mode === "wishlist") {
      return allToys.filter((toy) => toy.is_soon);
    }
    return allToys.filter((toy) =>
      matchesNewTab(toy, {
        scope: newScope,
        recentDays,
        missingFields: missingFieldsByToyId[toy.id] ?? [],
      })
    );
  }, [allToys, mode, newScope, recentDays, missingFieldsByToyId]);

  const filteredToys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseToys.filter((toy) => {
      if (selectedThemeId !== "all" && toy.theme_id !== selectedThemeId) return false;
      if (mode === "new") {
        if (statusFilter === "collection" && toy.is_soon) return false;
        if (statusFilter === "wishlist" && !toy.is_soon) return false;
      }
      if (!q) return true;
      const haystack = [
        toy.nom,
        toy.theme_name,
        toy.categorie,
        toy.studio,
        toy.numero,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [baseToys, selectedThemeId, mode, statusFilter, searchQuery]);

  const {
    itemsPerPage,
    setItemsPerPage,
    currentPage,
    setCurrentPage,
    sortCriteria,
    setSortCriteria,
    paginatedToys,
    totalItems,
    totalPages,
    resetPage,
  } = useToySorting(filteredToys, [], false, "", { sort: "added_desc" });

  useEffect(() => {
    resetPage();
  }, [mode, recentDays, newScope, selectedThemeId, statusFilter, searchQuery, resetPage]);

  const recentCount = useMemo(
    () =>
      allToys.filter((t) =>
        matchesNewTab(t, {
          scope: newScope,
          recentDays,
          missingFields: missingFieldsByToyId[t.id] ?? [],
        })
      ).length,
    [allToys, newScope, recentDays, missingFieldsByToyId]
  );
  const wishlistCount = useMemo(
    () => allToys.filter((t) => t.is_soon).length,
    [allToys]
  );

  const editTheme = toyToEdit ? themeMap.get(toyToEdit.theme_id) : undefined;

  return (
    <>
      <Navbar prenom={prenom} isGlobal={true} />
      <ScrollToTop />

      <div className="min-h-[calc(100vh-64px)]">
        <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6 pb-24 md:pb-10">
          <div className="-mx-4 md:-mx-8 px-4 md:px-8 py-4 bg-background border-b border-border/40 shadow-sm">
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
                <span className="font-medium text-foreground">
                  {mode === "new" ? "Ajouts récents (New)" : "Wishlist globale"}
                </span>
              </nav>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl md:text-3xl font-black bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                    {mode === "new" ? "Ajouts récents" : "Ma Wishlist"}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                    {filteredToys.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 max-w-full">
                  <div className="flex flex-wrap sm:flex-nowrap p-1 bg-secondary/50 rounded-xl border border-border/50 max-w-full">
                    <Link
                      href="/home"
                      className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-background/50 transition-all"
                    >
                      <FontAwesomeIcon icon={faLayerGroup} />
                      Thèmes
                    </Link>
                    <Link
                      href="/toys/wishlist"
                      className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                        mode === "wishlist"
                          ? "bg-background text-pink-500 shadow-sm ring-1 ring-border/50"
                          : "text-muted-foreground hover:text-pink-500 hover:bg-background/50"
                      }`}
                    >
                      <FontAwesomeIcon icon={faHeart} />
                      Wishlist
                      {wishlistCount > 0 && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-500 font-semibold">
                          {wishlistCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      href="/toys/new"
                      className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                        mode === "new"
                          ? "bg-background text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-border/50"
                          : "text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-background/50"
                      }`}
                    >
                      <FontAwesomeIcon icon={faClock} />
                      New
                      <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
                        {recentCount}
                      </span>
                    </Link>
                    <Link
                      href="/toys/explore"
                      className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold text-muted-foreground hover:text-primary hover:bg-background/50 transition-all"
                    >
                      <FontAwesomeIcon icon={faCompass} />
                      Explorer
                    </Link>
                  </div>

                  {mode === "new" && (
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
                            onClick={() => setNewScope(opt.id)}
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
                              onClick={() => setRecentDays(days)}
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

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 sm:flex-initial min-w-[210px]">
                    <FontAwesomeIcon
                      icon={faSearch}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filtrer par nom, thème..."
                      className="w-full pl-8 pr-8 py-2 text-sm bg-secondary border border-border/50 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Effacer le filtre texte"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <FontAwesomeIcon icon={faTimes} className="text-xs" />
                      </button>
                    )}
                  </div>

                  <select
                    value={selectedThemeId}
                    onChange={(e) => setSelectedThemeId(e.target.value)}
                    aria-label="Filtrer par thème"
                    className="px-3 py-2 text-sm font-medium bg-secondary border border-border/50 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none cursor-pointer"
                  >
                    <option value="all">Tous les thèmes</option>
                    {themes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>

                  {mode === "new" && (
                    <div className="flex p-1 bg-secondary/50 rounded-xl border border-border/50">
                      {(
                        [
                          { id: "all", label: "Tous" },
                          { id: "collection", label: "Collection" },
                          { id: "wishlist", label: "Wishlist" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStatusFilter(opt.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                            statusFilter === opt.id
                              ? "bg-background text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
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
          </div>

          <ToyGrid
            toys={paginatedToys}
            toyImageUrls={toyImageUrls}
            onEditToy={(toy) => setToyToEdit(toy)}
            onDeleteToy={(id) => setToyToDeleteId(id)}
            onToggleToyField={toggleToyField}
            updatingToyIds={updatingIds}
            missingFieldsByToyId={mode === "new" ? missingFieldsByToyId : undefined}
            isLoading={isLoading}
            isFiltered={
              selectedThemeId !== "all" ||
              !!searchQuery.trim() ||
              (mode === "new" && statusFilter !== "all")
            }
            onResetFilters={() => {
              setSelectedThemeId("all");
              setStatusFilter("all");
              setSearchQuery("");
            }}
            currentUserId={userId}
            emptyContext={
              mode === "new"
                ? {
                    mode: "new",
                    recentDays,
                    newScope,
                    onExpandTo30Days:
                      newScope !== "incomplete" && recentDays < 30
                        ? () => setRecentDays(30)
                        : undefined,
                  }
                : { mode: "wishlist" }
            }
          />

          {totalItems > itemsPerPage && (
            <div className="flex justify-center py-4 md:py-6 pb-safe">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                onPrevious={() => setCurrentPage((p) => Math.max(1, p - 1))}
                onNext={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                hasNextPage={currentPage < totalPages}
                hasPreviousPage={currentPage > 1}
              />
            </div>
          )}
        </main>
      </div>

      {toyToEdit && (
        <ToyModal
          isOpen={!!toyToEdit}
          onClose={() => setToyToEdit(null)}
          themeId={toyToEdit.theme_id}
          themeName={toyToEdit.theme_name || editTheme?.name || ""}
          themeProfileId={editTheme?.profile_id ?? null}
          userId={userId}
          toy={toyToEdit}
          onSave={handleSaveToy}
        />
      )}

      {toyToDeleteId && (
        <DeleteConfirmationModal
          isOpen={!!toyToDeleteId}
          title="Supprimer ce jouet ?"
          message="Êtes-vous sûr de vouloir supprimer ce jouet ? Cette action est irréversible."
          isDeleting={isDeleting}
          onConfirm={handleConfirmDelete}
          onClose={() => setToyToDeleteId(null)}
        />
      )}
    </>
  );
}
