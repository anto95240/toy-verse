"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheckCircle, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import Modal from "@/components/ui/Modal";
import ToyModal from "@/components/toys/ToyModal";
import DeleteConfirmationModal from "@/components/common/DeleteConfirmationModal";
import { UNIVERSE_COLOR_PRESETS } from "@/utils/universeCatalog";
import type { Theme, Toy } from "@/types/theme";
import type { ToyModalInitialPrefill } from "@/types/toyPrefill";

interface UniverseModalsProps {
  userId: string;
  universeName: string;
  isFilm?: boolean;
  themes: Theme[];
  themeMap: Map<string, Theme>;
  isPickThemeOpen: boolean;
  onClosePickTheme: () => void;
  onPickTheme: (theme: Theme) => void;
  createTargetTheme: Theme | null;
  onCloseCreate: () => void;
  prefillForCreate: ToyModalInitialPrefill;
  onSaveCreated: (toy: Toy) => void;
  toyToEdit: Toy | null;
  onCloseEdit: () => void;
  onSaveEdited: (toy: Toy) => void;
  isCustomizeOpen: boolean;
  onCloseCustomize: () => void;
  draftColor: string;
  onDraftColorChange: (color: string) => void;
  draftImage: string;
  onDraftImageChange: (url: string) => void;
  onSaveCustomization: (e: React.FormEvent) => void;
  isSavingPref: boolean;
  toyToDeleteId: string | null;
  isDeleting: boolean;
  onConfirmDelete: () => Promise<void>;
  onCloseDelete: () => void;
}

export function UniverseModals({
  userId,
  universeName,
  isFilm = false,
  themes,
  themeMap,
  isPickThemeOpen,
  onClosePickTheme,
  onPickTheme,
  createTargetTheme,
  onCloseCreate,
  prefillForCreate,
  onSaveCreated,
  toyToEdit,
  onCloseEdit,
  onSaveEdited,
  isCustomizeOpen,
  onCloseCustomize,
  draftColor,
  onDraftColorChange,
  draftImage,
  onDraftImageChange,
  onSaveCustomization,
  isSavingPref,
  toyToDeleteId,
  isDeleting,
  onConfirmDelete,
  onCloseDelete,
}: UniverseModalsProps) {
  const editTheme = toyToEdit ? themeMap.get(toyToEdit.theme_id) : undefined;

  return (
    <>
      <Modal
        isOpen={isPickThemeOpen}
        onClose={onClosePickTheme}
        title={`Ajouter dans ${universeName}`}
      >
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Choisissez le type de jouet (thème) à créer avec{" "}
            {isFilm ? "le film / série" : "la franchise"}{" "}
            <strong className="text-foreground">{universeName}</strong> pré-rempli{isFilm ? "" : "e"} :
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onPickTheme(t)}
                className="flex items-center justify-between p-3.5 rounded-xl bg-card border border-border hover:border-primary hover:bg-primary/5 text-left transition-all"
              >
                <span className="font-semibold text-sm text-foreground">{t.name}</span>
                <FontAwesomeIcon
                  icon={faChevronRight}
                  className="text-xs text-muted-foreground"
                />
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {createTargetTheme && (
        <ToyModal
          isOpen={!!createTargetTheme}
          onClose={onCloseCreate}
          themeId={createTargetTheme.id}
          themeName={createTargetTheme.name}
          themeProfileId={createTargetTheme.profile_id}
          userId={userId}
          toy={null}
          initialPrefill={prefillForCreate}
          onSave={onSaveCreated}
        />
      )}

      {toyToEdit && (
        <ToyModal
          isOpen={!!toyToEdit}
          onClose={onCloseEdit}
          themeId={toyToEdit.theme_id}
          themeName={toyToEdit.theme_name || editTheme?.name || ""}
          themeProfileId={editTheme?.profile_id ?? null}
          userId={userId}
          toy={toyToEdit}
          onSave={onSaveEdited}
        />
      )}

      <Modal
        isOpen={isCustomizeOpen}
        onClose={onCloseCustomize}
        title={`Personnaliser ${universeName}`}
      >
        <form onSubmit={onSaveCustomization} className="space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground block">
              Couleur d&apos;accent
            </label>
            <div className="flex flex-wrap gap-2">
              {UNIVERSE_COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onDraftColorChange(color)}
                  className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center transition-transform ${
                    draftColor.toLowerCase() === color.toLowerCase()
                      ? "border-foreground scale-110"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`Couleur ${color}`}
                >
                  {draftColor.toLowerCase() === color.toLowerCase() && (
                    <FontAwesomeIcon icon={faCheckCircle} className="text-white text-xs" />
                  )}
                </button>
              ))}
              <input
                type="color"
                value={draftColor}
                onChange={(e) => onDraftColorChange(e.target.value)}
                className="w-9 h-9 rounded-xl border border-border cursor-pointer bg-transparent p-0.5"
                title="Couleur personnalisée"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase text-muted-foreground block">
              Image de bannière (URL optionnelle)
            </label>
            <input
              type="url"
              value={draftImage}
              onChange={(e) => onDraftImageChange(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-border bg-secondary text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCloseCustomize}
              className="px-4 py-2 rounded-lg text-sm bg-secondary text-foreground"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSavingPref}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-primary text-primary-foreground"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>

      {toyToDeleteId && (
        <DeleteConfirmationModal
          isOpen={!!toyToDeleteId}
          title="Supprimer ce jouet ?"
          message="Êtes-vous sûr de vouloir supprimer ce jouet ? Cette action est irréversible."
          isDeleting={isDeleting}
          onConfirm={onConfirmDelete}
          onClose={onCloseDelete}
        />
      )}
    </>
  );
}
