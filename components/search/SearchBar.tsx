"use client";

import { useCallback } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCamera,
  faSearch,
  faTimes,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { useRouter } from "next/navigation";
import { useSearchWithHistory } from "@/hooks/useSearchWithHistory";
import { useScanner } from "@/context/ScannerContext";
import { createSlug } from "@/utils/slugUtils";
import { SearchBarDropdown } from "./SearchBarDropdown";
import type { Toy } from "@/types/theme";

type ToyWithTheme = Toy & { theme_name: string };

/**
 * SearchBar Component
 * Reusable search input with dropdown results and history
 * Uses separated SearchBarDropdown component for cleaner structure
 */
export default function SearchBar({
  onResults,
  placeholder = "Rechercher...",
  className = "",
}: {
  onResults?: (r: ToyWithTheme[]) => void;
  placeholder?: string;
  className?: string;
}) {
  const router = useRouter();
  const { openScanner } = useScanner();

  const handleSearchResults = useCallback(
    (results: ToyWithTheme[]) => {
      if (onResults) onResults(results);
    },
    [onResults]
  );

  const {
    query,
    setQuery,
    suggestions,
    universeMatches,
    isLoading,
    showDropdown,
    setShowDropdown,
    showHistory,
    inputRef,
    dropdownRef,
    viewAll,
    clear,
    searchHistory,
    searchFromHistory,
    handleFocus,
    removeFromHistory,
    clearAllHistory,
  } = useSearchWithHistory(handleSearchResults);

  // Navigate to selected toy
  const handleSelectToy = useCallback(
    (toy: ToyWithTheme) => {
      const themeSlug = createSlug(toy.theme_name);
      const toyId = toy.id;

      setShowDropdown(false);
      clear();

      router.push(`/${themeSlug}?selectedToyId=${toyId}`);
    },
    [setShowDropdown, clear, router]
  );

  return (
    <div className={`relative w-full ${className} z-50`}>
      {/* Search Input */}
      <div
        className="relative flex items-center w-full bg-card border border-border/60 rounded-xl shadow-sm"
      >
        {/* Loupe centrée — padding uniforme dans le flex container */}
        <div className="flex items-center pl-4 shrink-0">
          <FontAwesomeIcon
            icon={isLoading ? faSpinner : faSearch}
            className={`text-sm transition-colors duration-300 ${
              isLoading ? "text-primary animate-spin" : "text-muted-foreground"
            }`}
          />
        </div>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={handleFocus}
          placeholder={placeholder}
          autoComplete="off"
          data-lpignore="true"
          suppressHydrationWarning
          className="search-input w-full bg-transparent py-3 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:outline-none focus:ring-0 focus:ring-offset-0 font-text"
        />
        {query && (
          <button
            onClick={clear}
            aria-label="réinitialiser la recherche"
            className="pr-2 text-muted-foreground hover:text-primary transition-colors duration-200 shrink-0"
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setShowDropdown(false);
            openScanner();
          }}
          title="Scanner un jouet"
          aria-label="Scanner un jouet"
          className="pr-3.5 pl-2 py-2 text-muted-foreground hover:text-primary transition-colors duration-200 shrink-0 border-l border-border/50"
        >
          <FontAwesomeIcon icon={faCamera} className="text-sm" />
        </button>
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <SearchBarDropdown
          suggestions={suggestions}
          universeMatches={universeMatches}
          query={query}
          isLoading={isLoading}
          showHistory={showHistory}
          searchHistory={searchHistory}
          dropdownRef={dropdownRef}
          onSelectToy={handleSelectToy}
          onSelectUniverse={() => {
            setShowDropdown(false);
            clear();
          }}
          onViewAll={viewAll}
          onSelectHistory={searchFromHistory}
          onRemoveHistory={removeFromHistory}
          onClearAll={clearAllHistory}
        />
      )}
    </div>
  );
}
