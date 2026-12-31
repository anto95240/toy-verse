"use client";

import React from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBuilding,
  faExclamationCircle,
  faGift,
  faLayerGroup,
  faMapMarkerAlt,
  faStar,
  faTags,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import type { DetailedProfileStats, RankedStatRow } from "@/utils/statsCalculator";

interface StatsDistributionGridProps {
  stats: DetailedProfileStats;
  seriesColors: string[];
}

export function StatsDistributionGrid({
  stats,
  seriesColors,
}: StatsDistributionGridProps) {
  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <FontAwesomeIcon icon={faLayerGroup} className="text-indigo-500" />
            Par Thème ({stats.themeStats.length})
          </h3>
          {stats.themeStats.length > 0 ? (
            <div className="space-y-3">
              {stats.themeStats.map((t, idx) => {
                const color = seriesColors[idx % seriesColors.length];
                return (
                  <Link key={t.id} href={`/${t.slug}`} className="block group">
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                        {t.name}
                      </span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        <strong className="text-foreground">{t.total}</strong> ({t.percentage}%)
                        {t.pieces > 0 && ` · ${t.pieces.toLocaleString("fr-FR")} pcs`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(t.total > 0 ? 3 : 0, t.percentage)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">Aucun thème créé.</p>
          )}
        </section>

        <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <FontAwesomeIcon icon={faStar} className="text-amber-500" />
            Par Franchise / Univers ({stats.franchiseStats.length})
          </h3>
          {stats.franchiseStats.length > 0 ? (
            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {stats.franchiseStats.slice(0, 15).map((f) => (
                <Link key={f.id} href={`/univers/${f.slug}`} className="block group">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {f.name}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      <strong className="text-foreground">{f.total}</strong> ({f.percentage}%)
                      · {f.exposed} exp.
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${Math.max(3, f.percentage)}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              Aucune franchise renseignée sur vos jouets.
            </p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <RankedListCard
          title={`Top Studios / Fabricants (${stats.summary.studiosCount})`}
          icon={faBuilding}
          iconColor="text-purple-500"
          barColor="bg-purple-500"
          rows={stats.studioStats}
          emptyLabel="Aucun studio renseigné."
        />
        <RankedListCard
          title={`Top Catégories (${stats.summary.categoriesCount})`}
          icon={faTags}
          iconColor="text-sky-500"
          barColor="bg-sky-500"
          rows={stats.categoryStats}
          emptyLabel="Aucune catégorie renseignée."
        />
        <RankedListCard
          title={`Top Personnages (${stats.summary.charactersCount})`}
          icon={faUsers}
          iconColor="text-pink-500"
          barColor="bg-pink-500"
          rows={stats.characterStats}
          emptyLabel="Aucun personnage renseigné."
        />
        <RankedListCard
          title={`Lieux d'achat (${stats.summary.locationsCount})`}
          icon={faMapMarkerAlt}
          iconColor="text-rose-500"
          barColor="bg-rose-500"
          rows={stats.locationStats}
          emptyLabel="Aucun lieu d'achat renseigné."
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <FontAwesomeIcon icon={faExclamationCircle} className="text-teal-500" />
            Qualité &amp; Complétude des fiches
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fiches complètes</span>
              <span className="font-bold text-foreground">
                {stats.summary.completeCount} / {stats.summary.totalToys} (
                {stats.summary.completionRate}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-teal-500"
                style={{ width: `${stats.summary.completionRate}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground pt-1">
              <span>Photos manquantes : {stats.summary.missingPhotoCount}</span>
              <span>Ajouts cette année : {stats.summary.recentAdditions}</span>
            </div>
          </div>
          {stats.summary.incompleteCount > 0 && (
            <Link
              href="/toys/new?scope=incomplete"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300 text-xs font-bold hover:bg-teal-500/25 transition-colors"
            >
              Compléter les {stats.summary.incompleteCount} fiches →
            </Link>
          )}
        </section>

        <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <FontAwesomeIcon icon={faGift} className="text-amber-500" />
            Occasions spéciales
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Noël", value: stats.giftOccasionStats.noel },
              { label: "Anniversaire", value: stats.giftOccasionStats.anniversaire },
              { label: "Avent", value: stats.giftOccasionStats.avent },
            ].map((item) => (
              <div key={item.label} className="p-3 rounded-xl bg-secondary/50 text-center">
                <div className="text-xl font-black text-foreground">{item.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function RankedListCard({
  title,
  icon,
  iconColor,
  barColor,
  rows,
  emptyLabel,
}: {
  title: string;
  icon: typeof faBuilding;
  iconColor: string;
  barColor: string;
  rows: RankedStatRow[];
  emptyLabel: string;
}) {
  return (
    <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
      <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
        <FontAwesomeIcon icon={icon} className={iconColor} />
        {title}
      </h3>
      {rows.length > 0 ? (
        <div className="space-y-2.5">
          {rows.slice(0, 8).map((row) => (
            <div key={row.name}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="font-medium text-foreground truncate">{row.name}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  <strong className="text-foreground">{row.count}</strong> ({row.percentage}%)
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${Math.max(3, row.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground italic">{emptyLabel}</p>
      )}
    </section>
  );
}
