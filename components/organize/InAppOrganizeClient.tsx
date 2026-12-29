"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import type {
  MergeHistoryEntry,
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
  OrganizeSimpleRefItem,
  OrganizeToyItem,
} from "@/types/organize";
import { InAppUniversesTab } from "./InAppUniversesTab";
import { InAppFilmsTab } from "./InAppFilmsTab";
import {
  InAppToysBatchTab,
  type BatchPresetFilterKey,
} from "./InAppToysBatchTab";
import { InAppReferentialsTab } from "./InAppReferentialsTab";

type TabKey = "universes" | "franchises" | "films" | "toys" | "referentials";

interface InAppOrganizeClientProps {
  prenom: string;
  franchises: OrganizeFranchiseItem[];
  seriesList: OrganizeSeriesItem[];
  mergeHistory: MergeHistoryEntry[];
  toys: OrganizeToyItem[];
  themes: Array<{ id: string; name: string }>;
  characters: OrganizeSimpleRefItem[];
  studios: OrganizeSimpleRefItem[];
  locations: OrganizeSimpleRefItem[];
}

export function InAppOrganizeClient({
  prenom,
  franchises,
  seriesList,
  mergeHistory,
  toys,
  themes,
  characters,
  studios,
  locations,
}: InAppOrganizeClientProps) {
  const [tab, setTab] = useState<TabKey>("universes");
  const [presetFilter, setPresetFilter] = useState<{
    key: BatchPresetFilterKey;
    nonce: number;
  } | null>(null);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const notify = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const universeItems = useMemo(
    () => franchises.filter((f) => !f.parentId),
    [franchises]
  );
  const franchiseItems = useMemo(
    () => franchises.filter((f) => !!f.parentId),
    [franchises]
  );

  const diagnostics = useMemo(() => {
    let noUniverse = 0;
    let multiFranchise = 0;
    let noSeries = 0;
    let noCharacter = 0;
    for (const toy of toys) {
      if (toy.franchiseIds.length === 0) noUniverse += 1;
      if (toy.franchiseIds.length > 1) multiFranchise += 1;
      if (!toy.series) noSeries += 1;
      if (toy.characterIds.length === 0) noCharacter += 1;
    }
    return { noUniverse, multiFranchise, noSeries, noCharacter };
  }, [toys]);

  const jumpToBatchPreset = (key: BatchPresetFilterKey) => {
    setTab("toys");
    setPresetFilter({ key, nonce: Date.now() });
  };

  return (
    <>
      <Navbar prenom={prenom} isGlobal={true} />

      <div className="min-h-[calc(100vh-64px)] bg-gradient-to-br from-bg-primary via-bg-primary to-bg-second">
        <main className="max-w-6xl mx-auto p-4 sm:p-6 md:p-8 space-y-6 pb-20">
          {/* En-tête */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-card/85 border border-border/60 rounded-3xl p-5 sm:p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <Link href="/home" className="hover:text-primary transition-colors">
                  Accueil
                </Link>
                <span>/</span>
                <Link
                  href="/profile?tab=settings"
                  className="hover:text-primary transition-colors"
                >
                  Paramètres
                </Link>
                <span>/</span>
                <span className="text-foreground font-medium">Organiser</span>
              </div>
              <h1 className="text-2xl font-black text-foreground">
                Centre d&apos;organisation de la collection
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Gérez vos Univers, Franchises, Films, Personnages, Studios et corrigez vos jouets par lot au même endroit.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/profile?tab=settings"
                className="px-3.5 py-2 rounded-xl bg-secondary text-foreground hover:text-primary border border-border text-xs font-semibold transition-colors"
              >
                Paramètres
              </Link>
              <Link
                href="/admin/migration"
                className="px-3.5 py-2 rounded-xl bg-secondary text-foreground hover:text-primary border border-border text-xs font-semibold transition-colors"
                title="Outil avancé de migration assistée par IA"
              >
                Migration IA
              </Link>
              <Link
                href="/home"
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:bg-primary/90 transition-colors"
              >
                ← Accueil
              </Link>
            </div>
          </div>

          {/* Cartes diagnostic cliquables */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                {
                  key: "no_franchise" as const,
                  label: "Sans univers",
                  count: diagnostics.noUniverse,
                  hint: "À rattacher à un univers",
                  accent: "border-amber-500/30 hover:border-amber-500/70",
                },
                {
                  key: "multi_franchise" as const,
                  label: "Multi-franchises",
                  count: diagnostics.multiFranchise,
                  hint: "À unifier vers 1 franchise",
                  accent: "border-indigo-500/30 hover:border-indigo-500/70",
                },
                {
                  key: "no_series" as const,
                  label: "Sans film / série",
                  count: diagnostics.noSeries,
                  hint: "Compléter le film/série",
                  accent: "border-blue-500/30 hover:border-blue-500/70",
                },
                {
                  key: "no_character" as const,
                  label: "Sans personnage",
                  count: diagnostics.noCharacter,
                  hint: "Ajouter les personnages",
                  accent: "border-emerald-500/30 hover:border-emerald-500/70",
                },
              ]
            ).map((card) => (
              <button
                key={card.key}
                type="button"
                onClick={() => jumpToBatchPreset(card.key)}
                className={`text-left p-4 rounded-2xl bg-card/85 border ${card.accent} shadow-sm hover:shadow-md transition-all`}
              >
                <div className="text-2xl font-black text-foreground">
                  {card.count}
                </div>
                <div className="text-xs font-bold text-foreground mt-0.5">
                  {card.label}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {card.hint} ›
                </div>
              </button>
            ))}
          </div>

          {notification && (
            <div
              className={`px-4 py-3 rounded-2xl border text-sm font-medium ${
                notification.type === "success"
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                  : "bg-destructive/15 border-destructive/30 text-destructive"
              }`}
            >
              {notification.message}
            </div>
          )}

          {/* Sélecteur d'onglets */}
          <div className="inline-flex flex-wrap gap-1 p-1.5 bg-secondary/60 border border-border/60 rounded-2xl">
            {(
              [
                { id: "universes", label: `Univers (${universeItems.length})` },
                { id: "franchises", label: `Franchises (${franchiseItems.length})` },
                { id: "films", label: `Films (${seriesList.length})` },
                { id: "toys", label: `Jouets par lot (${toys.length})` },
                {
                  id: "referentials",
                  label: `Personnages, Studios & Lieux (${
                    characters.length + studios.length + locations.length
                  })`,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  tab === item.id
                    ? "bg-background text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "universes" && (
            <InAppUniversesTab
              scope="universes"
              items={universeItems}
              allFranchises={franchises}
              mergeHistory={mergeHistory}
              onNotify={notify}
            />
          )}

          {tab === "franchises" && (
            <InAppUniversesTab
              scope="franchises"
              items={franchiseItems}
              allFranchises={franchises}
              mergeHistory={mergeHistory}
              onNotify={notify}
            />
          )}

          {tab === "films" && (
            <InAppFilmsTab
              seriesList={seriesList}
              franchises={franchises}
              onNotify={notify}
            />
          )}

          {tab === "toys" && (
            <InAppToysBatchTab
              toys={toys}
              themes={themes}
              franchises={franchises}
              seriesList={seriesList}
              characters={characters}
              studios={studios}
              locations={locations}
              presetFilter={presetFilter}
              onNotify={notify}
            />
          )}

          {tab === "referentials" && (
            <InAppReferentialsTab
              characters={characters}
              studios={studios}
              locations={locations}
              mergeHistory={mergeHistory}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </>
  );
}
