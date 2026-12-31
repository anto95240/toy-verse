"use client";

import React from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSearch,
  faSpinner,
  faChevronRight,
  faHashtag,
  faCalendar,
  faStar,
} from "@fortawesome/free-solid-svg-icons";
import SearchSuggestionImage from "./SearchSuggestionImage";
import type { ToyWithTheme } from "@/hooks/useSearchToys";
import type { UniverseSearchHit } from "@/hooks/useSearchWithHistory";
import { formatReleaseYear } from "@/lib/themeProfile";

interface SearchResultsListProps {
  isLoading: boolean;
  results: ToyWithTheme[];
  universeMatches?: UniverseSearchHit[];
  query: string;
  onSelectToy: (toy: ToyWithTheme) => void;
  onSelectUniverse?: () => void;
}

/**
 * Component for displaying search results
 * Shows loading state, found results, or empty state
 */
export function SearchResultsList({
  isLoading,
  results,
  universeMatches = [],
  query,
  onSelectToy,
  onSelectUniverse,
}: SearchResultsListProps) {
  const hasAny = universeMatches.length > 0 || results.length > 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-card border border-border rounded-2xl p-3">
      {isLoading ? (
        <div className="flex justify-center items-center h-20">
          <FontAwesomeIcon
            icon={faSpinner}
            className="text-2xl text-primary animate-spin"
          />
        </div>
      ) : hasAny ? (
        <div className="space-y-3">
          {universeMatches.length > 0 && (
            <div className="rounded-xl bg-primary/5 border border-primary/20 p-2 space-y-1">
              <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                <FontAwesomeIcon icon={faStar} className="text-[10px]" />
                Univers correspondants
              </div>
              {universeMatches.map((u) => (
                <Link
                  key={u.id}
                  href={`/univers/${u.slug}`}
                  onClick={onSelectUniverse}
                  className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-primary/10 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: u.accentColor }}
                    />
                    <span className="font-semibold text-sm truncate">
                      Franchise · {u.name}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {u.count} jouet{u.count > 1 ? "s" : ""} →
                  </span>
                </Link>
              ))}
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-muted-foreground py-1 sticky top-0 -mt-1 -mx-3 px-4 mb-2 bg-card/85 backdrop-blur-sm">
                {results.length} résultat{results.length > 1 ? "s" : ""}
              </div>
              {results.map((toy) => (
                <div
                  key={toy.id}
                  onClick={() => onSelectToy(toy)}
                  className="group flex items-center gap-3 p-3 rounded-lg hover:bg-primary/10 cursor-pointer transition-all duration-200"
                >
                  {/* Image */}
                  <div className="w-12 h-12 flex-shrink-0 rounded-lg overflow-hidden bg-secondary">
                    <SearchSuggestionImage toy={toy} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                      {toy.nom}
                    </h4>
                    <div className="text-xs text-muted-foreground mt-1 truncate">
                      📦 {toy.theme_name}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1 flex-wrap">
                      {toy.numero && (
                        <span className="bg-secondary px-1.5 py-0.5 rounded font-mono font-bold flex items-center gap-1">
                          <FontAwesomeIcon icon={faHashtag} className="text-xs" />
                          {toy.numero}
                        </span>
                      )}
                      {formatReleaseYear(toy.release_date) && (
                        <span className="bg-sky-500/10 text-sky-800 dark:text-sky-200 px-1.5 py-0.5 rounded text-xs flex items-center gap-1">
                          <FontAwesomeIcon icon={faCalendar} className="text-xs" />
                          Sortie {formatReleaseYear(toy.release_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Arrow */}
                  <FontAwesomeIcon
                    icon={faChevronRight}
                    className="text-xs text-muted-foreground/30 group-hover:text-primary/70 flex-shrink-0 transition-colors"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : query.trim().length >= 2 ? (
        <div className="flex flex-col items-center justify-center h-20 text-muted-foreground">
          <FontAwesomeIcon icon={faSearch} className="text-3xl mb-2 opacity-30" />
          <p className="text-sm">Aucun résultat trouvé</p>
        </div>
      ) : null}
    </div>
  );
}
