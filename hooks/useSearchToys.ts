import { useState, useCallback, useEffect, useMemo } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { Toy } from "@/types/theme";
import type { UniverseSearchHit } from "@/hooks/useSearchWithHistory";

export type ToyWithTheme = Toy & { theme_name: string };

type SupabaseToyResponse = Toy & { themes: { name: string } | null };

/**
 * Hook for searching toys with debouncing
 * Returns search results and loading state
 */
export function useSearchToys() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ToyWithTheme[]>([]);
  const [universeMatches, setUniverseMatches] = useState<UniverseSearchHit[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const supabase = useMemo(() => getSupabaseClient(), []);

  // Perform actual search against Supabase
  const performSearch = useCallback(
    async (searchQuery: string) => {
      if (searchQuery.trim().length < 2) {
        setResults([]);
        setUniverseMatches([]);
        return;
      }

      setIsLoading(true);
      try {
        const safeQuery = searchQuery.replace(/[%_\\,]/g, " ").replace(/\s+/g, " ").trim();
        if (safeQuery.length < 2) {
          setResults([]);
          setUniverseMatches([]);
          return;
        }

        const [toysRes, universesRes] = await Promise.all([
          supabase
            .from("toys")
            .select("id, nom, numero, photo_url, release_date, categorie, theme_id, themes(name)")
            .or(
              `nom.ilike.%${safeQuery}%,categorie.ilike.%${safeQuery}%,numero.ilike.%${safeQuery}%`
            )
            .limit(12),
          fetch(`/api/referential/explore-search?q=${encodeURIComponent(searchQuery.trim())}`)
            .then((r) => (r.ok ? r.json() : { universes: [] }))
            .catch(() => ({ universes: [] })),
        ]);

        const { data, error } = toysRes;
        setUniverseMatches(
          Array.isArray(universesRes?.universes)
            ? (universesRes.universes as UniverseSearchHit[])
            : []
        );

        if (error) {
          console.error("Search error:", error);
          setResults([]);
        } else if (data) {
          const typedData = data as unknown as SupabaseToyResponse[];
          setResults(
            typedData.map((t) => ({
              ...t,
              theme_name: t.themes?.name || "Inconnu",
            }))
          );
        }
      } catch (err) {
        console.error("Search error:", err);
        setResults([]);
        setUniverseMatches([]);
      } finally {
        setIsLoading(false);
      }
    },
    [supabase]
  );

  // Debounce search on query change (150ms delay)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 2) {
        setHasSearched(true);
        performSearch(query);
      } else if (query.trim().length === 0) {
        setHasSearched(false);
        setResults([]);
        setUniverseMatches([]);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [query, performSearch]);

  return {
    query,
    setQuery,
    results,
    universeMatches,
    isLoading,
    hasSearched,
  };
}
