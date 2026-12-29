"use client";

import React, { useEffect, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import Navbar from "@/components/layout/Navbar";
import ScrollToTop from "@/components/common/ScrollToTop";
import ToyGrid from "@/components/toyGrid/ToyGrid";
import Pagination from "@/components/common/Pagination";
import { UniverseHeaderBanner } from "@/components/toyGrid/universe/UniverseHeaderBanner";
import { UniverseFilterBar } from "@/components/toyGrid/universe/UniverseFilterBar";
import { UniverseModals } from "@/components/toyGrid/universe/UniverseModals";
import { useUniversePageLogic } from "@/hooks/toys/useUniversePageLogic";
import { useFab } from "@/context/FabContext";
import { DEFAULT_RECENT_DAYS, type RecentDays } from "@/utils/recentToys";
import { DEFAULT_NEW_SCOPE, type NewTabScope } from "@/utils/toyCompleteness";
import type { PinnedShortcut } from "@/types/universe";
import type { ToyModalInitialPrefill } from "@/types/toyPrefill";

interface UniversePageClientProps {
  userId: string;
  prenom: string;
  universe: {
    id: string;
    kind?: "universe" | "film";
    name: string;
    slug: string;
    description: string | null;
    accentColor: string;
    imageUrl: string | null;
    includedIds: string[];
    childUniverses: Array<{ id: string; name: string; slug: string }>;
  };
  initialPinnedShortcuts: PinnedShortcut[];
  initialTab?: "collection" | "wishlist" | "new";
  initialThemeSlug?: string;
  initialRecentDays?: RecentDays;
  initialNewScope?: NewTabScope;
}

export default function UniversePageClient({
  userId,
  prenom,
  universe,
  initialPinnedShortcuts,
  initialTab = "collection",
  initialThemeSlug = "",
  initialRecentDays = DEFAULT_RECENT_DAYS,
  initialNewScope = DEFAULT_NEW_SCOPE,
}: UniversePageClientProps) {
  const { registerAction } = useFab();
  const logic = useUniversePageLogic({
    userId,
    universe,
    initialPinnedShortcuts,
    initialTab,
    initialThemeSlug,
    initialRecentDays,
    initialNewScope,
  });

  useEffect(() => {
    registerAction(logic.handleContextualAdd);
  }, [registerAction, logic.handleContextualAdd]);

  const prefillForCreate: ToyModalInitialPrefill = useMemo(
    () =>
      universe.kind === "film"
        ? { series: universe.name }
        : { franchise: { id: universe.id, name: universe.name, slug: universe.slug } },
    [universe.id, universe.name, universe.slug, universe.kind]
  );

  return (
    <>
      <Navbar prenom={prenom} isGlobal={true} />
      <ScrollToTop />

      <div className="min-h-[calc(100vh-64px)]">
        <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6 pb-24 md:pb-12">
          <UniverseHeaderBanner
            universeName={universe.name}
            sectionLabel={universe.kind === "film" ? "Films" : "Univers"}
            accentColor={logic.accentColor}
            bannerImageUrl={logic.bannerImageUrl}
            stats={logic.stats}
            themePills={logic.themePills}
            activeThemeName={logic.activeThemePill?.name ?? null}
            isCurrentPinned={logic.isCurrentPinned}
            isSavingPref={logic.isSavingPref}
            onTogglePin={logic.handleTogglePinCurrent}
            onOpenCustomize={() => {
              logic.setDraftColor(logic.accentColor);
              logic.setDraftImage(logic.bannerImageUrl);
              logic.setIsCustomizeOpen(true);
            }}
            onJumpToIncomplete={() => {
              logic.setTab("new");
              logic.setNewScope("incomplete");
            }}
          />

          <UniverseFilterBar
            universeName={universe.name}
            totalUniverseCount={logic.universeToysCount}
            tab={logic.tab}
            onTabChange={logic.setTab}
            tabCounts={logic.tabCounts}
            newScope={logic.newScope}
            onNewScopeChange={logic.setNewScope}
            recentDays={logic.recentDays}
            onRecentDaysChange={logic.setRecentDays}
            themePills={logic.themePills}
            selectedThemeSlug={logic.selectedThemeSlug}
            onSelectThemeSlug={logic.setSelectedThemeSlug}
            activeThemeName={logic.activeThemePill?.name ?? null}
            childUniverses={universe.childUniverses}
            selectedChildId={logic.selectedChildId}
            onSelectChildId={logic.setSelectedChildId}
            characterOptions={logic.characterOptions}
            selectedCharacterId={logic.selectedCharacterId}
            onSelectCharacterId={logic.setSelectedCharacterId}
            searchQuery={logic.searchQuery}
            onSearchQueryChange={logic.setSearchQuery}
            exposedOnly={logic.exposedOnly}
            onExposedOnlyChange={logic.setExposedOnly}
            sortCriteria={logic.sortCriteria}
            setSortCriteria={logic.setSortCriteria}
            itemsPerPage={logic.itemsPerPage}
            setItemsPerPage={logic.setItemsPerPage}
            currentPage={logic.currentPage}
            setCurrentPage={logic.setCurrentPage}
            totalPages={logic.totalPages}
            totalItems={logic.totalItems}
            onContextualAdd={logic.handleContextualAdd}
          />

          <ToyGrid
            toys={logic.paginatedToys}
            toyImageUrls={logic.toyImageUrls}
            onEditToy={(toy) => logic.setToyToEdit(toy)}
            onDeleteToy={(id) => logic.setToyToDeleteId(id)}
            onToggleToyField={logic.toggleToyField}
            updatingToyIds={logic.updatingIds}
            missingFieldsByToyId={
              logic.tab === "new" ? logic.missingFieldsByToyId : undefined
            }
            isLoading={logic.isLoading}
            isFiltered={
              !!logic.selectedThemeSlug ||
              logic.selectedChildId !== "all" ||
              logic.selectedCharacterId !== "all" ||
              logic.exposedOnly !== null ||
              !!logic.searchQuery.trim()
            }
            onResetFilters={() => {
              logic.setSelectedThemeSlug("");
              logic.setSelectedChildId("all");
              logic.setSelectedCharacterId("all");
              logic.setExposedOnly(null);
              logic.setSearchQuery("");
            }}
            currentUserId={userId}
          />

          {logic.totalItems > logic.itemsPerPage && (
            <div className="flex justify-center py-4 md:py-6 pb-safe">
              <Pagination
                currentPage={logic.currentPage}
                totalPages={logic.totalPages}
                onPageChange={logic.setCurrentPage}
                onPrevious={() => logic.setCurrentPage((p) => Math.max(1, p - 1))}
                onNext={() =>
                  logic.setCurrentPage((p) => Math.min(logic.totalPages, p + 1))
                }
                hasNextPage={logic.currentPage < logic.totalPages}
                hasPreviousPage={logic.currentPage > 1}
              />
            </div>
          )}
        </main>
      </div>

      <div className="hidden xl:block fixed bottom-8 right-6 z-40">
        <button
          type="button"
          onClick={logic.handleContextualAdd}
          aria-label={`Ajouter dans ${universe.name}`}
          className="bg-primary text-primary-foreground w-12 h-12 rounded-full shadow-lg flex items-center justify-center hover:scale-110 transition-all"
        >
          <FontAwesomeIcon icon={faPlus} className="text-xl" />
        </button>
      </div>

      <UniverseModals
        userId={userId}
        universeName={universe.name}
        isFilm={universe.kind === "film"}
        themes={logic.themes}
        themeMap={logic.themeMap}
        isPickThemeOpen={logic.isPickThemeOpen}
        onClosePickTheme={() => logic.setIsPickThemeOpen(false)}
        onPickTheme={(t) => {
          logic.setIsPickThemeOpen(false);
          logic.setCreateTargetTheme(t);
        }}
        createTargetTheme={logic.createTargetTheme}
        onCloseCreate={() => logic.setCreateTargetTheme(null)}
        prefillForCreate={prefillForCreate}
        onSaveCreated={logic.handleSaveCreatedToy}
        toyToEdit={logic.toyToEdit}
        onCloseEdit={() => logic.setToyToEdit(null)}
        onSaveEdited={logic.handleSaveToy}
        isCustomizeOpen={logic.isCustomizeOpen}
        onCloseCustomize={() => logic.setIsCustomizeOpen(false)}
        draftColor={logic.draftColor}
        onDraftColorChange={logic.setDraftColor}
        draftImage={logic.draftImage}
        onDraftImageChange={logic.setDraftImage}
        onSaveCustomization={logic.handleSaveCustomization}
        isSavingPref={logic.isSavingPref}
        toyToDeleteId={logic.toyToDeleteId}
        isDeleting={logic.isDeleting}
        onConfirmDelete={logic.handleConfirmDelete}
        onCloseDelete={() => logic.setToyToDeleteId(null)}
      />
    </>
  );
}
