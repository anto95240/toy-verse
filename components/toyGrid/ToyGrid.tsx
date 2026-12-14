"use client";

import React from "react";
import ToyCard from "./ToyCard";
import EmptyState from "./EmptyState";
import { ToyDetailsModal } from "./ToyDetailsModal";
import type { ToyGridProps } from "@/types/toyGrid";

const GlobalResultsBanner = ({ onClear }: { onClear?: () => void }) => (
  <div className="mb-6 p-4 bg-blue-50/50 border border-blue-200 rounded-xl animate-in slide-in-from-top-2">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
        </span>
        <div>
          <p className="font-bold text-blue-900 text-sm">Résultats globaux</p>
          <p className="text-xs text-blue-700">
            Inclut des jouets d&apos;autres thèmes.
          </p>
        </div>
      </div>
      {onClear && (
        <button
          onClick={onClear}
          className="px-4 py-1.5 bg-white text-blue-600 border border-blue-200 text-xs font-bold rounded-lg hover:bg-blue-50 shadow-sm"
        >
          Tout effacer
        </button>
      )}
    </div>
  </div>
);

export default function ToyGrid({
  toys,
  toyImageUrls,
  onEditToy,
  onDeleteToy,
  onToggleToyField,
  updatingToyIds,
  missingFieldsByToyId,
  searchResults,
  isSearchActive = false,
  isLoading = false,
  isFiltered = false,
  onResetFilters,
  onClearSearch,
  currentThemeName,
  currentUserId,
  emptyContext,
}: ToyGridProps) {
  const [detailsToyId, setDetailsToyId] = React.useState<string | null>(null);

  const displayToys = isSearchActive && searchResults ? searchResults : toys;
  const detailsToy = React.useMemo(
    () => (detailsToyId ? displayToys.find((t) => t.id === detailsToyId) ?? null : null),
    [detailsToyId, displayToys]
  );
  const showGlobalBanner =
    isSearchActive &&
    searchResults &&
    searchResults.some((t) => t.theme_name !== currentThemeName);

  if (isLoading && displayToys.length === 0) {
    return (
      <div className="flex justify-center py-16">
        <div className="animate-spin h-10 w-10 border-b-2 border-primary rounded-full" />
      </div>
    );
  }

  if (displayToys.length === 0)
    return (
      <EmptyState
        isSearchActive={isSearchActive}
        isFiltered={isFiltered}
        onClearSearch={onClearSearch}
        onResetFilters={onResetFilters}
        emptyContext={emptyContext}
      />
    );

  return (
    <div className="w-full">
      {showGlobalBanner && <GlobalResultsBanner onClear={onClearSearch} />}
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 xl:gap-6">
        {displayToys.map((toy) => (
          <ToyCard
            key={toy.id}
            toy={toy}
            toyImageUrls={toyImageUrls}
            currentUserId={currentUserId}
            onEditToy={onEditToy}
            onDeleteToy={onDeleteToy}
            onToggleToyField={onToggleToyField}
            isUpdating={!!updatingToyIds?.[toy.id]}
            missingFields={missingFieldsByToyId?.[toy.id]}
            onViewDetails={() => setDetailsToyId(toy.id)}
            isFromDifferentTheme={Boolean(toy.theme_name) && toy.theme_name !== currentThemeName}
            themeName={currentThemeName}
          />
        ))}
      </ul>
      <ToyDetailsModal
        toy={detailsToy}
        isOpen={!!detailsToy}
        onClose={() => setDetailsToyId(null)}
        themeName={detailsToy?.theme_name || currentThemeName}
        onEdit={onEditToy}
        onToggleToyField={onToggleToyField}
        isUpdating={detailsToy ? !!updatingToyIds?.[detailsToy.id] : false}
        missingFields={detailsToy ? missingFieldsByToyId?.[detailsToy.id] : undefined}
      />
    </div>
  );
}
