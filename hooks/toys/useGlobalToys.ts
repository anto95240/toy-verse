import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { resolveV2DataForToys } from "@/lib/resolveToyV2Data";
import { useToyImages } from "@/hooks/toys/useToyImages";
import { useQuickToyUpdate } from "@/hooks/toys/useQuickToyUpdate";
import { useToast } from "@/context/ToastContext";
import type { Theme, Toy } from "@/types/theme";
import type { ThemeProfile } from "@/lib/themeProfile";
import { dbProfileToThemeProfile } from "@/lib/themeProfileCompat";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";

/**
 * Charge tous les jouets et thèmes de l'utilisateur avec résolution V2,
 * gestion d'images, bascules rapides, sauvegarde et suppression.
 */
export function useGlobalToys(userId: string) {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const { showToast } = useToast();

  const [allToys, setAllToys] = useState<Toy[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [customProfilesById, setCustomProfilesById] = useState<
    Map<string, ThemeProfile>
  >(() => new Map());
  const [isLoading, setIsLoading] = useState(true);

  const [toyToEdit, setToyToEdit] = useState<Toy | null>(null);
  const [toyToDeleteId, setToyToDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { toyImageUrls, removeToyImageUrl } = useToyImages(allToys, userId);
  const { toggleToyField, updatingIds } = useQuickToyUpdate(setAllToys);

  useEffect(() => {
    let cancelled = false;

    const loadAll = async () => {
      setIsLoading(true);
      try {
        const [{ data: themesData, error: themesErr }, profilesRes] =
          await Promise.all([
            supabase
              .from("themes")
              .select("*")
              .eq("user_id", userId)
              .order("name"),
            fetch("/api/profile/theme-profiles").catch(() => null),
          ]);

        if (cancelled) return;
        if (themesErr) {
          console.error("Erreur chargement thèmes globaux:", themesErr);
          return;
        }

        if (profilesRes?.ok) {
          const profilesJson = (await profilesRes.json()) as {
            profiles?: ThemeProfileDB[];
          };
          const map = new Map<string, ThemeProfile>();
          for (const p of profilesJson.profiles ?? []) {
            map.set(p.id, dbProfileToThemeProfile(p));
          }
          if (!cancelled) setCustomProfilesById(map);
        }

        const themeList = (themesData || []) as Theme[];
        const themeNameMap = new Map(themeList.map((t) => [t.id, t.name]));
        setThemes(themeList);

        const themeIds = themeList.map((t) => t.id);
        const { data: toysData, error: toysErr } =
          themeIds.length > 0
            ? await supabase
                .from("toys")
                .select("*")
                .in("theme_id", themeIds)
                .order("created_at", { ascending: false })
            : { data: [], error: null };

        if (cancelled) return;
        if (toysErr) {
          console.error("Erreur chargement jouets globaux:", toysErr);
          return;
        }

        const toysWithTheme: Toy[] = ((toysData || []) as Toy[]).map((toy) => ({
          ...toy,
          theme_name: themeNameMap.get(toy.theme_id) || "",
        }));

        const enriched = await resolveV2DataForToys(toysWithTheme);
        if (!cancelled) setAllToys(enriched);
      } catch (err) {
        console.error("Erreur inattendue chargement global:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadAll();
    return () => {
      cancelled = true;
    };
  }, [supabase, userId]);

  const themeMap = useMemo(
    () => new Map(themes.map((t) => [t.id, t])),
    [themes]
  );

  const handleSaveToy = useCallback(
    (savedToy: Toy) => {
      const themeName = themeMap.get(savedToy.theme_id)?.name || "";
      setAllToys((prev) =>
        prev.map((t) =>
          t.id === savedToy.id ? { ...savedToy, theme_name: themeName } : t
        )
      );
      if (savedToy.photo_url) {
        removeToyImageUrl(savedToy.id);
      }
    },
    [themeMap, removeToyImageUrl]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!toyToDeleteId) return;
    setIsDeleting(true);
    const { error } = await supabase
      .from("toys")
      .delete()
      .eq("id", toyToDeleteId);
    if (!error) {
      setAllToys((prev) => prev.filter((t) => t.id !== toyToDeleteId));
      removeToyImageUrl(toyToDeleteId);
      showToast("Jouet supprimé", "success");
    } else {
      showToast("Erreur lors de la suppression", "error");
    }
    setIsDeleting(false);
    setToyToDeleteId(null);
  }, [toyToDeleteId, supabase, removeToyImageUrl, showToast]);

  return {
    allToys,
    setAllToys,
    themes,
    themeMap,
    customProfilesById,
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
  };
}
