"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClock, faCompass, faHeart, faArrowRight } from "@fortawesome/free-solid-svg-icons";
import Navbar from "@/components/layout/Navbar";
import ThemesList from "@/components/theme/ThemeList";
import { useHomeLogic } from "@/hooks/home/useHomeLogic";
import { createSlug } from "@/utils/slugUtils";
import type { Theme, Toy } from "@/types/theme";

interface HomePageClientProps {
  initialThemes: Theme[];
  userId: string;
  prenom: string;
  recentCount?: number;
  wishlistCount?: number;
  totalToysCount?: number;
}

export default function HomePageClient({
  initialThemes,
  userId,
  prenom,
  recentCount = 0,
  wishlistCount = 0,
  totalToysCount = 0,
}: HomePageClientProps) {
  const router = useRouter();
  const {
    searchResults,
    isSearching,
    navigateToTheme,
  } = useHomeLogic(initialThemes);

  // ✅ Naviguer vers un jouet spécifique avec son ID
  const navigateToToy = (toy: Toy & { theme_name: string }) => {
    const themeSlug = createSlug(toy.theme_name);
    router.push(`/${themeSlug}?selectedToyId=${toy.id}`);
  };

  return (
    <>
      <Navbar
        prenom={prenom}
        isGlobal={true}
      />

      <div className="relative min-h-screen bg-gradient-to-br from-bg-primary via-bg-primary to-bg-second">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-btn-add opacity-10 rounded-full blur-3xl floating-animation"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-btn-choix opacity-10 rounded-full blur-3xl floating-animation"></div>
        </div>

        <main className="relative z-10 p-4 sm:p-6 md:p-8 min-h-[70vh]">
          {isSearching ? (
            <div className="slide-in-right">
              <div className="text-center mb-8">
                <h1 className="text-4xl font-bold text-text-prim mb-2 bg-gradient-to-r from-btn-add to-btn-choix bg-clip-text">
                  Résultats de recherche
                </h1>
                <p className="text-text-second mt-2">
                  {searchResults.length} résultat{searchResults.length > 1 ? 's' : ''} trouvé{searchResults.length > 1 ? 's' : ''}
                </p>
                <div className="w-24 h-1 bg-gradient-to-r from-btn-add to-btn-choix mx-auto rounded-full glow-effect mt-4"></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {searchResults.map((toy) => (
                  <div
                    key={toy.id}
                    onClick={() => navigateToToy(toy)}
                    className="modern-card neo-button cursor-pointer p-6 rounded-xl group hover:scale-105 transition-all duration-300"
                  >
                    <div className="font-bold text-text-prim group-hover:text-btn-add transition-colors duration-300 text-lg">
                      {toy.nom}
                    </div>
                    <div className="text-sm text-text-second mt-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-btn-add rounded-full pulse-glow"></span>
                      {toy.theme_name}
                    </div>
                    <div className="text-sm text-text-second mt-2 px-3 py-1 bg-bg-second rounded-full inline-block border border-border-color">
                      {toy.categorie || "Sans catégorie"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="animate-in fade-in duration-500">
              <div className="text-center mb-8">
                <h1 className="text-5xl font-bold text-text-prim mb-4 bg-gradient-to-r from-btn-add to-btn-choix bg-clip-text">
                  Vos Thèmes
                </h1>
                <p className="text-text-second text-lg max-w-2xl mx-auto">
                  Explorez votre collection et découvrez vos univers favoris
                </p>
                <div className="w-32 h-1 bg-gradient-to-r from-btn-add to-btn-choix mx-auto rounded-full glow-effect mt-6"></div>
              </div>

              <div className="max-w-5xl mx-auto mb-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Link
                  href="/toys/new"
                  className="group flex items-center justify-between gap-4 p-4 rounded-2xl bg-card/80 backdrop-blur-sm border border-emerald-500/25 hover:border-emerald-500/60 shadow-sm hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <FontAwesomeIcon icon={faClock} className="text-lg" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-foreground">New &amp; à compléter</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          {recentCount}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        Ajouts récents et fiches à compléter
                      </p>
                    </div>
                  </div>
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="text-xs text-muted-foreground group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                </Link>

                <Link
                  href="/toys/wishlist"
                  className="group flex items-center justify-between gap-4 p-4 rounded-2xl bg-card/80 backdrop-blur-sm border border-pink-500/25 hover:border-pink-500/60 shadow-sm hover:shadow-md transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-pink-500/15 text-pink-500 flex items-center justify-center shrink-0">
                      <FontAwesomeIcon icon={faHeart} className="text-lg" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-foreground">Wishlist globale</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-pink-500/15 text-pink-500">
                          {wishlistCount}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        Tous vos jouets en attente, tous thèmes
                      </p>
                    </div>
                  </div>
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="text-xs text-muted-foreground group-hover:text-pink-500 group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                </Link>

                <Link
                  href="/toys/explore"
                  className="group flex items-center justify-between gap-4 p-4 rounded-2xl bg-card/80 backdrop-blur-sm border border-primary/25 hover:border-primary/60 shadow-sm hover:shadow-md transition-all sm:col-span-2 lg:col-span-1"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                      <FontAwesomeIcon icon={faCompass} className="text-lg" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-foreground">Explorer par univers</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-primary/15 text-primary">
                          {totalToysCount}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        Franchise, studio, catégorie, personnage…
                      </p>
                    </div>
                  </div>
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="text-xs text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                </Link>
              </div>

              <ThemesList
                initialThemes={initialThemes}
                userId={userId}
                onThemeClick={navigateToTheme}
              />
            </div>
          )}
        </main>
      </div>
    </>
  );
}
