"use client";

import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTimes } from "@fortawesome/free-solid-svg-icons";

interface ImageModalProps {
  isOpen: boolean;
  imageUrl: string;
  toyName: string;
  onClose: () => void;
}

/**
 * ImageModal Component
 * Displays an enlarged image in a lightbox modal
 * Uses React Portal to render at document root level
 * Can be closed by clicking outside, ESC key, or close button
 */
export default function ImageModal({
  isOpen,
  imageUrl,
  toyName,
  onClose,
}: ImageModalProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "auto";
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-lg animate-fade-in"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="relative w-full h-full flex flex-col items-center justify-center pt-14 pb-20 px-4 sm:px-8 md:px-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-[10000] w-10 h-10 rounded-full flex items-center justify-center bg-black/50 hover:bg-black/75 text-white border border-white/20 backdrop-blur-sm transition-colors"
          aria-label="Fermer"
        >
          <FontAwesomeIcon icon={faTimes} className="w-5 h-5" />
        </button>

        <div className="relative w-full h-full max-w-5xl max-h-[75vh] sm:max-h-[80vh] flex items-center justify-center overflow-hidden">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
            </div>
          )}

          <Image
            src={imageUrl}
            alt={toyName}
            fill
            sizes="(max-width: 768px) 95vw, 85vw"
            className="object-contain cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            onLoad={() => setIsLoading(false)}
            priority
          />
        </div>

        <div className="absolute bottom-10 sm:bottom-12 left-4 right-4 text-center pointer-events-none">
          <p className="text-white text-sm sm:text-lg font-semibold line-clamp-2 drop-shadow-lg">
            {toyName}
          </p>
        </div>

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-white/60 pointer-events-none whitespace-nowrap">
          Cliquez pour fermer • ESC
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return ReactDOM.createPortal(modalContent, document.body);
  }

  return null;
}
