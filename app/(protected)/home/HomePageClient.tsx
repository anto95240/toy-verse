"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faCamera,
  faSearch,
  faTimes,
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
  const [gridFilter, setGridFilter] = useState("");
  const [, startTransition] = useTransition();

  const hasParentHierarchy = useMemo(
    () => licenseGroupCatalog.universes.some((u) => u.isParentGroup),
    [licenseGroupCatalog.universes]
  );

  const activeCatalog = useMemo(
    () =>
      hasParentHierarchy && groupingMode === "license_group"
        ? licenseGroupCatalog
        : franchiseFirstCatalog,
    [hasParentHierarchy, groupingMode, licenseGroupCatalog, franchiseFirstCatalog]
  );

  const filteredUniverses = useMemo(() => {
    const q = gridFilter.trim().toLowerCase();
    if (!q) return activeCatalog.universes;
    return activeCatalog.universes.filter((u) => u.name.toLowerCase().includes(q));
  }, [activeCatalog.universes, gridFilter]);

  const pinnedIdSet = useMemo(() => new Set(pinnedShortcuts.map((s) => s.id)), [pinnedShortcuts]);

  const handleViewModeChange = (nextMode: HomeViewMode) => {
    setViewMode(nextMode);
    setGridFilter("");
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
              {/* En-tête clair & orienté action */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 bg-card/70 backdrop-blur-sm border border-border/60 rounded-3xl p-5 sm:p-6 shadow-sm">
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-3xl font-black text-foreground">
                    Bonjour {prenom}
                  </h1>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    <strong className="text-foreground">{totalToysCount}</strong> jouets répartis dans{" "}
                    <strong className="text-foreground">{initialThemes.length}</strong> thème
                    {initialThemes.length > 1 ? "s" : ""} et{" "}
                    <strong className="text-foreground">{franchiseFirstCatalog.universes.length}</strong>{" "}
                    univers
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={openScanner}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-sm hover:bg-primary/90 transition-all"
                  >
                    <FontAwesomeIcon icon={faCamera} />
                    Scanner un jouet
                  </button>
                  <Link
                    href="/profile/stats"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary text-foreground hover:text-primary border border-border text-sm font-semibold transition-colors"
                  >
                    Statistiques
                  </Link>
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

              {/* Barre de bascule & filtrage rapide */}
              <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-card/80 border border-border/60 rounded-2xl p-3 shadow-sm">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    className="inline-flex p-1 bg-secondary/60 border border-border/50 rounded-xl"
                    role="tablist"
                    aria-label="Mode d'affichage de l'accueil"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "themes"}
                      onClick={() => handleViewModeChange("themes")}
                      title="Afficher par type de jouet (Lego, Funko Pop, Figurines…)"
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold transition-all ${
                        viewMode === "themes"
                          ? "bg-background text-primary shadow-sm ring-1 ring-border/50"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Par thèmes
                      <span className="text-xs opacity-75">({initialThemes.length})</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "universes"}
                      onClick={() => handleViewModeChange("universes")}
                      title="Afficher par franchise ou licence (Star Wars, Marvel, Disney…)"
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-bold transition-all ${
                        viewMode === "universes"
                          ? "bg-background text-primary shadow-sm ring-1 ring-border/50"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Par univers
                      <span className="text-xs opacity-75">
                        ({activeCatalog.universes.length})
                      </span>
                    </button>
                  </div>

                  {viewMode === "universes" && hasParentHierarchy && (
                    <div
                      className="inline-flex items-center gap-1 p-1 bg-secondary/50 border border-border/50 rounded-xl"
                      role="group"
                      aria-label="Regroupement des univers"
                    >
                      <button
                        type="button"
                        onClick={() => handleGroupingModeChange("franchise_first")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          groupingMode === "franchise_first"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Franchises
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGroupingModeChange("license_group")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                          groupingMode === "license_group"
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Univers parents
                      </button>
                    </div>
                  )}
                </div>

                {/* Filtre instantané des thèmes / univers affichés */}
                <div className="relative w-full lg:w-72">
                  <FontAwesomeIcon
                    icon={faSearch}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none"
                  />
                  <input
                    type="text"
                    value={gridFilter}
                    onChange={(e) => setGridFilter(e.target.value)}
                    autoComplete="off"
                    data-lpignore="true"
                    suppressHydrationWarning
                    placeholder={
                      viewMode === "universes"
                        ? "Filtrer un univers…"
                        : "Filtrer un thème…"
                    }
                    className="w-full pl-8 pr-8 py-2 text-sm bg-secondary/70 border border-border/50 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                  />
                  {gridFilter && (
                    <button
                      type="button"
                      onClick={() => setGridFilter("")}
                      aria-label="Effacer le filtre"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <FontAwesomeIcon icon={faTimes} className="text-xs" />
                    </button>
                  )}
                </div>
              </div>

              {viewMode === "themes" ? (
                <ThemesList
                  initialThemes={initialThemes}
                  userId={userId}
                  onThemeClick={navigateToTheme}
                  filterQuery={gridFilter}
                />
              ) : (
                <div className="space-y-10 pb-20 xl:pb-6">
                  {filteredUniverses.length > 0 ? (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredUniverses.map((universe) => (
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
                      <p className="font-semibold text-foreground">
                        {gridFilter
                          ? `Aucun univers ne correspond à « ${gridFilter} »`
                          : "Aucun univers associé pour le moment"}
                      </p>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto">
                        {gridFilter
                          ? "Essayez un autre mot-clé ou réinitialisez le filtre."
                          : "Renseignez le champ Franchise sur vos jouets pour les voir regroupés par univers ici."}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          gridFilter ? setGridFilter("") : handleViewModeChange("themes")
                        }
                        className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
                      >
                        {gridFilter ? "Effacer le filtre" : "Revenir à la vue Par thèmes"}
                      </button>
                    </div>
                  )}

                  {activeCatalog.themesWithoutUniverse.length > 0 && (
                    <section className="space-y-4">
                      <div className="border-t border-border/50 pt-6">
                        <h2 className="text-lg font-bold text-foreground">
                          Thèmes avec jouets sans univers
                        </h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Cliquez sur un thème pour afficher uniquement ses jouets sans franchise et les vérifier facilement.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {activeCatalog.themesWithoutUniverse.map((item) => {
                          const href =
                            item.withoutUniverseCount > 0
                              ? `/${item.slug}?noUniverse=1`
                              : `/${item.slug}`;
                          return (
                            <Link
                              key={item.id}
                              href={href}
                              className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-card/85 border border-amber-500/25 hover:border-amber-500/60 shadow-sm hover:shadow-md transition-all"
                            >
                              <div className="min-w-0">
                                <p className="font-bold text-foreground truncate group-hover:text-primary transition-colors">
                                  {item.name}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {item.withoutUniverseCount > 0
                                    ? `${item.withoutUniverseCount} sans univers`
                                    : "Aucun jouet"}
                                  {item.totalCount > item.withoutUniverseCount
                                    ? ` · ${item.totalCount} au total`
                                    : ""}
                                </p>
                              </div>
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0">
                                {item.withoutUniverseCount > 0 ? "Vérifier" : "Ouvrir"}
                                <FontAwesomeIcon
                                  icon={faArrowRight}
                                  className="text-[11px] group-hover:translate-x-0.5 transition-transform"
                                />
                              </span>
                            </Link>
                          );
                        })}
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
