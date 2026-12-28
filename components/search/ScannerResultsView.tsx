"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheckCircle,
  faChevronRight,
  faEye,
  faHashtag,
  faHeart,
  faImage,
  faPlus,
  faRedo,
  faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import type { Toy } from "@/types/theme";

export interface ScanMatch {
  toy: Toy & { theme_name: string };
  confidence: number;
  reason: string;
}

export interface ScanApiResponse {
  identified: {
    nom: string | null;
    category_name: string | null;
    studio_name: string | null;
    franchise_name: string | null;
    character_names: string[];
    numero: string | null;
    release_date: number | null;
    nb_pieces: number | null;
    taille: string | null;
  };
  matches: ScanMatch[];
  prefillResolved: {
    category: { id: string; name: string; slug: string } | null;
    studio: { id: string; name: string; slug: string } | null;
    franchise: { id: string; name: string; slug: string } | null;
    characters: Array<{ id: string; name: string; slug: string }>;
    suggestedThemeId: string | null;
  };
}

export async function compressImageForScan(
  file: File
): Promise<{ base64: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire l'image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format d'image invalide"));
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve({ base64: dataUrl, previewUrl: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface ScannerResultsViewProps {
  scanResult: ScanApiResponse;
  matchImageUrls: Record<string, string | null>;
  onSelectToy: (toy: Toy & { theme_name: string }) => void;
  onAddAnyway: () => void;
  onRescan: () => void;
}

export function ScannerResultsView({
  scanResult,
  matchImageUrls,
  onSelectToy,
  onAddAnyway,
  onRescan,
}: ScannerResultsViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
        <FontAwesomeIcon
          icon={faCheckCircle}
          className="text-emerald-500 text-lg mt-0.5 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">
            {scanResult.matches.length} correspondance
            {scanResult.matches.length > 1 ? "s" : ""} dans votre collection
          </p>
          {scanResult.identified.nom && (
            <p className="text-xs text-muted-foreground mt-0.5">
              <FontAwesomeIcon icon={faWandMagicSparkles} className="mr-1 text-primary" />
              Identifié : {scanResult.identified.nom}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
        {scanResult.matches.map(({ toy, confidence, reason }) => {
          const imgUrl = matchImageUrls[toy.id];
          return (
            <div
              key={toy.id}
              onClick={() => onSelectToy(toy)}
              className="group flex items-center gap-3 p-3 rounded-2xl bg-card border border-border hover:border-primary hover:bg-primary/5 cursor-pointer transition-all"
            >
              <div className="w-16 h-16 rounded-xl bg-secondary overflow-hidden border border-border/50 shrink-0 flex items-center justify-center">
                {imgUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imgUrl} alt={toy.nom} className="w-full h-full object-cover" />
                ) : (
                  <FontAwesomeIcon icon={faImage} className="text-muted-foreground/40" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                    {toy.nom}
                  </h4>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      confidence >= 85
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {confidence}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground mt-1">
                  <span className="font-semibold text-foreground/80">{toy.theme_name}</span>
                  {toy.numero && (
                    <span className="px-1.5 py-0.5 rounded bg-secondary font-mono text-[11px]">
                      <FontAwesomeIcon icon={faHashtag} className="mr-0.5 text-[10px]" />
                      {toy.numero}
                    </span>
                  )}
                  {toy.is_exposed && (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <FontAwesomeIcon icon={faEye} className="text-[10px]" />
                      Exposé
                    </span>
                  )}
                  {toy.is_soon && (
                    <span className="inline-flex items-center gap-1 text-pink-500">
                      <FontAwesomeIcon icon={faHeart} className="text-[10px]" />
                      Wishlist
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1">{reason}</p>
              </div>

              <FontAwesomeIcon
                icon={faChevronRight}
                className="text-xs text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
        <button
          type="button"
          onClick={onAddAnyway}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
        >
          <FontAwesomeIcon icon={faPlus} />
          Pas dans la liste ? Ajouter ce jouet
        </button>
        <button
          type="button"
          onClick={onRescan}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-secondary text-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
        >
          <FontAwesomeIcon icon={faRedo} />
          Rescanner
        </button>
      </div>
    </div>
  );
}
