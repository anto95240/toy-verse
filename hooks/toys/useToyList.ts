import { useState, useEffect, useMemo } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { Toy } from "@/types/theme";
import type { Filters } from "@/types/filters";
import { toyMatchesFilters } from "@/utils/toyFacets";
import { resolveV2DataForToys } from "@/lib/resolveToyV2Data";

/**
 * Hook for loading and filtering the toy list.
 * After loading, resolves the V2 referential IDs to names
 * so that ToyCard can display up-to-date V2 info (franchise, studio, etc.)
 */
export function useToyList(
  themeId: string,
  filters: Filters,
  sessionExists: boolean
) {
  const [allToys, setAllToys] = useState<Toy[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = useMemo(() => getSupabaseClient(), []);

  useEffect(() => {
    if (!sessionExists) return;

    let cancelled = false;

    const loadToys = async (silent: boolean) => {
      if (!silent) setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("toys")
          .select("*")
          .eq("theme_id", themeId);

        if (cancelled) return;

        if (error) {
          console.error("❌ Erreur lors du chargement des toys:", {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
          });
          return;
        }

        const sorted = (data || []).sort((a: Toy, b: Toy) => {
          if (!a.numero) return 1;
          if (!b.numero) return -1;
          const numA = parseInt(a.numero.toString(), 10);
          const numB = parseInt(b.numero.toString(), 10);
          return isNaN(numA) || isNaN(numB)
            ? a.numero.localeCompare(b.numero)
            : numA - numB;
        });

        const enriched = await resolveV2DataForToys(sorted);
        if (!cancelled) setAllToys(enriched);
      } catch (err) {
        console.error("💥 Erreur inattendue lors du chargement des toys:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadToys(false);

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const sub = supabase
      .channel(`toys-list-${themeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "toys",
          filter: `theme_id=eq.${themeId}`,
        },
        () => {
          if (cancelled) return;
          if (refreshTimer) clearTimeout(refreshTimer);
          refreshTimer = setTimeout(() => {
            if (!cancelled) loadToys(true);
          }, 400);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      if (refreshTimer) clearTimeout(refreshTimer);
      sub.unsubscribe();
    };
  }, [sessionExists, themeId, supabase]);

  const toys = useMemo(
    () => allToys.filter((toy) => toyMatchesFilters(toy, filters)),
    [allToys, filters]
  );

  return {
    toys,
    allToys,
    setToys: setAllToys,
    isLoading,
  };
}
