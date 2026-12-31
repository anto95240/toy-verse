"use client";

import React, { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBox,
  faBuilding,
  faCheckCircle,
  faEye,
  faLayerGroup,
  faPuzzlePiece,
  faStar,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import {
  calculateDetailedStats,
  type ReferentialLookupItem,
} from "@/utils/statsCalculator";
import { dbProfileToThemeProfile } from "@/lib/themeProfileCompat";
import { StatsYearCharts } from "@/components/profile/stats/StatsYearCharts";
import { StatsDistributionGrid } from "@/components/profile/stats/StatsDistributionGrid";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";
import type { ThemeProfile } from "@/lib/themeProfile";
import type { Theme, Toy } from "@/types/theme";

const SERIES_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#ef4444",
  "#84cc16",
  "#f97316",
  "#6366f1",
];

interface ProfileStatsDashboardProps {
  toys: Toy[];
  themes: Theme[];
  franchises: ReferentialLookupItem[];
  studios: ReferentialLookupItem[];
  categories: ReferentialLookupItem[];
  characters: ReferentialLookupItem[];
  locations: ReferentialLookupItem[];
  customProfiles: ThemeProfileDB[];
}

export function ProfileStatsDashboard({
  toys,
  themes,
  franchises,
  studios,
  categories,
  characters,
  locations,
  customProfiles,
}: ProfileStatsDashboardProps) {
  const [scope, setScope] = useState<"all" | "collection" | "wishlist">("all");
  const [yearAxis, setYearAxis] = useState<"release" | "added">("release");

  const customProfilesById = useMemo(() => {
    const map = new Map<string, ThemeProfile>();
    for (const p of customProfiles) {
      map.set(p.id, dbProfileToThemeProfile(p));
    }
    return map;
  }, [customProfiles]);

  const stats = useMemo(
    () =>
      calculateDetailedStats({
        toys,
        themes,
        franchises,
        studios,
        categories,
        characters,
        locations,
        customProfilesById,
        scope,
      }),
    [toys, themes, franchises, studios, categories, characters, locations, customProfilesById, scope]
  );

  const yearRows = yearAxis === "added" ? stats.toysByAddedYear : stats.toysByReleaseYear;

  const themeColorMap = useMemo(() => {
    const map = new Map<string, string>();
    stats.themeStats.forEach((t, idx) => {
      map.set(t.id, SERIES_COLORS[idx % SERIES_COLORS.length]);
    });
    return map;
  }, [stats.themeStats]);

  const activeThemes = useMemo(
    () => stats.themeStats.filter((t) => t.total > 0),
    [stats.themeStats]
  );

  const summaryCards = [
    {
      label: "Jouets",
      value: stats.summary.totalToys,
      sub: `${stats.summary.collectionCount} coll. · ${stats.summary.wishlistCount} wish.`,
      icon: faBox,
      color: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    },
    {
      label: "Thèmes",
      value: stats.summary.themesCount,
      sub: `${stats.summary.activeThemesCount} actifs dans cette vue`,
      icon: faLayerGroup,
      color: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "Franchises / Univers",
      value: stats.summary.franchisesCount,
      sub: "Univers distincts",
      icon: faStar,
      color: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    },
    {
      label: "Studios / Fabricants",
      value: stats.summary.studiosCount,
      sub: `${stats.summary.categoriesCount} catégories`,
      icon: faBuilding,
      color: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
    },
    {
      label: "Exposés",
      value: `${stats.summary.exposedPercentage}%`,
      sub: `${stats.summary.exposedCount} jouets exposés`,
      icon: faEye,
      color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Total Pièces",
      value: stats.summary.totalPieces.toLocaleString("fr-FR"),
      sub: "Sets de construction",
      icon: faPuzzlePiece,
      color: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
    },
    {
      label: "Personnages",
      value: stats.summary.charactersCount,
      sub: `${stats.summary.locationsCount} lieux d'achat`,
      icon: faUsers,
      color: "bg-pink-500/15 text-pink-500",
    },
    {
      label: "Fiches complètes",
      value: `${stats.summary.completionRate}%`,
      sub: `${stats.summary.incompleteCount} à compléter`,
      icon: faCheckCircle,
      color: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border/60 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground mr-1">
            Périmètre :
          </span>
          {(
            [
              { id: "all", label: "Tout" },
              { id: "collection", label: "Collection" },
              { id: "wishlist", label: "Wishlist" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setScope(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                scope === opt.id
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-secondary/60 text-muted-foreground border-border/50 hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground mr-1">
            Axe annuel :
          </span>
          {(
            [
              { id: "release", label: "Année de sortie" },
              { id: "added", label: "Année d'ajout" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setYearAxis(opt.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                yearAxis === opt.id
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-secondary/60 text-muted-foreground border-border/50 hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="bg-card border border-border/60 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground truncate">
                {card.label}
              </span>
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.color}`}
              >
                <FontAwesomeIcon icon={card.icon} className="text-sm" />
              </span>
            </div>
            <div>
              <div className="text-2xl font-black text-foreground">{card.value}</div>
              <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                {card.sub}
              </div>
            </div>
          </div>
        ))}
      </div>

      <StatsYearCharts
        yearAxis={yearAxis}
        yearRows={yearRows}
        activeThemes={activeThemes}
        themeColorMap={themeColorMap}
        oldestYear={stats.summary.oldestYear}
        newestYear={stats.summary.newestYear}
      />

      <StatsDistributionGrid stats={stats} seriesColors={SERIES_COLORS} />
    </div>
  );
}
