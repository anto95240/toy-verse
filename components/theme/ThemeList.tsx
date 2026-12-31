"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { createSlug } from "@/utils/slugUtils";
import { useThemeList } from "@/hooks/themes/useThemeList";
import { ThemeCard } from "@/components/theme/ThemeCard";
import Modal from "@/components/ui/Modal";
import ThemeForm from "@/components/theme/ThemeForm";
import DeleteConfirmationModal from "@/components/common/DeleteConfirmationModal";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { useFab } from "@/context/FabContext";
import type { Theme } from "@/types/theme";

interface ThemesListProps {
  initialThemes: Theme[];
  userId: string;
  onThemeClick?: (theme: Theme) => void;
  filterQuery?: string;
}

export default function ThemesList({
  initialThemes,
  userId,
  onThemeClick,
  filterQuery = "",
}: ThemesListProps) {
  const router = useRouter();
  const supabase = getSupabaseClient();
  const { showToast } = useToast();
  const { registerAction } = useFab();

  const [loading, setLoading] = React.useState(false);

  const {
    themes,
    imageUrls,
    editingTheme,
    isEditOpen,
    openEdit,
    closeEdit,
    deletingTheme,
    setDeletingTheme,
    isDeleting,
    confirmDelete,
    addTheme,
    updateTheme,
  } = useThemeList(initialThemes);

  useEffect(() => {
    registerAction(() => openEdit());
  }, [registerAction, openEdit]);

  const handleFormSubmit = async (name: string, file: File | null, profileId: string | null) => {
    setLoading(true);
    try {
      const slug = createSlug(name);
      
      let imagePath = editingTheme?.image_url || null;
      if (file) {
        const { convertToWebP, generateImagePath } = await import(
          "@/utils/imageConverter"
        );
        const webpFile = await convertToWebP(file);
        const fileName = generateImagePath(userId, "themes");
        const { error: uploadError } = await supabase.storage
          .from("toys-images")
          .upload(fileName, webpFile);
        if (uploadError) throw uploadError;
        imagePath = fileName;
      }

      let data: Theme | null = null;
      let error = null;

      if (editingTheme) {
        // UPDATE
        const result = await supabase
          .from("themes")
          .update({ 
            name, 
            slug, 
            image_url: imagePath,
            profile_id: profileId,
          })
          .eq("id", editingTheme.id)
          .select()
          .single();
          
        data = result.data as Theme; // Cast explicite si besoin, mais l'inférence devrait suffire
        error = result.error;
      } else {
        // INSERT
        const result = await supabase
          .from("themes")
          .insert({
            name,
            slug,
            image_url: imagePath,
            user_id: userId,
            profile_id: profileId,
          })
          .select()
          .single();

        data = result.data as Theme;
        error = result.error;
      }

      if (error) {
        if (error.code === '23505') {
            throw new Error("Un thème avec ce nom existe déjà.");
        }
        throw error;
      }

      if (data) {
        if (editingTheme) {
          updateTheme(data);
        } else {
          addTheme(data);
        }
        closeEdit();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Erreur inconnue";
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleClick = (t: Theme) =>
    onThemeClick ? onThemeClick(t) : router.push(`/${t.slug}`);

  const visibleThemes = React.useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return themes;
    return themes.filter((t) => t.name.toLowerCase().includes(q));
  }, [themes, filterQuery]);

  return (
    <>
      {themes.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">Aucun thème ajouté</p>
          <button
            onClick={() => openEdit()}
            className="bg-primary text-primary-foreground px-4 py-2 rounded hover:bg-primary/90 transition-colors"
          >
            Créer votre premier thème
          </button>
        </div>
      ) : visibleThemes.length === 0 ? (
        <div className="text-center py-10 bg-card/60 border border-dashed border-border rounded-2xl">
          <p className="text-sm text-muted-foreground">
            Aucun thème ne correspond à &laquo; {filterQuery} &raquo;.
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pb-20 xl:pb-0">
          {visibleThemes.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              imageUrl={imageUrls[theme.id] || null}
              onClick={() => handleClick(theme)}
              onEdit={(e) => {
                e.stopPropagation();
                openEdit(theme);
              }}
              onDelete={(e) => {
                e.stopPropagation();
                setDeletingTheme(theme);
              }}
            />
          ))}
        </ul>
      )}

      <div className="hidden xl:block fixed bottom-24 right-6 sm:bottom-6 z-40">
        <button
          onClick={() => openEdit()}
          className="bg-primary text-primary-foreground w-12 h-12 rounded-full shadow-lg hover:bg-primary/90 flex items-center justify-center hover:scale-105 transition-all"
          aria-label="Ajouter"
        >
          <FontAwesomeIcon icon={faPlus} className="text-xl" />
        </button>
      </div>

      <Modal
        isOpen={isEditOpen}
        onClose={closeEdit}
        title={editingTheme ? "Modifier le thème" : "Nouveau thème"}
        loading={loading}
      >
        <ThemeForm
          initialName={editingTheme?.name || ""}
          initialImageUrl={editingTheme?.image_url || null}
          initialProfileId={editingTheme?.profile_id || null}
          onSubmit={handleFormSubmit}
          onCancel={closeEdit}
          loading={loading}
          isEditing={!!editingTheme}
        />
      </Modal>

      <DeleteConfirmationModal
        isOpen={!!deletingTheme}
        onClose={() => setDeletingTheme(null)}
        onConfirm={confirmDelete}
        isDeleting={isDeleting}
        title="Supprimer ce thème ?"
        message={`Voulez-vous vraiment supprimer "${deletingTheme?.name}" et tous ses jouets ?`}
      />
    </>
  );
}