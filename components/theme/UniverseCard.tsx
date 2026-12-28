"use client";

import React from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faEye,
  faHeart,
  faLayerGroup,
  faThumbtack,
} from "@fortawesome/free-solid-svg-icons";
import type { UniverseCatalogItem } from "@/types/universe";

interface UniverseCardProps {
  universe: UniverseCatalogItem;
  isPinned: boolean;
  onTogglePin: (universe: UniverseCatalogItem) => void;
}

export function UniverseCard({
  universe,
  isPinned,
  onTogglePin,
}: UniverseCardProps) {
  const accent = universe.accentColor;

  return (
    <li className="group relative modern-card rounded-2xl overflow-hidden border border-border/60 hover-lift shadow-elevation-2 hover:shadow-elevation-3 transition-all flex flex-col">
      {/* Halo / accent top bar */}
      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: accent }}
      />

      {/* Bouton Épingler */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onTogglePin(universe);
        }}
        title={isPinned ? "Retirer des raccourcis" : "Épingler sur l'accueil"}
        aria-label={isPinned ? "Retirer des raccourcis" : "Épingler sur l'accueil"}
        className={`absolute top-4 right-4 z-10 w-8 h-8 rounded-full flex items-center justify-center border transition-all ${
          isPinned
            ? "bg-primary text-primary-foreground border-primary shadow-sm"
            : "bg-card/85 backdrop-blur-sm text-muted-foreground border-border/60 opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-primary"
        }`}
      >
        <FontAwesomeIcon
          icon={faThumbtack}
          className={`text-xs transition-transform ${isPinned ? "" : "rotate-45"}`}
        />
      </button>

      <Link
        href={`/univers/${universe.slug}`}
        className="flex-1 flex flex-col p-4 sm:p-5"
      >
        {/* Visuel épuré (image personnalisée si renseignée, sinon badge + halo d'accent) */}
        <div
          className="relative w-full aspect-[16/9] rounded-xl mb-4 overflow-hidden flex items-center justify-center border border-border/40"
          style={{
            background: universe.imageUrl
              ? undefined
              : `radial-gradient(circle at 30% 25%, ${accent}33, ${accent}0d 65%, transparent 100%)`,
          }}
        >
          {universe.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={universe.imageUrl}
              alt={universe.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 px-4 text-center">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-title font-bold text-xl shadow-md"
                style={{ backgroundColor: accent }}
              >
                {universe.name.slice(0, 2).toUpperCase()}
              </div>
              {universe.isParentGroup && universe.childFranchises.length > 0 && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-background/80 text-foreground border border-border/50">
                  {universe.childFranchises.length} sous-univers
                </span>
              )}
            </div>
          )}
        </div>

        {/* Titre & compteurs */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <h3 className="font-title font-bold text-lg text-foreground truncate group-hover:text-primary transition-colors">
              {universe.name}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {universe.collectionCount} en collection
              {universe.wishlistCount > 0 && ` · ${universe.wishlistCount} wishlist`}
            </p>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-xs font-bold shrink-0 border"
            style={{
              backgroundColor: `${accent}1a`,
              color: accent,
              borderColor: `${accent}40`,
            }}
          >
            {universe.totalCount}
          </span>
        </div>

        {/* Pastilles des thèmes présents */}
        <div className="flex flex-wrap gap-1.5 mt-auto pt-2 border-t border-border/40">
          {universe.themesPresent.slice(0, 4).map((t) => (
            <span
              key={t.themeId}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-secondary-foreground"
            >
              <FontAwesomeIcon icon={faLayerGroup} className="text-[9px] opacity-60" />
              {t.themeName} · {t.count}
            </span>
          ))}
          {universe.themesPresent.length > 4 && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary/70 text-muted-foreground">
              +{universe.themesPresent.length - 4}
            </span>
          )}
        </div>

        {/* Barre discrète d'exposition */}
        <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-3">
          <span className="inline-flex items-center gap-1">
            <FontAwesomeIcon icon={faEye} className="text-emerald-500 text-[10px]" />
            {universe.exposedPercentage}% exposés
          </span>
          {universe.wishlistCount > 0 && (
            <span className="inline-flex items-center gap-1 text-pink-500">
              <FontAwesomeIcon icon={faHeart} className="text-[10px]" />
              {universe.wishlistCount}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}
