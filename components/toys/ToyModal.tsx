"use client";

import React, { useEffect, useMemo, useState } from "react";
import ToyForm from "./ToyForm";
import ImageUploadPopup from "./ImageUploadPopup";
import Modal from "@/components/ui/Modal";
import { useToyModal } from "@/hooks/toys/useToyModal";
import type { Theme, Toy } from "@/types/theme";
import type { ToyModalInitialPrefill } from "@/types/toyPrefill";

interface ToyModalProps {
  isOpen: boolean;
  onClose: () => void;
  themeId: string;
  userId: string;
  themeName: string;
  themeProfileId?: string | null;
  onSave: (toy: Toy) => void;
  toy: Toy | null;
  initialPrefill?: ToyModalInitialPrefill | null;
  allowThemeSelection?: boolean;
  availableThemes?: Theme[];
}

export default function ToyModal(props: ToyModalProps) {
  const showThemeSelector =
    Boolean(props.allowThemeSelection) &&
    !props.toy &&
    Boolean(props.availableThemes && props.availableThemes.length > 0);

  const [selectedThemeId, setSelectedThemeId] = useState<string>(
    props.themeId || props.availableThemes?.[0]?.id || ""
  );

  useEffect(() => {
    if (props.isOpen) {
      setSelectedThemeId(props.themeId || props.availableThemes?.[0]?.id || "");
    }
  }, [props.isOpen, props.themeId, props.availableThemes]);

  const activeTheme = useMemo(() => {
    if (!showThemeSelector || !props.availableThemes) return null;
    return (
      props.availableThemes.find((t) => t.id === selectedThemeId) ??
      props.availableThemes[0] ??
      null
    );
  }, [showThemeSelector, props.availableThemes, selectedThemeId]);

  const effectiveThemeId = activeTheme?.id ?? props.themeId;
  const effectiveThemeName = activeTheme?.name ?? props.themeName;
  const effectiveProfileId = activeTheme ? activeTheme.profile_id : props.themeProfileId;

  const {
    form,
    setForm,
    setFile,
    previewUrl,
    setPreviewUrl,
    loading,
    showImagePopup,
    setShowImagePopup,
    handleSubmit,
  } = useToyModal(
    props.isOpen,
    props.onClose,
    effectiveThemeId,
    props.userId,
    props.onSave,
    props.toy,
    props.initialPrefill
  );

  if (!props.isOpen) return null;

  return (
    <>
      <Modal
        isOpen={props.isOpen}
        onClose={props.onClose}
        title={props.toy ? "Modifier le jouet" : "Nouveau jouet"}
        loading={loading}
      >
        <ToyForm
          form={form}
          setForm={setForm}
          previewUrl={previewUrl}
          setPreviewUrl={setPreviewUrl}
          setFile={setFile}
          setShowImagePopup={setShowImagePopup}
          loading={loading}
          onSubmit={handleSubmit}
          onClose={props.onClose}
          themeName={effectiveThemeName}
          themeProfileId={effectiveProfileId}
          isEditMode={!!props.toy}
          themeSelector={
            showThemeSelector && props.availableThemes
              ? {
                  themes: props.availableThemes,
                  selectedThemeId: effectiveThemeId,
                  onSelectTheme: setSelectedThemeId,
                }
              : undefined
          }
        />
      </Modal>

      <ImageUploadPopup
        isOpen={showImagePopup}
        onClose={() => setShowImagePopup(false)}
        onFileSelect={setFile}
        loading={loading}
      />
    </>
  );
}
