"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faChartColumn,
  faFolderTree,
  faGear,
  faPuzzlePiece,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import Navbar from "@/components/layout/Navbar";
import ProfileSettings from "@/components/profile/ProfileSettings";
import { ProfileStatsDashboard } from "@/components/profile/ProfileStatsDashboard";
import { renderProfileStatCard } from "@/components/profile/ProfileStatRenderer";
import {
  calculateProfileStats,
  type ReferentialLookupItem,
} from "@/utils/statsCalculator";
import { dbProfileToThemeProfile } from "@/lib/themeProfileCompat";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";
import type { ThemeProfile } from "@/lib/themeProfile";
import type { Theme, Toy } from "@/types/theme";

type ProfileTab = "overview" | "stats" | "settings";

interface ProfilePageClientProps {
  user: User;
  toys: Toy[];
  themes: Theme[];
  franchises: ReferentialLookupItem[];
  studios: ReferentialLookupItem[];
  categories: ReferentialLookupItem[];
  characters: ReferentialLookupItem[];
  locations: ReferentialLookupItem[];
  customProfiles: ThemeProfileDB[];
  initialTab?: ProfileTab;
}

export default function ProfilePageClient({
  user,
  toys,
  themes,
  franchises,
  studios,
  categories,
  characters,
  locations,
  customProfiles,
  initialTab = "overview",
}: ProfilePageClientProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);

  const customProfilesById = useMemo(() => {
    const map = new Map<string, ThemeProfile>();
    for (const p of customProfiles) {
      map.set(p.id, dbProfileToThemeProfile(p));
    }
    return map;
  }, [customProfiles]);

  const stats = useMemo(
    () => calculateProfileStats(toys, themes, customProfilesById),
    [toys, themes, customProfilesById]
  );

  const userStats: string[] = user.user_metadata?.stats_preferences || [
    "total_collection",
    "themes_count",
    "franchises_count",
    "last_toy",
  ];

  const firstName = user.user_metadata?.first_name || "";
  const lastName = user.user_metadata?.last_name || "";
  const fullName = `${firstName} ${lastName}`.trim() || "Collectionneur";
  const initials = (
    (firstName?.[0] || "") + (lastName?.[0] || firstName?.[1] || "J")
  ).toUpperCase();

  const memberSince = user.created_at
    ? new Date(user.created_at).toLocaleDateString("fr-FR", {
      month: "long",
      year: "numeric",
    })
    : null;

  const switchTab = (tab: ProfileTab) => {
    setActiveTab(tab);
    const url = tab === "overview" ? "/profile" : `/profile?tab=${tab}`;
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <>
      <Navbar prenom={firstName} isGlobal={true} />

      <main className="max-w-6xl mx-auto p-4 md:p-8 pb-28 md:pb-12 space-y-6 animate-in fade-in duration-500">
        <section className="bg-gradient-to-br from-primary via-primary/90 to-purple-700 rounded-3xl p-6 sm:p-8 shadow-xl text-white relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center font-title font-black text-2xl sm:text-3xl shrink-0 shadow-inner">
                {initials}
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold font-title truncate">
                  {fullName}
                </h1>
                <p className="text-sm sm:text-base opacity-90 truncate">{user.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-medium border border-white/15">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    Compte Actif
                  </span>
                  {memberSince && (
                    <span className="px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-medium border border-white/15">
                      Membre depuis {memberSince}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 shrink-0">
              {[
                { val: stats.totalToys, label: "Jouets" },
                { val: stats.themesCount, label: "Thèmes" },
                { val: stats.franchisesCount, label: "Univers" },
                { val: `${stats.exposedPercentage}%`, label: "Exposés" },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3 text-center"
                >
                  <div className="text-xl font-black">{kpi.val}</div>
                  <div className="text-[11px] opacity-85">{kpi.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="absolute top-0 right-0 w-72 h-72 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        </section>

        <div
          className="inline-flex flex-wrap p-1.5 bg-card border border-border rounded-2xl shadow-sm gap-1"
          role="tablist"
          aria-label="Navigation du profil"
        >
          {(
            [
              { id: "overview", label: "Aperçu", icon: faUser },
              { id: "stats", label: "Statistiques", icon: faChartColumn },
              { id: "settings", label: "Paramètres", icon: faGear },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => switchTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${activeTab === t.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
                }`}
            >
              <FontAwesomeIcon icon={t.icon} className="text-xs" />
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="space-y-8 animate-in fade-in duration-300">
            <section id="apercu-stats" className="scroll-mt-24 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Indicateurs clés</h2>
                <button
                  type="button"
                  onClick={() => switchTab("settings")}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Personnaliser mes indicateurs
                </button>
              </div>

              {userStats.length > 0 ? (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
                  {userStats.map((id: string) => {
                    const card = renderProfileStatCard(id, stats);
                    if (!card) return null;
                    return (
                      <div key={id} className="h-full">
                        {card}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-8 text-center bg-card border border-border rounded-xl text-muted-foreground italic">
                  Aucune statistique sélectionnée.
                </div>
              )}
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => switchTab("stats")}
                className="group text-left p-5 rounded-2xl bg-card border border-primary/30 hover:border-primary shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faChartColumn} className="text-xl" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                      Statistiques détaillées
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Jouets par an, par thème et par an, franchises, studios, complétude…
                    </p>
                  </div>
                </div>
                <FontAwesomeIcon
                  icon={faArrowRight}
                  className="text-sm text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0"
                />
              </button>

              <Link
                href="/profile/type-toy"
                className="group p-5 rounded-2xl bg-card border border-border hover:border-primary/60 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-secondary text-primary flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faPuzzlePiece} className="text-xl" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                      Mes types de jouets
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Configurer les champs et profils de vos thèmes
                    </p>
                  </div>
                </div>
                <FontAwesomeIcon
                  icon={faArrowRight}
                  className="text-sm text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0"
                />
              </Link>

              <Link
                href="/organiser"
                className="group md:col-span-2 p-5 rounded-2xl bg-card border border-border hover:border-primary/60 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faFolderTree} className="text-xl" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                      Organiser ma collection
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Univers, Franchises, Films, Personnages, Studios &amp; édition des jouets par lot
                    </p>
                  </div>
                </div>
                <FontAwesomeIcon
                  icon={faArrowRight}
                  className="text-sm text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0"
                />
              </Link>
            </section>
          </div>
        )}

        {activeTab === "stats" && (
          <ProfileStatsDashboard
            toys={toys}
            themes={themes}
            franchises={franchises}
            studios={studios}
            categories={categories}
            characters={characters}
            locations={locations}
            customProfiles={customProfiles}
          />
        )}

        {activeTab === "settings" && (
          <section className="space-y-6 animate-in fade-in duration-300">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Link
                href="/organiser"
                className="group p-5 rounded-2xl bg-card border border-primary/30 hover:border-primary shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faFolderTree} className="text-xl" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                      Organiser Univers, Franchises &amp; Films
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Gérer les entités, regrouper les doublons et modifier les jouets par lot
                    </p>
                  </div>
                </div>
                <FontAwesomeIcon
                  icon={faArrowRight}
                  className="text-sm text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0"
                />
              </Link>

              <Link
                href="/profile/type-toy"
                className="group p-5 rounded-2xl bg-card border border-border hover:border-primary/60 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-secondary text-primary flex items-center justify-center shrink-0">
                    <FontAwesomeIcon icon={faPuzzlePiece} className="text-xl" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                      Types de jouets &amp; champs
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Personnaliser les champs affichés sur chaque thème
                    </p>
                  </div>
                </div>
                <FontAwesomeIcon
                  icon={faArrowRight}
                  className="text-sm text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0"
                />
              </Link>
            </div>

            <ProfileSettings user={user} onStatsSaved={() => switchTab("overview")} />
          </section>
        )}
      </main>
    </>
  );
}
