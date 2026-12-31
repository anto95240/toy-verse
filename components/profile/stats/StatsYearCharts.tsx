"use client";

import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarAlt, faChartBar } from "@fortawesome/free-solid-svg-icons";
import type { ThemeBreakdownRow, YearlyStatRow } from "@/utils/statsCalculator";

interface StatsYearChartsProps {
  yearAxis: "added" | "release";
  yearRows: YearlyStatRow[];
  activeThemes: ThemeBreakdownRow[];
  themeColorMap: Map<string, string>;
  oldestYear: number | null;
  newestYear: number | null;
}

export function StatsYearCharts({
  yearAxis,
  yearRows,
  activeThemes,
  themeColorMap,
  oldestYear,
  newestYear,
}: StatsYearChartsProps) {
  const maxYearCount = Math.max(1, ...yearRows.map((r) => r.total));

  return (
    <>
      {/* 1. Nombre de jouets par an */}
      <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
              <FontAwesomeIcon icon={faCalendarAlt} className="text-primary" />
              Nombre de jouets par an (
              {yearAxis === "added" ? "année d'ajout" : "année de sortie"})
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Évolution annuelle de votre collection
              {oldestYear && yearAxis === "release"
                ? ` · De ${oldestYear} à ${newestYear}`
                : ""}
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-secondary text-muted-foreground">
            {yearRows.length} année{yearRows.length > 1 ? "s" : ""}
          </span>
        </div>

        {yearRows.length > 0 ? (
          <div className="overflow-x-auto pb-2">
            <div
              className="flex items-end gap-3 h-52 min-w-max px-2 pt-6 border-b border-border/60"
              role="img"
              aria-label="Graphique du nombre de jouets par an"
            >
              {yearRows.map((row) => {
                const heightPct = Math.max(6, Math.round((row.total / maxYearCount) * 100));
                return (
                  <div
                    key={row.year}
                    className="flex flex-col items-center justify-end h-full min-w-[46px] group"
                  >
                    <span className="text-xs font-bold text-foreground mb-1">
                      {row.total}
                    </span>
                    <div
                      className="w-8 sm:w-10 rounded-t-lg bg-gradient-to-t from-primary to-primary/70 group-hover:brightness-110 transition-all shadow-sm relative"
                      style={{ height: `${heightPct}%` }}
                      title={`${row.year} : ${row.total} jouet(s) (${row.collection} collection, ${row.wishlist} wishlist)`}
                    />
                    <span className="text-xs font-semibold text-muted-foreground mt-2">
                      {row.year}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground italic py-6 text-center">
            Aucune donnée datée pour cet axe.
          </p>
        )}
      </section>

      {/* 2. Nombre de jouets par thème par an */}
      <section className="bg-card border border-border/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div>
          <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
            <FontAwesomeIcon icon={faChartBar} className="text-primary" />
            Nombre de jouets par thème par an (
            {yearAxis === "added" ? "ajout" : "sortie"})
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Répartition empilée et tableau détaillé par thème et par année
          </p>
        </div>

        {yearRows.length > 0 && activeThemes.length > 0 ? (
          <>
            <div className="flex flex-wrap gap-2">
              {activeThemes.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-secondary/70 text-foreground"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: themeColorMap.get(t.id) }}
                  />
                  {t.name}
                </span>
              ))}
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex items-end gap-3 h-52 min-w-max px-2 pt-6 border-b border-border/60">
                {yearRows.map((row) => {
                  const totalHeightPct = Math.max(
                    8,
                    Math.round((row.total / maxYearCount) * 100)
                  );
                  return (
                    <div
                      key={row.year}
                      className="flex flex-col items-center justify-end h-full min-w-[48px]"
                    >
                      <span className="text-[11px] font-bold text-foreground mb-1">
                        {row.total}
                      </span>
                      <div
                        className="w-8 sm:w-10 rounded-t-lg overflow-hidden flex flex-col-reverse shadow-sm"
                        style={{ height: `${totalHeightPct}%` }}
                      >
                        {activeThemes.map((t) => {
                          const count = row.byTheme[t.id] ?? 0;
                          if (count === 0) return null;
                          return (
                            <div
                              key={t.id}
                              style={{
                                height: `${(count / row.total) * 100}%`,
                                backgroundColor: themeColorMap.get(t.id),
                              }}
                              title={`${row.year} · ${t.name} : ${count}`}
                            />
                          );
                        })}
                      </div>
                      <span className="text-xs font-semibold text-muted-foreground mt-2">
                        {row.year}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/60">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-secondary/60 text-muted-foreground uppercase text-[11px]">
                  <tr>
                    <th className="px-3 py-2.5 font-bold sticky left-0 bg-secondary/90">
                      Thème
                    </th>
                    {yearRows.map((r) => (
                      <th key={r.year} className="px-3 py-2.5 text-center font-bold">
                        {r.year}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-bold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {activeThemes.map((theme) => (
                    <tr key={theme.id} className="hover:bg-secondary/30 transition-colors">
                      <td className="px-3 py-2 font-semibold text-foreground sticky left-0 bg-card flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: themeColorMap.get(theme.id) }}
                        />
                        <span className="truncate max-w-[150px]">{theme.name}</span>
                      </td>
                      {yearRows.map((r) => {
                        const val = r.byTheme[theme.id] ?? 0;
                        return (
                          <td
                            key={r.year}
                            className={`px-3 py-2 text-center ${
                              val > 0 ? "font-bold text-foreground" : "text-muted-foreground/40"
                            }`}
                          >
                            {val > 0 ? val : "–"}
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right font-black text-primary">
                        {theme.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground italic py-6 text-center">
            Aucune donnée disponible pour croiser thèmes et années.
          </p>
        )}
      </section>
    </>
  );
}
