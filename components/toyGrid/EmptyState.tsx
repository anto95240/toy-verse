import React from "react";
import type { EmptyContext } from "@/types/toyGrid";

export default function EmptyState({
  isSearchActive,
  isFiltered = false,
  onClearSearch,
  onResetFilters,
  emptyContext,
}: {
  isSearchActive?: boolean;
  isFiltered?: boolean;
  onClearSearch?: () => void;
  onResetFilters?: () => void;
  emptyContext?: EmptyContext;
}) {
  const isNewMode = emptyContext?.mode === "new";
  const isWishlistMode = emptyContext?.mode === "wishlist";

  const newMessage =
    emptyContext?.newScope === "incomplete"
      ? "Toutes vos fiches ont leurs champs importants renseignés."
      : emptyContext?.newScope === "recent"
        ? `Aucun jouet ajouté au cours des ${emptyContext?.recentDays ?? 14} derniers jours.`
        : `Aucun jouet ajouté récemment (${emptyContext?.recentDays ?? 14}j) ni à compléter.`;

  const message = isSearchActive
    ? "Aucun résultat pour cette recherche."
    : isFiltered
      ? "Aucun jouet ne correspond à ces filtres."
      : isNewMode
        ? newMessage
        : isWishlistMode
          ? "Aucun jouet dans la wishlist pour le moment."
          : "Cette collection est vide pour le moment.";

  return (
    <div className="text-center py-12 animate-in fade-in zoom-in-95">
      <div className="mb-4 text-6xl opacity-20">
        {isNewMode ? "✨" : isWishlistMode ? "💜" : "📦"}
      </div>
      <p className="text-muted-foreground text-lg mb-4">{message}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {isSearchActive && onClearSearch && (
          <button
            onClick={onClearSearch}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-full hover:opacity-90 transition-opacity font-medium"
          >
            Effacer la recherche
          </button>
        )}
        {!isSearchActive && isNewMode && emptyContext?.onExpandTo30Days && (
          <button
            onClick={emptyContext.onExpandTo30Days}
            className="px-6 py-2 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 transition-colors font-medium"
          >
            Afficher les 30 derniers jours
          </button>
        )}
        {!isSearchActive && isFiltered && onResetFilters && (
          <button
            onClick={onResetFilters}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-full hover:opacity-90 transition-opacity font-medium"
          >
            Effacer les filtres
          </button>
        )}
      </div>
    </div>
  );
}
