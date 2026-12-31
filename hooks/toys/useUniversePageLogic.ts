import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useGlobalToys } from "@/hooks/toys/useGlobalToys";
import { useToySorting } from "@/hooks/toys/useToySorting";
import { useToast } from "@/context/ToastContext";
import { createSlug } from "@/utils/slugUtils";
import {
  savePinnedShortcuts,
  saveUniverseCustomization,
} from "@/app/actions/preferences";
import { DEFAULT_RECENT_DAYS, type RecentDays } from "@/utils/recentToys";
import {
  DEFAULT_NEW_SCOPE,
  getMissingImportantFields,
  matchesNewTab,
  resolveThemeProfileForCheck,
  type NewTabScope,
} from "@/utils/toyCompleteness";
import type { Theme, Toy } from "@/types/theme";
import type { PinnedShortcut } from "@/types/universe";

interface UseUniversePageLogicProps {
  userId: string;
  universe: {
    id: string;
    kind?: "universe" | "film";
    name: string;
    slug: string;
    accentColor: string;
    imageUrl: string | null;
    includedIds: string[];
  };
  initialPinnedShortcuts: PinnedShortcut[];
  initialTab: "collection" | "wishlist" | "new";
  initialThemeSlug: string;
  initialRecentDays: RecentDays;
  initialNewScope: NewTabScope;
}

export function useUniversePageLogic({
  userId,
  universe,
  initialPinnedShortcuts,
  initialTab,
  initialThemeSlug,
  initialRecentDays,
  initialNewScope,
}: UseUniversePageLogicProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isSavingPref, startTransition] = useTransition();

  const globalToys = useGlobalToys(userId);
  const { allToys, setAllToys, themes, themeMap, customProfilesById } = globalToys;

  const [tab, setTab] = useState<"collection" | "wishlist" | "new">(initialTab);
  const [selectedThemeSlug, setSelectedThemeSlug] = useState(initialThemeSlug);
  const [selectedChildId, setSelectedChildId] = useState("all");
  const [selectedCharacterId, setSelectedCharacterId] = useState("all");
  const [recentDays, setRecentDays] = useState<RecentDays>(initialRecentDays);
  const [newScope, setNewScope] = useState<NewTabScope>(initialNewScope);
  const [searchQuery, setSearchQuery] = useState("");
  const [exposedOnly, setExposedOnly] = useState<boolean | null>(null);

  const [accentColor, setAccentColor] = useState(universe.accentColor);
  const [bannerImageUrl, setBannerImageUrl] = useState(universe.imageUrl || "");
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [draftColor, setDraftColor] = useState(universe.accentColor);
  const [draftImage, setDraftImage] = useState(universe.imageUrl || "");

  const [pinnedShortcuts, setPinnedShortcuts] = useState(initialPinnedShortcuts);
  const [isPickThemeOpen, setIsPickThemeOpen] = useState(false);
  const [createTargetTheme, setCreateTargetTheme] = useState<Theme | null>(null);

  const isFilm = universe.kind === "film";
  const includedSet = useMemo(() => new Set(universe.includedIds), [universe.includedIds]);
  const universeToys = useMemo(() => {
    if (isFilm) {
      return allToys.filter((toy) => {
        const s =
          typeof toy.custom_fields_values?.series === "string"
            ? toy.custom_fields_values.series.trim()
            : "";
        return s ? createSlug(s) === universe.slug : false;
      });
    }
    return allToys.filter((toy) =>
      (toy.franchise_ids ?? []).some((fid) => includedSet.has(fid))
    );
  }, [allToys, includedSet, isFilm, universe.slug]);

  const missingFieldsByToyId = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const toy of universeToys) {
      const theme = themeMap.get(toy.theme_id);
      const themeName = toy.theme_name || theme?.name || "";
      const profile = resolveThemeProfileForCheck(themeName, theme?.profile_id, customProfilesById);
      const missing = getMissingImportantFields(toy, themeName, profile);
      if (missing.length > 0) map[toy.id] = missing;
    }
    return map;
  }, [universeToys, themeMap, customProfilesById]);

  const themePills = useMemo(() => {
    const counts = new Map<string, { theme: Theme; slug: string; count: number }>();
    for (const toy of universeToys) {
      const t = themeMap.get(toy.theme_id);
      if (!t) continue;
      const slug = t.slug || createSlug(t.name);
      const existing = counts.get(t.id);
      if (existing) existing.count += 1;
      else counts.set(t.id, { theme: t, slug, count: 1 });
    }
    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.theme.name.localeCompare(b.theme.name, "fr")
    );
  }, [universeToys, themeMap]);

  const activeThemePill = useMemo(
    () =>
      selectedThemeSlug
        ? themePills.find((p) => p.slug === selectedThemeSlug)?.theme ??
        themes.find((t) => (t.slug || createSlug(t.name)) === selectedThemeSlug) ??
        null
        : null,
    [selectedThemeSlug, themePills, themes]
  );

  const stats = useMemo(() => {
    const total = universeToys.length;
    const exposed = universeToys.filter((t) => t.is_exposed).length;
    const wishlist = universeToys.filter((t) => t.is_soon).length;
    const incomplete = universeToys.filter((t) => (missingFieldsByToyId[t.id]?.length ?? 0) > 0).length;
    return {
      total,
      collection: total - wishlist,
      wishlist,
      exposed,
      exposedPct: total > 0 ? Math.round((exposed / total) * 100) : 0,
      incomplete,
    };
  }, [universeToys, missingFieldsByToyId]);

  const characterOptions = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const toy of universeToys) {
      for (const ch of toy.v2_data?.character_ids ?? []) {
        if (!ch?.id || !ch?.name) continue;
        const existing = counts.get(ch.id);
        if (existing) existing.count += 1;
        else counts.set(ch.id, { id: ch.id, name: ch.name, count: 1 });
      }
    }
    return Array.from(counts.values()).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr")
    );
  }, [universeToys]);

  const scopedToys = useMemo(
    () =>
      universeToys.filter((toy) => {
        if (selectedThemeSlug) {
          const t = themeMap.get(toy.theme_id);
          if ((t ? t.slug || createSlug(t.name) : "") !== selectedThemeSlug) return false;
        }
        if (selectedChildId !== "all" && !(toy.franchise_ids ?? []).includes(selectedChildId)) {
          return false;
        }
        if (
          selectedCharacterId !== "all" &&
          !(toy.character_ids ?? []).includes(selectedCharacterId)
        ) {
          return false;
        }
        return true;
      }),
    [universeToys, selectedThemeSlug, selectedChildId, selectedCharacterId, themeMap]
  );

  const tabCounts = useMemo(() => {
    const wishlist = scopedToys.filter((t) => t.is_soon).length;
    const recent = scopedToys.filter((t) =>
      matchesNewTab(t, { scope: newScope, recentDays, missingFields: missingFieldsByToyId[t.id] ?? [] })
    ).length;
    return { collection: scopedToys.length - wishlist, wishlist, recent };
  }, [scopedToys, newScope, recentDays, missingFieldsByToyId]);

  const filteredToys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedToys.filter((toy) => {
      if (tab === "wishlist" && !toy.is_soon) return false;
      if (tab === "collection" && toy.is_soon) return false;
      if (
        tab === "new" &&
        !matchesNewTab(toy, { scope: newScope, recentDays, missingFields: missingFieldsByToyId[toy.id] ?? [] })
      ) {
        return false;
      }
      if (exposedOnly === true && !toy.is_exposed) return false;
      if (exposedOnly === false && toy.is_exposed) return false;
      if (q) {
        const hay = [toy.nom, toy.numero, toy.theme_name, toy.categorie, toy.studio]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedToys, tab, newScope, recentDays, missingFieldsByToyId, exposedOnly, searchQuery]);

  const sorting = useToySorting(filteredToys, [], false, "", { sort: "added_desc" });
  const { resetPage } = sorting;

  useEffect(() => {
    resetPage();
  }, [
    tab,
    selectedThemeSlug,
    selectedChildId,
    selectedCharacterId,
    newScope,
    recentDays,
    exposedOnly,
    searchQuery,
    resetPage,
  ]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (tab !== "collection") params.set("tab", tab);
    if (selectedThemeSlug) params.set("theme", selectedThemeSlug);
    if (tab === "new") {
      if (newScope !== DEFAULT_NEW_SCOPE) params.set("scope", newScope);
      if (recentDays !== DEFAULT_RECENT_DAYS) params.set("days", String(recentDays));
    }
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
  }, [tab, selectedThemeSlug, newScope, recentDays]);

  const handleContextualAdd = useCallback(() => {
    if (activeThemePill) setCreateTargetTheme(activeThemePill);
    else if (themes.length === 1) setCreateTargetTheme(themes[0]);
    else setIsPickThemeOpen(true);
  }, [activeThemePill, themes]);

  const handleSaveCreatedToy = useCallback(
    (savedToy: Toy) => {
      const themeName = themeMap.get(savedToy.theme_id)?.name || "";
      setAllToys((prev) =>
        prev.some((t) => t.id === savedToy.id)
          ? prev.map((t) => (t.id === savedToy.id ? { ...savedToy, theme_name: themeName } : t))
          : [{ ...savedToy, theme_name: themeName }, ...prev]
      );
    },
    [setAllToys, themeMap]
  );

  const activeThemeSlug = activeThemePill
    ? activeThemePill.slug || createSlug(activeThemePill.name)
    : "";
  const basePrefix = isFilm ? "film" : "universe";
  const baseRoute = isFilm ? `/film/${universe.slug}` : `/univers/${universe.slug}`;
  const currentShortcutId = activeThemePill
    ? `${basePrefix}_theme:${universe.slug}:${activeThemeSlug}`
    : `${basePrefix}:${universe.slug}`;
  const isCurrentPinned = pinnedShortcuts.some((s) => s.id === currentShortcutId);

  const handleTogglePinCurrent = () => {
    const exists = pinnedShortcuts.some((s) => s.id === currentShortcutId);
    const next = exists
      ? pinnedShortcuts.filter((s) => s.id !== currentShortcutId)
      : [
        activeThemePill
          ? {
            id: currentShortcutId,
            label: `${activeThemePill.name} ${universe.name}`,
            subtitle: `${isFilm ? "Film" : "Univers"} ${universe.name}`,
            href: `${baseRoute}?theme=${activeThemeSlug}`,
            kind: "universe_theme" as const,
            accentColor,
            universeSlug: universe.slug,
            themeSlug: activeThemeSlug,
          }
          : {
            id: currentShortcutId,
            label: universe.name,
            subtitle: `${isFilm ? "Film / Série" : "Univers"} · ${stats.total} jouets`,
            href: baseRoute,
            kind: "universe" as const,
            accentColor,
            universeSlug: universe.slug,
          },
        ...pinnedShortcuts,
      ].slice(0, 12);

    setPinnedShortcuts(next);
    startTransition(async () => {
      const res = await savePinnedShortcuts(next);
      if (res.success) {
        showToast(exists ? "Raccourci retiré de l'accueil" : "Épinglé sur l'accueil", "success");
      }
    });
  };

  const handleSaveCustomization = (e: React.FormEvent) => {
    e.preventDefault();
    const nextColor = draftColor.trim() || universe.accentColor;
    const nextImg = draftImage.trim() || null;
    setAccentColor(nextColor);
    setBannerImageUrl(nextImg || "");
    setIsCustomizeOpen(false);

    startTransition(async () => {
      const res = await saveUniverseCustomization({
        franchiseId: universe.id,
        slug: universe.slug,
        accentColor: nextColor,
        imageUrl: nextImg,
      });
      if (res.success) {
        showToast("Apparence de l'univers enregistrée", "success");
        router.refresh();
      } else {
        showToast(res.error || "Erreur d'enregistrement", "error");
      }
    });
  };

  return {
    ...globalToys,
    ...sorting,
    isSavingPref,
    tab,
    setTab,
    selectedThemeSlug,
    setSelectedThemeSlug,
    selectedChildId,
    setSelectedChildId,
    selectedCharacterId,
    setSelectedCharacterId,
    characterOptions,
    recentDays,
    setRecentDays,
    newScope,
    setNewScope,
    searchQuery,
    setSearchQuery,
    exposedOnly,
    setExposedOnly,
    accentColor,
    bannerImageUrl,
    isCustomizeOpen,
    setIsCustomizeOpen,
    draftColor,
    setDraftColor,
    draftImage,
    setDraftImage,
    isPickThemeOpen,
    setIsPickThemeOpen,
    createTargetTheme,
    setCreateTargetTheme,
    universeToysCount: universeToys.length,
    missingFieldsByToyId,
    themePills,
    activeThemePill,
    stats,
    tabCounts,
    isCurrentPinned,
    handleContextualAdd,
    handleSaveCreatedToy,
    handleTogglePinCurrent,
    handleSaveCustomization,
  };
}
