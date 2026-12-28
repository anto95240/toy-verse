"use client";

import { Session } from "@supabase/supabase-js";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { Toy } from "@/types/theme";

import Navbar from "@/components/layout/Navbar";
import ScrollToTop from "@/components/common/ScrollToTop";

import { useToyFilters } from "@/hooks/toys/useToyFilters";
import { useToyImages } from "@/hooks/toys/useToyImages";
import { useQuickToyUpdate } from "@/hooks/toys/useQuickToyUpdate";
import { useToast } from "@/context/ToastContext";
import { useFab } from "@/context/FabContext";
import type { ThemeViewState } from "@/utils/themeViewQuery";
import { DEFAULT_THEME_VIEW } from "@/utils/themeViewQuery";
import type { ThemeProfile } from "@/lib/themeProfile";
import { dbProfileToThemeProfile } from "@/lib/themeProfileCompat";
import { resolveThemeProfileForCheck } from "@/utils/toyCompleteness";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";

import ToyPageContent from "./ToyPageContent";
import ToyPageActions from "./ToyPageActions";

interface Props {
  theme: {
    themeId: string;
    themeName: string;
    profile_id: string | null;
    image_url: string | null;
    toysCount: number;
    userId: string;
  };
  prenom?: string;
  initialView?: ThemeViewState;
}

export default function ToyPageClient({
  theme,
  prenom = "",
  initialView = DEFAULT_THEME_VIEW,
}: Props) {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseClient(), []);
  const { showToast } = useToast();
  const { registerAction } = useFab();

  // Auth state
  const [session, setSession] = useState<Session | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>(theme.userId);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [toyToEdit, setToyToEdit] = useState<Toy | null>(null);
  const [toyToDeleteId, setToyToDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [customProfilesById, setCustomProfilesById] = useState<
    Map<string, ThemeProfile>
  >(() => new Map());

  useEffect(() => {
    if (!theme.profile_id) return;
    let cancelled = false;
    fetch("/api/profile/theme-profiles")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { profiles?: ThemeProfileDB[] } | null) => {
        if (cancelled || !data?.profiles) return;
        const map = new Map<string, ThemeProfile>();
        for (const p of data.profiles) {
          map.set(p.id, dbProfileToThemeProfile(p));
        }
        setCustomProfilesById(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [theme.profile_id]);

  const activeThemeProfile = useMemo(
    () =>
      resolveThemeProfileForCheck(
        theme.themeName,
        theme.profile_id,
        customProfilesById
      ),
    [theme.themeName, theme.profile_id, customProfilesById]
  );

  // Data hooks (from useHomeLogic refactoring)
  const {
    toys,
    allToys,
    setToys,
    categories,
    subcategories,
    studios,
    locations,
    releaseYears,
    giftYears,
    filters,
    filterCounts,
    totalToys,
    isLoading: toysLoading,
    toggleCategory,
    toggleSubcategory,
    toggleStudio,
    toggleLocation,
    handleNbPiecesChange,
    handleExposedChange,
    handleSoonChange,
    handleReleaseYearChange,
    handleGiftOccasionChange,
    handleGiftYearChange,
    handleWithoutUniverseChange,
    resetFilters,
  } = useToyFilters(theme.themeId, true, initialView.filters);

  const { toyImageUrls, removeToyImageUrl } = useToyImages(allToys, currentUserId);
  const { toggleToyField, updatingIds } = useQuickToyUpdate(setToys);

  // Initialize auth
  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        router.replace("/auth");
      } else {
        setSession(data.session);
        setCurrentUserId(data.session.user.id);
      }
    };
    init();
  }, [router, supabase]);

  // Register FAB action
  useEffect(() => {
    registerAction(() => {
      setToyToEdit(null);
      setIsModalOpen(true);
    });
  }, [registerAction]);

  // Handle save toy
  const handleSaveToy = useCallback(
    (savedToy: Toy) => {
      setToys((prev) => {
        const exists = prev.find((t) => t.id === savedToy.id);
        if (exists) {
          return prev.map((t) => (t.id === savedToy.id ? savedToy : t));
        }
        return [savedToy, ...prev];
      });
      if (savedToy.photo_url) {
        removeToyImageUrl(savedToy.id);
      }
    },
    [setToys, removeToyImageUrl]
  );

  // Handle delete toy
  const handleConfirmDelete = useCallback(async () => {
    if (!toyToDeleteId) return;
    setIsDeleting(true);
    const { error } = await supabase
      .from("toys")
      .delete()
      .eq("id", toyToDeleteId);

    if (!error) {
      setToys((prev) => prev.filter((t) => t.id !== toyToDeleteId));
      removeToyImageUrl(toyToDeleteId);
      showToast("Jouet supprimé", "success");
    } else {
      showToast("Erreur lors de la suppression", "error");
    }
    setIsDeleting(false);
    setToyToDeleteId(null);
  }, [toyToDeleteId, supabase, setToys, removeToyImageUrl, showToast]);

  const displayName = session?.user.user_metadata?.first_name || prenom;

  return (
    <>
      <Navbar
        prenom={displayName}
        isGlobal={true}
      />
      <ScrollToTop />

      <ToyPageContent
        theme={theme}
        toys={toys}
        catalog={allToys}
        categories={categories}
        subcategories={subcategories}
        studios={studios}
        locations={locations}
        releaseYears={releaseYears}
        giftYears={giftYears}
        filters={filters}
        filterCounts={filterCounts}
        totalToys={totalToys}
        toysLoading={toysLoading}
        initialPage={initialView.page}
        initialSort={initialView.sort}
        initialPerPage={initialView.perPage}
        initialTab={initialView.view}
        initialRecentDays={initialView.recentDays}
        initialNewScope={initialView.newScope}
        themeProfile={activeThemeProfile}
        toyImageUrls={toyImageUrls}
        currentUserId={currentUserId}
        updatingToyIds={updatingIds}
        onToggleToyField={toggleToyField}
        onToggleCategory={toggleCategory}
        onToggleSubcategory={toggleSubcategory}
        onToggleStudio={toggleStudio}
        onToggleLocation={toggleLocation}
        onNbPiecesChange={handleNbPiecesChange}
        onExposedChange={handleExposedChange}
        onSoonChange={handleSoonChange}
        onReleaseYearChange={handleReleaseYearChange}
        onGiftOccasionChange={handleGiftOccasionChange}
        onGiftYearChange={handleGiftYearChange}
        onWithoutUniverseChange={handleWithoutUniverseChange}
        onResetFilters={resetFilters}
        onEditToy={(toy: Toy) => {
          setToyToEdit(toy);
          setIsModalOpen(true);
        }}
        onDeleteToy={(toyId: string) => {
          setToyToDeleteId(toyId);
        }}
      />

      <ToyPageActions
        isOpen={isModalOpen}
        themeId={theme.themeId}
        userId={theme.userId}
        themeName={theme.themeName}
        themeProfileId={theme.profile_id}
        toyToEdit={toyToEdit}
        toyToDeleteId={toyToDeleteId}
        isDeleting={isDeleting}
        toys={toys}
        searchResults={[]}
        onCloseModal={() => {
          setIsModalOpen(false);
          setToyToEdit(null);
        }}
        onOpenModal={() => {
          setToyToEdit(null);
          setIsModalOpen(true);
        }}
        onSaveToy={handleSaveToy}
        onConfirmDelete={handleConfirmDelete}
        onCloseDeleteModal={() => {
          setToyToDeleteId(null);
        }}
      />
    </>
  );
}