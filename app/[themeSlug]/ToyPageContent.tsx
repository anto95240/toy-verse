"use client";

import React, { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createSlug } from "@/utils/slugUtils";
import type { Toy } from "@/types/theme";
import type { Filters } from "@/hooks/toys/useFilterActions";
import type { FilterCounts } from "@/hooks/toys/useFilterCounts";

import FilterSidebar from "@/components/filters/FilterSidebar";
import ToyGrid from "@/components/toyGrid/ToyGrid";
import ThemeHeader from "@/components/theme/ThemeHeader";
import Pagination from "@/components/common/Pagination";
import ToySortControls from "@/components/toyGrid/ToySortControls";

import { useToySorting } from "@/hooks/toys/useToySorting";
import type { QuickToggleField } from "@/hooks/toys/useQuickToyUpdate";
import type { SortCriteria, ThemeTab } from "@/utils/themeViewQuery";
import { buildThemeViewSearch } from "@/utils/themeViewQuery";
import {
  DEFAULT_RECENT_DAYS,
  type RecentDays,
} from "@/utils/recentToys";
import {
  DEFAULT_NEW_SCOPE,
  getMissingImportantFields,
  matchesNewTab,
  type NewTabScope,
} from "@/utils/toyCompleteness";
import type { ThemeProfile } from "@/lib/themeProfile";

interface ToyPageContentProps {
  theme: {
    themeId: string;
    themeName: string;
  };
  toys: Toy[];
  categories: string[];
  subcategories: string[];
  studios: string[];
  locations: string[];
  releaseYears: string[];
  giftYears?: string[];
  filters: Filters;
  filterCounts: FilterCounts;
  totalToys: number;
  toysLoading?: boolean;
  catalog?: Toy[];
  initialPage?: number;
  initialSort?: SortCriteria;
  initialPerPage?: number;
  initialTab?: ThemeTab;
  initialRecentDays?: RecentDays;
  initialNewScope?: NewTabScope;
  themeProfile?: ThemeProfile;
  toyImageUrls: Record<string, string>;
  currentUserId?: string;
  updatingToyIds?: Record<string, boolean>;
  onToggleToyField?: (toy: Toy, field: QuickToggleField) => void;
  onToggleCategory: (cat: string) => void;
  onToggleSubcategory: (sub: string) => void;
  onToggleStudio: (studio: string) => void;
  onToggleLocation: (location: string) => void;
  onNbPiecesChange: (range: string) => void;
  onExposedChange: (val: boolean | null) => void;
  onSoonChange: (val: boolean | null) => void;
  onReleaseYearChange: (year: string) => void;
  onGiftOccasionChange: (occasion: string) => void;
  onGiftYearChange: (year: string) => void;
  onWithoutUniverseChange?: (val: boolean) => void;
  onResetFilters: () => void;
  onEditToy: (toy: Toy) => void;
  onDeleteToy: (toyId: string) => void;
}

export default function ToyPageContent({
  theme,
  toys,
  categories,
  subcategories,
  studios,
  locations,
  releaseYears,
  giftYears = [],
  filters,
  filterCounts,
  totalToys,
  toysLoading = false,
  catalog,
  initialPage,
  initialSort,
  initialPerPage,
  initialTab,
  initialRecentDays = DEFAULT_RECENT_DAYS,
  initialNewScope = DEFAULT_NEW_SCOPE,
  themeProfile,
  toyImageUrls,
  currentUserId,
  updatingToyIds,
  onToggleToyField,
  onToggleCategory,
  onToggleSubcategory,
  onToggleStudio,
  onToggleLocation,
  onNbPiecesChange,
  onExposedChange,
  onSoonChange,
  onReleaseYearChange,
  onGiftOccasionChange,
  onGiftYearChange,
  onWithoutUniverseChange,
  onResetFilters,
  onEditToy,
  onDeleteToy,
}: ToyPageContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [view, setView] = useState<ThemeTab>(
    initialTab ?? (filters.isSoon === true ? "wishlist" : "collection")
  );
  const [recentDays, setRecentDays] = useState<RecentDays>(initialRecentDays);
  const [newScope, setNewScope] = useState<NewTabScope>(initialNewScope);
  const [selectedToyId, setSelectedToyId] = useState<string | null>(null);
  const selectedToyAppliedRef = useRef(false);

  const lookupToys = catalog ?? toys;

  const missingFieldsByToyId = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const toy of lookupToys) {
      const missing = getMissingImportantFields(
        toy,
        theme.themeName,
        themeProfile
      );
      if (missing.length > 0) map[toy.id] = missing;
    }
    return map;
  }, [lookupToys, theme.themeName, themeProfile]);

  const recentCount = useMemo(
    () =>
      lookupToys.filter((toy) =>
        matchesNewTab(toy, {
          scope: newScope,
          recentDays,
          missingFields: missingFieldsByToyId[toy.id] ?? [],
        })
      ).length,
    [lookupToys, newScope, recentDays, missingFieldsByToyId]
  );

  const wishlistCount = useMemo(
    () => lookupToys.filter((toy) => toy.is_soon).length,
    [lookupToys]
  );

  const visibleToys = useMemo(() => {
    if (view !== "new") return toys;
    return toys.filter((toy) =>
      matchesNewTab(toy, {
        scope: newScope,
        recentDays,
        missingFields: missingFieldsByToyId[toy.id] ?? [],
      })
    );
  }, [toys, view, newScope, recentDays, missingFieldsByToyId]);

  const selectedToyData: (Toy & { theme_name: string })[] = useMemo(() => {
    if (!selectedToyId) {
      return visibleToys.map((toy) => ({ ...toy, theme_name: theme.themeName }));
    }
    const toy = lookupToys.find((item) => item.id === selectedToyId);
    return toy ? [{ ...toy, theme_name: theme.themeName }] : [];
  }, [selectedToyId, visibleToys, lookupToys, theme.themeName]);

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
    displayedToysCount,
  } = useToySorting(
    selectedToyData,
    selectedToyId ? selectedToyData : [],
    selectedToyId !== null,
    theme.themeId,
    { page: initialPage, sort: initialSort, perPage: initialPerPage }
  );

  const navigationKey = `${view}::${newScope}::${recentDays}::${JSON.stringify(filters)}`;
  const navigationKeyRef = useRef(navigationKey);
  // Revenir en page 1 seulement quand les filtres ou la vue changent vraiment.
  // La clé initiale est posée au rendu, donc un rechargement sur ?page=2 reste en page 2.
  useEffect(() => {
    if (navigationKeyRef.current === navigationKey) return;
    navigationKeyRef.current = navigationKey;
    resetPage();
  }, [navigationKey, resetPage]);

  useEffect(() => {
    if (selectedToyId) return;
    if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [selectedToyId, totalPages, currentPage, setCurrentPage]);

  const lastScrolledPage = useRef(currentPage);
  useEffect(() => {
    if (lastScrolledPage.current === currentPage) return;
    lastScrolledPage.current = currentPage;
    document.querySelector("main")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [currentPage]);

  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    const next = buildThemeViewSearch(
      {
        view,
        recentDays,
        newScope,
        filters,
        page: currentPage,
        sort: sortCriteria,
        perPage: itemsPerPage,
      },
      current
    );
    const nextUrl = next
      ? `${window.location.pathname}?${next}`
      : window.location.pathname;
    const now = `${window.location.pathname}${window.location.search}`;
    if (now !== nextUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [view, recentDays, newScope, filters, currentPage, sortCriteria, itemsPerPage]);

  // Handle view change with filter sync
  useEffect(() => {
    if (view === "new") return;
    if (filters.isSoon === true && view !== "wishlist") setView("wishlist");
    else if (filters.isSoon === false && view !== "collection") setView("collection");
  }, [filters.isSoon, view]);

  const handleViewChange = (newView: ThemeTab) => {
    setView(newView);
    if (newView === "new") {
      onSoonChange(null);
      setSortCriteria("added_desc");
    } else {
      onSoonChange(newView === "wishlist");
    }
  };

  // ✅ Réinitialiser la ref quand le thème change
  useEffect(() => {
    selectedToyAppliedRef.current = false;
  }, [theme.themeId]);

  // ✅ Appliquer le selectedToyId UNE SEULE FOIS avec une clé stable
  const selectedToyIdParam = searchParams.get("selectedToyId");
  
  useEffect(() => {
    // Réinitialiser la ref si le selectedToyIdParam change VERS une nouvelle valeur
    if (selectedToyIdParam) {
      selectedToyAppliedRef.current = false;
    }
  }, [selectedToyIdParam]);

  useEffect(() => {
    if (!selectedToyIdParam) {
      // Pas de jouet sélectionné
      setSelectedToyId(null);
      selectedToyAppliedRef.current = false;
      return;
    }

    // Si déjà appliqué, ne pas réappliquer
    if (selectedToyAppliedRef.current) {
      return;
    }

    // Attendre que les toys aient chargé
    if (lookupToys.length === 0) {
      return;
    }

    // Vérifier que le jouet existe dans ce thème
    const toy = lookupToys.find(t => t.id === selectedToyIdParam);
    if (toy) {
      setSelectedToyId(selectedToyIdParam);
      selectedToyAppliedRef.current = true;
    }
  }, [selectedToyIdParam, lookupToys]);

  const handleClearSelection = useCallback(() => {
    setSelectedToyId(null);
    selectedToyAppliedRef.current = false;
    const params = new URLSearchParams(window.location.search);
    params.delete("selectedToyId");
    const query = params.toString();
    const currentThemeSlug = createSlug(theme.themeName);
    router.replace(
      query ? `/${currentThemeSlug}?${query}` : `/${currentThemeSlug}`,
      { scroll: false }
    );
  }, [theme.themeName, router]);

  return (
    <div className="min-h-[calc(100vh-64px)] relative">
      <FilterSidebar
        categories={categories}
        subcategories={subcategories}
        studios={studios}
        locations={locations}
        releaseYears={releaseYears}
        giftYears={giftYears}
        filters={filters}
        filterCounts={filterCounts}
        onToggleCategory={onToggleCategory}
        onToggleSubcategory={onToggleSubcategory}
        onToggleStudio={onToggleStudio}
        onToggleLocation={onToggleLocation}
        onNbPiecesChange={onNbPiecesChange}
        onExposedChange={onExposedChange}
        onSoonChange={onSoonChange}
        onReleaseYearChange={onReleaseYearChange}
        onGiftOccasionChange={onGiftOccasionChange}
        onGiftYearChange={onGiftYearChange}
        onWithoutUniverseChange={onWithoutUniverseChange}
        onResetFilters={onResetFilters}
        onClearSearch={handleClearSelection}
        isSearchActive={selectedToyId !== null}
        className="hidden 2xl:block"
        filteredCount={displayedToysCount}
        themeName={theme.themeName}
      />

      <main className="w-full 2xl:pl-96">
        <div className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
          <ThemeHeader
            themeName={theme.themeName}
            filteredToysCount={displayedToysCount}
            totalToysCount={totalToys}
            showMobileFilters={showMobileFilters}
            onToggleMobileFilters={() => setShowMobileFilters(!showMobileFilters)}
            view={view}
            onViewChange={handleViewChange}
            recentDays={recentDays}
            onRecentDaysChange={setRecentDays}
            newScope={newScope}
            onNewScopeChange={setNewScope}
            recentCount={recentCount}
            wishlistCount={wishlistCount}
            isSearchActive={selectedToyId !== null}
            onClearSearch={handleClearSelection}
          >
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
          </ThemeHeader>

          {/* Bannière de vérification pour les jouets sans univers */}
          {filters.withoutUniverse && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">
                  Mode vérification : Jouets sans univers ({displayedToysCount})
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Seuls les jouets de {theme.themeName} n&apos;ayant aucune franchise/univers renseigné sont affichés.
                </p>
              </div>
              {onWithoutUniverseChange && (
                <button
                  type="button"
                  onClick={() => onWithoutUniverseChange(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-background border border-border hover:border-primary text-foreground transition-colors shrink-0"
                >
                  Afficher tout {theme.themeName}
                </button>
              )}
            </div>
          )}

          {/* Pagination au-dessus - visible sur mobile seulement */}
          {totalItems > itemsPerPage && (
            <div className="flex justify-center py-2 md:hidden">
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

          <ToyGrid
            toys={paginatedToys}
            toyImageUrls={toyImageUrls}
            onEditToy={onEditToy}
            onDeleteToy={onDeleteToy}
            onToggleToyField={onToggleToyField}
            updatingToyIds={updatingToyIds}
            missingFieldsByToyId={view === "new" ? missingFieldsByToyId : undefined}
            searchResults={selectedToyId ? selectedToyData : []}
            isSearchActive={selectedToyId !== null}
            onClearSearch={handleClearSelection}
            isLoading={toysLoading}
            isFiltered={
              filters.categories.length > 0 ||
              filters.subcategories.length > 0 ||
              filters.studios.length > 0 ||
              filters.locations.length > 0 ||
              !!filters.nbPiecesRange ||
              filters.isExposed !== null ||
              (view !== "wishlist" && filters.isSoon !== null) ||
              !!filters.releaseYear ||
              !!filters.giftOccasion ||
              !!filters.giftYear ||
              !!filters.withoutUniverse
            }
            onResetFilters={onResetFilters}
            currentThemeName={theme.themeName}
            currentUserId={currentUserId}
            emptyContext={
              view === "new"
                ? {
                    mode: "new",
                    recentDays,
                    newScope,
                    onExpandTo30Days:
                      newScope !== "incomplete" && recentDays < 30
                        ? () => setRecentDays(30)
                        : undefined,
                  }
                : view === "wishlist"
                  ? { mode: "wishlist" }
                  : undefined
            }
          />

          {/* Pagination au-dessous - visible partout */}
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
        </div>
      </main>

      {showMobileFilters && (
        <FilterSidebar
          categories={categories}
          subcategories={subcategories}
          studios={studios}
          locations={locations}
          releaseYears={releaseYears}
          giftYears={giftYears}
          filters={filters}
          filterCounts={filterCounts}
          onToggleCategory={onToggleCategory}
          onToggleSubcategory={onToggleSubcategory}
          onToggleStudio={onToggleStudio}
          onToggleLocation={onToggleLocation}
          onNbPiecesChange={onNbPiecesChange}
          onExposedChange={onExposedChange}
          onSoonChange={onSoonChange}
          onReleaseYearChange={onReleaseYearChange}
          onGiftOccasionChange={onGiftOccasionChange}
          onGiftYearChange={onGiftYearChange}
          onWithoutUniverseChange={onWithoutUniverseChange}
          onResetFilters={onResetFilters}
          onClearSearch={handleClearSelection}
          isSearchActive={selectedToyId !== null}
          isMobile={true}
          onClose={() => setShowMobileFilters(false)}
          filteredCount={displayedToysCount}
          themeName={theme.themeName}
        />
      )}
    </div>
  );
}

