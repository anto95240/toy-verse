"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCamera,
  faImage,
  faSpinner,
  faTimes,
  faUpload,
} from "@fortawesome/free-solid-svg-icons";
import Modal from "@/components/ui/Modal";
import {
  compressImageForScan,
  ScannerResultsView,
  type ScanApiResponse,
} from "@/components/search/ScannerResultsView";
import { createSlug } from "@/utils/slugUtils";
import { getToyImageUrls } from "@/utils/imageUtils";
import type { Toy } from "@/types/theme";
import type { ToyModalInitialPrefill } from "@/types/toyPrefill";

interface ToyScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  onNotFoundAddToy: (
    prefill: ToyModalInitialPrefill,
    suggestedThemeId: string | null
  ) => void;
}

export default function ToyScannerModal({
  isOpen,
  onClose,
  userId,
  onNotFoundAddToy,
}: ToyScannerModalProps) {
  const router = useRouter();

  const [step, setStep] = useState<"capture" | "scanning" | "results" | "error">("capture");
  const [scannedFile, setScannedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanApiResponse | null>(null);
  const [matchImageUrls, setMatchImageUrls] = useState<Record<string, string | null>>({});
  const [errorMessage, setErrorMessage] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setStep("capture");
      setScannedFile(null);
      setPreviewUrl(null);
      setScanResult(null);
      setMatchImageUrls({});
      setErrorMessage("");
      setIsDragging(false);
    }
  }, [isOpen]);

  const buildPrefill = (
    res: ScanApiResponse,
    file: File | null,
    preview: string | null
  ): { prefill: ToyModalInitialPrefill; suggestedThemeId: string | null } => ({
    suggestedThemeId: res.prefillResolved?.suggestedThemeId ?? null,
    prefill: {
      suggestedName: res.identified.nom || "",
      category: res.prefillResolved?.category ?? null,
      studio: res.prefillResolved?.studio ?? null,
      franchise: res.prefillResolved?.franchise ?? null,
      characters: res.prefillResolved?.characters ?? [],
      numero: res.identified.numero ?? null,
      nb_pieces: res.identified.nb_pieces ?? null,
      release_date: res.identified.release_date ?? null,
      taille: res.identified.taille ?? null,
      photoFile: file,
      photoPreviewUrl: preview,
    },
  });

  const handleFileSelected = useCallback(
    async (file: File) => {
      setScannedFile(file);
      setStep("scanning");
      setErrorMessage("");

      try {
        const { base64, previewUrl: compressedPreview } = await compressImageForScan(file);
        setPreviewUrl(compressedPreview);

        const response = await fetch("/api/ai/recognize-toy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: base64 }),
        });

        const json = await response.json();
        if (!response.ok) {
          throw new Error(json?.error || "Erreur lors de la reconnaissance");
        }

        const typedResult = json as ScanApiResponse;
        setScanResult(typedResult);

        if (typedResult.matches && typedResult.matches.length > 0) {
          const urls = await getToyImageUrls(
            typedResult.matches.map((m) => m.toy),
            userId
          );
          setMatchImageUrls(urls);
          setStep("results");
        } else {
          const { prefill, suggestedThemeId } = buildPrefill(
            typedResult,
            file,
            compressedPreview
          );
          onNotFoundAddToy(prefill, suggestedThemeId);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Erreur inconnue pendant l'analyse"
        );
        setStep("error");
      }
    },
    [userId, onNotFoundAddToy]
  );

  // Support Ctrl+V (collage d'image sur PC) quand la modale est ouverte sur l'étape capture
  useEffect(() => {
    if (!isOpen || step !== "capture") return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const pastedFile = item.getAsFile();
          if (pastedFile) {
            void handleFileSelected(pastedFile);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isOpen, step, handleFileSelected]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFileSelected(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      void handleFileSelected(file);
    }
  };

  const handleOpenMatchedToy = (toy: Toy & { theme_name: string }) => {
    onClose();
    router.push(`/${createSlug(toy.theme_name)}?selectedToyId=${toy.id}`);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scanner un jouet"
      loading={step === "scanning"}
    >
      <div className="space-y-5">
        {step === "capture" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Prenez une photo, importez un fichier ou déposez/collez (<kbd className="px-1.5 py-0.5 text-xs rounded bg-secondary border border-border">Ctrl+V</kbd>) une image : ToyVerse parcourt toute votre collection pour retrouver ce jouet.
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`p-4 rounded-2xl border-2 border-dashed text-center transition-colors ${
                isDragging
                  ? "border-primary bg-primary/10"
                  : "border-border/70 bg-secondary/20"
              }`}
            >
              <FontAwesomeIcon icon={faUpload} className="text-xl text-primary mb-2" />
              <p className="text-xs font-medium text-muted-foreground">
                Glissez-déposez une image ici ou collez une capture (<kbd className="px-1 rounded bg-secondary">Ctrl+V</kbd>)
              </p>
            </div>

            <label className="flex items-center gap-4 p-4 border border-primary/30 rounded-2xl cursor-pointer hover:bg-primary/10 transition-colors bg-primary/5">
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary shrink-0">
                <FontAwesomeIcon icon={faCamera} className="text-xl" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-foreground">Prendre une photo</h4>
                <p className="text-xs text-muted-foreground">Ouvrir l&apos;appareil photo</p>
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/*"
                capture="environment"
                onChange={handleInputChange}
              />
            </label>

            <label className="flex items-center gap-4 p-4 border border-border rounded-2xl cursor-pointer hover:bg-secondary/60 transition-colors">
              <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center text-muted-foreground shrink-0">
                <FontAwesomeIcon icon={faImage} className="text-xl" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-foreground">Importer depuis l&apos;appareil</h4>
                <p className="text-xs text-muted-foreground">
                  Choisir une image sur PC ou galerie mobile
                </p>
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/*"
                onChange={handleInputChange}
              />
            </label>
          </div>
        )}

        {step === "scanning" && (
          <div className="py-6 flex flex-col items-center text-center space-y-4">
            {previewUrl && (
              <div className="relative w-44 h-44 rounded-2xl overflow-hidden border-2 border-primary/40 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="Jouet scanné" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-primary/15 animate-pulse" />
              </div>
            )}
            <div className="flex items-center gap-2 text-primary font-bold">
              <FontAwesomeIcon icon={faSpinner} className="animate-spin" />
              <span>Analyse visuelle de votre collection…</span>
            </div>
            <p className="text-xs text-muted-foreground max-w-xs">
              Identification du jouet et comparaison avec vos fiches existantes.
            </p>
          </div>
        )}

        {step === "results" && scanResult && (
          <ScannerResultsView
            scanResult={scanResult}
            matchImageUrls={matchImageUrls}
            onSelectToy={handleOpenMatchedToy}
            onAddAnyway={() => {
              const { prefill, suggestedThemeId } = buildPrefill(
                scanResult,
                scannedFile,
                previewUrl
              );
              onNotFoundAddToy(prefill, suggestedThemeId);
            }}
            onRescan={() => setStep("capture")}
          />
        )}

        {step === "error" && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-sm text-destructive flex items-start gap-2.5">
              <FontAwesomeIcon icon={faTimes} className="mt-0.5" />
              <span>{errorMessage}</span>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setStep("capture")}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-bold"
              >
                Réessayer
              </button>
              {scannedFile && (
                <button
                  type="button"
                  onClick={() =>
                    onNotFoundAddToy(
                      { photoFile: scannedFile, photoPreviewUrl: previewUrl },
                      null
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-secondary text-foreground text-sm font-semibold"
                >
                  Ajouter manuellement avec la photo
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
