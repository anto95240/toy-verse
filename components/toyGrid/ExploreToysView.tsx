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
  collectExploreEntities,
  EXPLORE_ENTITY_META,
  EXPLORE_ENTITY_ORDER,
  toyMatchesExploreEntity,
  type ExploreEntityOption,
  type ExploreEntityType,
} from "@/utils/toyExplore";

interface ExploreToysViewProps {
  userId: string;
  prenom: string;
  initialEntity?: ExploreEntityType | "all";
  initialTargetId?: string;
  initialTargetName?: string;
}

export default function ExploreToysView({
  userId,
  prenom,
  initialEntity = "all",
  initialTargetId = "",
  initialTargetName = "",
}: ExploreToysViewProps) {
  const {
    allToys,
    themes,
    themeMap,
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

  const [activeType, setActiveType] = useState<ExploreEntityType | "all">(initialEntity);
  const [selectedEntity, setSelectedEntity] = useState<{
    entity: ExploreEntityType;
    id: string;
    name: string;
  } | null>(
    initialEntity !== "all" && (initialTargetId || initialTargetName)
      ? {
          entity: initialEntity,
          id: initialTargetId || initialTargetName,
          name: initialTargetName || initialTargetId,
        }
      : null
  );
  const [entitySearch, setEntitySearch] = useState("");
  const [selectedThemeId, setSelectedThemeId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "collection" | "wishlist">("all");
  const [showAllChips, setShowAllChips] = useState(false);

  const allOptions = useMemo(() => collectExploreEntities(allToys), [allToys]);

  // Synchroniser le nom lisible si l'URL n'avait que l'ID
  useEffect(() => {
    if (!selectedEntity) return;
    const match = allOptions.find(
      (opt) =>
        opt.entity === selectedEntity.entity &&
        (opt.id === selectedEntity.id ||
          opt.name.toLowerCase() === selectedEntity.name.toLowerCase())
    );
    if (match && match.name !== selectedEntity.name) {
      setSelectedEntity({
        entity: match.entity,
        id: match.id,
        name: match.name,
      });
    }
  }, [allOptions, selectedEntity]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedEntity) {
      params.set("entity", selectedEntity.entity);
      params.set("id", selectedEntity.id);
      params.set("name", selectedEntity.name);
    } else if (activeType !== "all") {
      params.set("entity", activeType);
    }
    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [activeType, selectedEntity]);

  const countsByType = useMemo(() => {
    const counts: Record<ExploreEntityType, number> = {
      franchise: 0,
      license: 0,
      studio: 0,
      category: 0,
      character: 0,
      location: 0,
    };
    for (const opt of allOptions) {
      counts[opt.entity] += 1;
    }
    return counts;
  }, [allOptions]);

  const visibleOptions = useMemo(() => {
    const q = entitySearch.trim().toLowerCase();
    return allOptions.filter((opt) => {
      if (activeType !== "all" && opt.entity !== activeType) return false;
      if (q && !opt.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allOptions, activeType, entitySearch]);

  const displayedChips = useMemo(() => {
    if (showAllChips || entitySearch.trim() || activeType !== "all") {
      return visibleOptions;
    }
    return visibleOptions.slice(0, 24);
  }, [visibleOptions, showAllChips, entitySearch, activeType]);

  const filteredToys = useMemo(() => {
    return allToys.filter((toy) => {
      if (selectedEntity) {
        if (
          !toyMatchesExploreEntity(
            toy,
            selectedEntity.entity,
            selectedEntity.id,
            selectedEntity.name
          )
        ) {
          return false;
        }
      } else if (activeType !== "all" && entitySearch.trim()) {
        const matchesAnyVisible = visibleOptions.some((opt) =>
          toyMatchesExploreEntity(toy, opt.entity, opt.id, opt.name)
        );
        if (!matchesAnyVisible) return false;
      }

      if (selectedThemeId !== "all" && toy.theme_id !== selectedThemeId) return false;
      if (statusFilter === "collection" && toy.is_soon) return false;
      if (statusFilter === "wishlist" && !toy.is_soon) return false;
      return true;
    });
  }, [
    allToys,
    selectedEntity,
    activeType,
    entitySearch,
    visibleOptions,
    selectedThemeId,
    statusFilter,
  ]);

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
  }, [selectedEntity, activeType, selectedThemeId, statusFilter, resetPage]);

  const handleSelectOption = (opt: ExploreEntityOption) => {
    const isSame =
      selectedEntity?.entity === opt.entity &&
      (selectedEntity.id === opt.id ||
        selectedEntity.name.toLowerCase() === opt.name.toLowerCase());
    if (isSame) {
      setSelectedEntity(null);
    } else {
      setSelectedEntity({ entity: opt.entity, id: opt.id, name: opt.name });
      setActiveType(opt.entity);
    }
  };

  const editTheme = toyToEdit ? themeMap.get(toyToEdit.theme_id) : undefined;

  return (
    <>
      <Navbar prenom={prenom} isGlobal={true} />
      <ScrollToTop />

      <div className="min-h-[calc(100vh-64px)]">
        <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6 pb-24 md:pb-10">
          <div className="-mx-4 md:-mx-8 px-4 md:px-8 py-4 bg-background border-b border-border/40 shadow-sm">
            <div className="flex flex-col gap-4">
              <nav className="flex items-center text-sm text-muted-foreground flex-wrap gap-1">
                <Link
                  href="/home"
                  className="hover:text-primary transition-colors flex items-center gap-1"
                >
                  <FontAwesomeIcon icon={faHome} className="w-3 h-3" />
                  <span>Accueil</span>
                </Link>
                <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2 mx-1.5 opacity-50" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEntity(null);
                    setActiveType("all");
                  }}
                  className="hover:text-primary transition-colors"
                >
                  Explorer
                </button>
                {selectedEntity && (
                  <>
                    <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2 mx-1.5 opacity-50" />
                    <span className="font-medium text-foreground">
                      {EXPLORE_ENTITY_META[selectedEntity.entity].label} : {selectedEntity.name}
                    </span>
                  </>
                )}
              </nav>

              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <h1 className="text-2xl md:text-3xl font-black bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text truncate">
                    {selectedEntity
                      ? selectedEntity.name
                      : "Explorer par univers"}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20 shrink-0">
                    {filteredToys.length}
                  </span>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap p-1 bg-secondary/50 rounded-xl border border-border/50 max-w-full self-start lg:self-auto">
                  <Link
                    href="/home"
                    className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-background/50 transition-all"
                  >
                    <FontAwesomeIcon icon={faLayerGroup} />
                    Thèmes
                  </Link>
                  <Link
                    href="/toys/wishlist"
                    className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold text-muted-foreground hover:text-pink-500 hover:bg-background/50 transition-all"
                  >
                    <FontAwesomeIcon icon={faHeart} />
                    Wishlist
                  </Link>
                  <Link
                    href="/toys/new"
                    className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-background/50 transition-all"
                  >
                    <FontAwesomeIcon icon={faClock} />
                    New
                  </Link>
                  <span className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold bg-background text-primary shadow-sm ring-1 ring-border/50">
                    <FontAwesomeIcon icon={faCompass} />
                    Explorer
                  </span>
                </div>
              </div>

              {/* Sélecteur de type (Franchise, Licence, Studio, Catégorie, Personnage, Lieu) */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveType("all");
                    setSelectedEntity(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    activeType === "all" && !selectedEntity
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-secondary/60 text-muted-foreground border-border/50 hover:text-foreground"
                  }`}
                >
                  Tout ({allOptions.length})
                </button>
                {EXPLORE_ENTITY_ORDER.map((type) => {
                  const meta = EXPLORE_ENTITY_META[type];
                  const count = countsByType[type];
                  if (count === 0) return null;
                  const isActive = activeType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setActiveType(type);
                        if (selectedEntity && selectedEntity.entity !== type) {
                          setSelectedEntity(null);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                        isActive
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-secondary/60 text-muted-foreground border-border/50 hover:text-foreground"
                      }`}
                    >
                      {meta.plural} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Barre de recherche d'entité + filtres liste */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 sm:flex-initial min-w-[220px]">
                    <FontAwesomeIcon
                      icon={faSearch}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none"
                    />
                    <input
                      type="text"
                      value={entitySearch}
                      onChange={(e) => setEntitySearch(e.target.value)}
                      placeholder="Rechercher franchise, licence, studio..."
                      className="w-full pl-8 pr-8 py-2 text-sm bg-secondary border border-border/50 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none"
                    />
                    {entitySearch && (
                      <button
                        type="button"
                        onClick={() => setEntitySearch("")}
                        aria-label="Effacer la recherche"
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

              {/* Nuage d'entités cliquables */}
              {!isLoading && visibleOptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
                  {displayedChips.map((opt) => {
                    const meta = EXPLORE_ENTITY_META[opt.entity];
                    const isSelected =
                      selectedEntity?.entity === opt.entity &&
                      (selectedEntity.id === opt.id ||
                        selectedEntity.name.toLowerCase() === opt.name.toLowerCase());
                    return (
                      <button
                        key={`${opt.entity}-${opt.id}-${opt.name}`}
                        type="button"
                        onClick={() => handleSelectOption(opt)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                          isSelected
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : `${meta.badgeClass} hover:opacity-90`
                        }`}
                      >
                        {activeType === "all" && (
                          <span className="opacity-70 text-[10px] uppercase">
                            {meta.label}
                          </span>
                        )}
                        <span>{opt.name}</span>
                        <span className="opacity-75 font-bold">({opt.count})</span>
                      </button>
                    );
                  })}
                  {!showAllChips &&
                    !entitySearch.trim() &&
                    activeType === "all" &&
                    visibleOptions.length > 24 && (
                      <button
                        type="button"
                        onClick={() => setShowAllChips(true)}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold bg-secondary text-foreground hover:bg-secondary/80 border border-border/50"
                      >
                        Voir tout ({visibleOptions.length})
                      </button>
                    )}
                </div>
              )}
            </div>
          </div>

          {selectedEntity && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-primary/10 border border-primary/25">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-primary">
                  {EXPLORE_ENTITY_META[selectedEntity.entity].label} :
                </span>
                <span className="font-bold text-foreground">{selectedEntity.name}</span>
                <span className="text-muted-foreground">
                  ({filteredToys.length} jouet{filteredToys.length > 1 ? "s" : ""})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntity(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-background text-foreground border border-border hover:bg-secondary transition-colors"
              >
                <FontAwesomeIcon icon={faTimes} />
                Tout afficher
              </button>
            </div>
          )}

          <ToyGrid
            toys={paginatedToys}
            toyImageUrls={toyImageUrls}
            onEditToy={(toy) => setToyToEdit(toy)}
            onDeleteToy={(id) => setToyToDeleteId(id)}
            onToggleToyField={toggleToyField}
            updatingToyIds={updatingIds}
            isLoading={isLoading}
            isFiltered={
              !!selectedEntity ||
              selectedThemeId !== "all" ||
              statusFilter !== "all"
            }
            onResetFilters={() => {
              setSelectedEntity(null);
              setActiveType("all");
              setSelectedThemeId("all");
              setStatusFilter("all");
              setEntitySearch("");
            }}
            currentUserId={userId}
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
