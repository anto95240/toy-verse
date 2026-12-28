"use client";

import React from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronRight,
  faExclamationCircle,
  faEye,
  faHeart,
  faHome,
  faPalette,
  faThumbtack,
} from "@fortawesome/free-solid-svg-icons";
import type { Theme } from "@/types/theme";

const THEME_BAR_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#ef4444",
];

interface ThemePillSummary {
  theme: Theme;
  slug: string;
  count: number;
}

interface UniverseHeaderBannerProps {
  universeName: string;
  accentColor: string;
  bannerImageUrl: string;
  stats: {
    total: number;
    collection: number;
    wishlist: number;
    exposed: number;
    exposedPct: number;
    incomplete: number;
  };
  themePills: ThemePillSummary[];
  activeThemeName: string | null;
  isCurrentPinned: boolean;
  isSavingPref: boolean;
  onTogglePin: () => void;
  onOpenCustomize: () => void;
  onJumpToIncomplete: () => void;
}

export function UniverseHeaderBanner({
  universeName,
  accentColor,
  bannerImageUrl,
  stats,
  themePills,
  activeThemeName,
  isCurrentPinned,
  isSavingPref,
  onTogglePin,
  onOpenCustomize,
  onJumpToIncomplete,
}: UniverseHeaderBannerProps) {
  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm"
      style={{
        background: bannerImageUrl
          ? undefined
          : `linear-gradient(135deg, ${accentColor}22 0%, transparent 65%)`,
      }}
    >
      {bannerImageUrl && (
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bannerImageUrl} alt="" className="w-full h-full object-cover" />
        </div>
      )}
      <div className="h-1.5 w-full relative z-10" style={{ backgroundColor: accentColor }} />

      <div className="relative z-10 p-5 md:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center text-sm text-muted-foreground">
            <Link
              href="/home"
              className="hover:text-primary transition-colors flex items-center gap-1"
            >
              <FontAwesomeIcon icon={faHome} className="w-3 h-3" />
              <span>Accueil</span>
            </Link>
            <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2 mx-2 opacity-50" />
            <span className="text-muted-foreground">Univers</span>
            <FontAwesomeIcon icon={faChevronRight} className="w-2 h-2 mx-2 opacity-50" />
            <span className="font-semibold text-foreground">{universeName}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePin}
              disabled={isSavingPref}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                isCurrentPinned
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-background/80 text-foreground border-border hover:border-primary"
              }`}
            >
              <FontAwesomeIcon icon={faThumbtack} className="text-[11px]" />
              {isCurrentPinned
                ? "Épinglé"
                : activeThemeName
                  ? `Épingler ${activeThemeName} ${universeName}`
                  : "Épingler sur l'accueil"}
            </button>
            <button
              type="button"
              onClick={onOpenCustomize}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-background/80 text-muted-foreground hover:text-foreground border border-border transition-colors"
            >
              <FontAwesomeIcon icon={faPalette} className="text-[11px]" />
              Personnaliser
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-title font-bold text-2xl shadow-md shrink-0"
              style={{ backgroundColor: accentColor }}
            >
              {universeName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl md:text-4xl font-black text-foreground truncate">
                {universeName}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-muted-foreground mt-1">
                <span>
                  <strong className="text-foreground">{stats.total}</strong> jouet
                  {stats.total > 1 ? "s" : ""}
                </span>
                <span>·</span>
                <span>
                  <strong className="text-foreground">{stats.collection}</strong> en collection
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <FontAwesomeIcon icon={faEye} className="text-emerald-500 text-xs" />
                  <strong className="text-foreground">{stats.exposedPct}%</strong> exposés (
                  {stats.exposed})
                </span>
                {stats.wishlist > 0 && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-pink-500">
                      <FontAwesomeIcon icon={faHeart} className="text-xs" />
                      <strong>{stats.wishlist}</strong> wishlist
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {stats.incomplete > 0 && (
            <button
              type="button"
              onClick={onJumpToIncomplete}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors self-start lg:self-auto"
            >
              <FontAwesomeIcon icon={faExclamationCircle} />
              {stats.incomplete} fiche{stats.incomplete > 1 ? "s" : ""} à compléter
            </button>
          )}
        </div>

        {themePills.length > 0 && stats.total > 0 && (
          <div className="space-y-2 pt-2 border-t border-border/40">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              {themePills.map((tp, idx) => {
                const pct = (tp.count / stats.total) * 100;
                const barColor = THEME_BAR_COLORS[idx % THEME_BAR_COLORS.length];
                return (
                  <div
                    key={tp.theme.id}
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                    title={`${tp.theme.name} : ${tp.count} (${Math.round(pct)}%)`}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {themePills.map((tp, idx) => {
                const pct = Math.round((tp.count / stats.total) * 100);
                const barColor = THEME_BAR_COLORS[idx % THEME_BAR_COLORS.length];
                return (
                  <span key={tp.theme.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: barColor }}
                    />
                    <strong className="text-foreground">{pct}%</strong> {tp.theme.name}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
