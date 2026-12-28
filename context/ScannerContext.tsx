"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import ToyScannerModal from "@/components/search/ToyScannerModal";
import ToyModal from "@/components/toys/ToyModal";
import type { Theme, Toy } from "@/types/theme";
import type { ToyModalInitialPrefill } from "@/types/toyPrefill";

interface ScannerContextType {
  openScanner: () => void;
}

const ScannerContext = createContext<ScannerContextType | undefined>(undefined);

export function ScannerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { showToast } = useToast();
  const supabase = getSupabaseClient();

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [themes, setThemes] = useState<Theme[]>([]);

  // État pour la popup d'ajout lorsque le jouet scanné n'est pas dans la collection
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addPrefill, setAddPrefill] = useState<ToyModalInitialPrefill | null>(null);
  const [suggestedThemeId, setSuggestedThemeId] = useState<string>("");

  const openScanner = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      showToast("Connectez-vous pour scanner un jouet", "error");
      return;
    }

    setUserId(user.id);
    const { data: userThemes } = await supabase
      .from("themes")
      .select("*")
      .eq("user_id", user.id)
      .order("name");

    setThemes((userThemes ?? []) as Theme[]);
    setIsScannerOpen(true);
  }, [supabase, showToast]);

  const handleNotFoundAddToy = useCallback(
    (prefill: ToyModalInitialPrefill, themeIdSuggestion: string | null) => {
      setIsScannerOpen(false);
      if (themes.length === 0) {
        showToast(
          "Créez d'abord un thème sur l'accueil pour pouvoir ajouter ce jouet.",
          "error"
        );
        return;
      }

      const fallbackThemeId =
        themeIdSuggestion && themes.some((t) => t.id === themeIdSuggestion)
          ? themeIdSuggestion
          : themes[0].id;

      setSuggestedThemeId(fallbackThemeId);
      setAddPrefill(prefill);
      setIsAddModalOpen(true);
      showToast(
        "Jouet absent de votre collection — complétez la fiche pour l'ajouter !",
        "info"
      );
    },
    [themes, showToast]
  );

  const handleSavedToy = useCallback(
    (savedToy: Toy) => {
      void savedToy;
      setIsAddModalOpen(false);
      setAddPrefill(null);
      router.refresh();
    },
    [router]
  );

  const activeTheme =
    themes.find((t) => t.id === suggestedThemeId) ?? themes[0] ?? null;

  return (
    <ScannerContext.Provider value={{ openScanner }}>
      {children}

      {userId && (
        <ToyScannerModal
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          userId={userId}
          onNotFoundAddToy={handleNotFoundAddToy}
        />
      )}

      {userId && activeTheme && isAddModalOpen && (
        <ToyModal
          isOpen={isAddModalOpen}
          onClose={() => {
            setIsAddModalOpen(false);
            setAddPrefill(null);
          }}
          themeId={activeTheme.id}
          themeName={activeTheme.name}
          themeProfileId={activeTheme.profile_id}
          userId={userId}
          toy={null}
          initialPrefill={addPrefill}
          allowThemeSelection={true}
          availableThemes={themes}
          onSave={handleSavedToy}
        />
      )}
    </ScannerContext.Provider>
  );
}

export function useScanner() {
  const ctx = useContext(ScannerContext);
  if (!ctx) {
    throw new Error("useScanner doit être utilisé dans un ScannerProvider");
  }
  return ctx;
}
