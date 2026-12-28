"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faCamera,
  faGlobe,
  faLayerGroup,
  faShapes,
  faSitemap,
  faStar,
} from "@fortawesome/free-solid-svg-icons";
import Navbar from "@/components/layout/Navbar";
import ThemesList from "@/components/theme/ThemeList";
import { UniverseCard } from "@/components/theme/UniverseCard";
import { PinnedShortcutsSection } from "@/components/theme/PinnedShortcutsSection";
import {
  HomeQuickCards,
  HomeSearchResultsGrid,
} from "@/components/theme/HomeQuickCards";
import { useHomeLogic } from "@/hooks/home/useHomeLogic";
import { useScanner } from "@/context/ScannerContext";
import { saveHomePreferences, savePinnedShortcuts } from "@/app/actions/preferences";
import { createSlug } from "@/utils/slugUtils";
import type { Theme, Toy } from "@/types/theme";
import type {
  HomeViewMode,
  PinnedShortcut,
  ThemeWithoutUniverseItem,
  UniverseCatalogItem,
  UniverseGroupingMode,
} from "@/types/universe";

interface UniverseCatalogPayload {
  universes: UniverseCatalogItem[];
  themesWithoutUniverse: ThemeWithoutUniverseItem[];
}

interface HomePageClientProps {
  initialThemes: Theme[];
  userId: string;
  prenom: string;
  recentCount?: number;
  wishlistCount?: number;
  totalToysCount?: number;
  initialViewMode?: HomeViewMode;
  initialGroupingMode?: UniverseGroupingMode;
  initialPinnedShortcuts?: PinnedShortcut[];
  franchiseFirstCatalog?: UniverseCatalogPayload;
  licenseGroupCatalog?: UniverseCatalogPayload;
}

export default function HomePageClient({
  initialThemes,
  userId,
  prenom,
  recentCount = 0,
  wishlistCount = 0,
  totalToysCount = 0,
  initialViewMode = "themes",
  initialGroupingMode = "franchise_first",
  initialPinnedShortcuts = [],
  franchiseFirstCatalog = { universes: [], themesWithoutUniverse: [] },
  licenseGroupCatalog = { universes: [], themesWithoutUniverse: [] },
}: HomePageClientProps) {
  const router = useRouter();
  const { searchResults, isSearching, navigateToTheme } = useHomeLogic(initialThemes);
  const { openScanner } = useScanner();

  const [viewMode, setViewMode] = useState<HomeViewMode>(initialViewMode);
  const [groupingMode, setGroupingMode] = useState<UniverseGroupingMode>(initialGroupingMode);
  const [pinnedShortcuts, setPinnedShortcuts] = useState<PinnedShortcut[]>(initialPinnedShortcuts);
  const [, startTransition] = useTransition();

  const activeCatalog = useMemo(
    () => (groupingMode === "license_group" ? licenseGroupCatalog : franchiseFirstCatalog),
    [groupingMode, licenseGroupCatalog, franchiseFirstCatalog]
  );

  const pinnedIdSet = useMemo(() => new Set(pinnedShortcuts.map((s) => s.id)), [pinnedShortcuts]);

  const handleViewModeChange = (nextMode: HomeViewMode) => {
    setViewMode(nextMode);
    startTransition(() => {
      void saveHomePreferences({ homeViewMode: nextMode });
    });
  };

  const handleGroupingModeChange = (nextGrouping: UniverseGroupingMode) => {
    setGroupingMode(nextGrouping);
    startTransition(() => {
      void saveHomePreferences({ universeGroupingMode: nextGrouping });
    });
  };

  const handleAddShortcut = (shortcut: PinnedShortcut) => {
    setPinnedShortcuts((prev) => {
      const next = [shortcut, ...prev.filter((s) => s.id !== shortcut.id)].slice(0, 12);
      startTransition(() => {
        void savePinnedShortcuts(next);
      });
      return next;
    });
  };

  const handleRemoveShortcut = (id: string) => {
    setPinnedShortcuts((prev) => {
      const next = prev.filter((s) => s.id !== id);
      startTransition(() => {
        void savePinnedShortcuts(next);
      });
      return next;
    });
  };

  const handleToggleUniversePin = (universe: UniverseCatalogItem) => {
    const id = `universe:${universe.slug}`;
    if (pinnedIdSet.has(id)) handleRemoveShortcut(id);
    else {
      handleAddShortcut({
        id,
        label: universe.name,
        subtitle: `Univers · ${universe.totalCount} jouets`,
        href: `/univers/${universe.slug}`,
        kind: "universe",
        accentColor: universe.accentColor,
        universeSlug: universe.slug,
      });
    }
  };

  const navigateToToy = (toy: Toy & { theme_name: string }) => {
    router.push(`/${createSlug(toy.theme_name)}?selectedToyId=${toy.id}`);
  };

  return (
    <>
      <Navbar prenom={prenom} isGlobal={true} />

      <div className="relative min-h-screen bg-gradient-to-br from-bg-primary via-bg-primary to-bg-second">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-btn-add opacity-10 rounded-full blur-3xl floating-animation"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-btn-choix opacity-10 rounded-full blur-3xl floating-animation"></div>
        </div>

        <main className="relative z-10 p-4 sm:p-6 md:p-8 min-h-[70vh]">
          {isSearching ? (
            <HomeSearchResultsGrid searchResults={searchResults} onSelectToy={navigateToToy} />
          ) : (
            <div className="animate-in fade-in duration-500 max-w-6xl mx-auto">
              <div className="text-center mb-8">
                <h1 className="text-4xl sm:text-5xl font-bold text-text-prim mb-3 bg-gradient-to-r from-btn-add to-btn-choix bg-clip-text">
                  {viewMode === "universes" ? "Vos Univers" : "Vos Thèmes"}
                </h1>
                <p className="text-text-second text-base sm:text-lg max-w-2xl mx-auto">
                  {viewMode === "universes"
                    ? "Naviguez par franchise ou licence à travers toute votre collection"
                    : "Explorez votre collection par type de jouet et découvrez vos univers favoris"}
                </p>
                <div className="w-32 h-1 bg-gradient-to-r from-btn-add to-btn-choix mx-auto rounded-full glow-effect mt-5"></div>
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={openScanner}
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 hover:scale-[1.02] transition-all"
                  >
                    <FontAwesomeIcon icon={faCamera} />
                    Scanner un jouet
                  </button>
                </div>
              </div>

              <HomeQuickCards
                recentCount={recentCount}
                wishlistCount={wishlistCount}
                totalToysCount={totalToysCount}
              />

              <PinnedShortcutsSection
                shortcuts={pinnedShortcuts}
                universes={franchiseFirstCatalog.universes}
                themes={initialThemes}
                onAddShortcut={handleAddShortcut}
                onRemoveShortcut={handleRemoveShortcut}
              />

              <div className="max-w-5xl mx-auto mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  className="inline-flex p-1 bg-card border border-border rounded-2xl shadow-sm self-start"
                  role="tablist"
                  aria-label="Mode d'affichage de l'accueil"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "themes"}
                    onClick={() => handleViewModeChange("themes")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                      viewMode === "themes"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FontAwesomeIcon icon={faLayerGroup} className="text-xs" />
                    Par thèmes
                    <span className="text-xs opacity-80">({initialThemes.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "universes"}
                    onClick={() => handleViewModeChange("universes")}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                      viewMode === "universes"
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <FontAwesomeIcon icon={faStar} className="text-xs" />
                    Par univers
                    <span className="text-xs opacity-80">
                      ({activeCatalog.universes.length})
                    </span>
                  </button>
                </div>

                {viewMode === "universes" && (
                  <div
                    className="inline-flex items-center gap-1 p-1 bg-card/80 border border-border rounded-xl self-start sm:self-auto"
                    role="group"
                    aria-label="Regroupement des univers"
                  >
                    <button
                      type="button"
                      onClick={() => handleGroupingModeChange("franchise_first")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        groupingMode === "franchise_first"
                          ? "bg-secondary text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <FontAwesomeIcon icon={faShapes} className="text-[11px]" />
                      Franchises
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGroupingModeChange("license_group")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        groupingMode === "license_group"
                          ? "bg-secondary text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <FontAwesomeIcon icon={faSitemap} className="text-[11px]" />
                      Licences parentes
                    </button>
                  </div>
                )}
              </div>

              {viewMode === "themes" ? (
                <ThemesList
                  initialThemes={initialThemes}
                  userId={userId}
                  onThemeClick={navigateToTheme}
                />
              ) : (
                <div className="space-y-10 pb-20 xl:pb-6">
                  {activeCatalog.universes.length > 0 ? (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {activeCatalog.universes.map((universe) => (
                        <UniverseCard
                          key={universe.id}
                          universe={universe}
                          isPinned={pinnedIdSet.has(`universe:${universe.slug}`)}
                          onTogglePin={handleToggleUniversePin}
                        />
                      ))}
                    </ul>
                  ) : (
                    <div className="bg-card/70 border border-dashed border-border rounded-2xl p-8 text-center space-y-3">
                      <FontAwesomeIcon
                        icon={faGlobe}
                        className="text-3xl text-muted-foreground/50"
                      />
                      <p className="font-semibold text-foreground">
                        Aucun univers associé pour le moment
                      </p>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto">
                        Renseignez le champ Franchise sur vos jouets pour les voir regroupés par univers ici.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleViewModeChange("themes")}
                        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
                      >
                        Revenir à la vue Par thèmes
                      </button>
                    </div>
                  )}

                  {activeCatalog.themesWithoutUniverse.length > 0 && (
                    <section className="space-y-4">
                      <div className="border-t border-border/50 pt-6">
                        <h2 className="text-lg font-bold text-foreground">
                          Thèmes sans univers
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Jouets sans franchise rattachée, classés directement dans leur thème d&apos;origine
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {activeCatalog.themesWithoutUniverse.map((item) => (
                          <Link
                            key={item.id}
                            href={`/${item.slug}`}
                            className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-card/85 border border-border/60 hover:border-primary/60 shadow-sm hover:shadow-md transition-all"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center text-primary shrink-0">
                                <FontAwesomeIcon icon={faLayerGroup} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-foreground truncate group-hover:text-primary transition-colors">
                                  {item.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {item.withoutUniverseCount > 0
                                    ? `${item.withoutUniverseCount} jouet${
                                        item.withoutUniverseCount > 1 ? "s" : ""
                                      } sans univers`
                                    : "Aucun jouet"}
                                  {item.totalCount > item.withoutUniverseCount
                                    ? ` · ${item.totalCount} au total`
                                    : ""}
                                </p>
                              </div>
                            </div>
                            <FontAwesomeIcon
                              icon={faArrowRight}
                              className="text-xs text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
                            />
                          </Link>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}
