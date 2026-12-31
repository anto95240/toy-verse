"use client";

import React from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

export function HomeQuickCards({
  recentCount,
  wishlistCount,
  totalToysCount,
}: {
  recentCount: number;
  wishlistCount: number;
  totalToysCount: number;
}) {
  return (
    <div className="max-w-6xl mx-auto mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <Link
        href="/toys/new"
        className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-card/85 backdrop-blur-sm border border-emerald-500/25 hover:border-emerald-500/60 shadow-sm hover:shadow-md transition-all"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-foreground">New &amp; à compléter</span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              {recentCount}
            </span>
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            Ajouts récents et fiches incomplètes
          </p>
        </div>
        <FontAwesomeIcon
          icon={faArrowRight}
          className="text-xs text-muted-foreground group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all shrink-0"
        />
      </Link>

      <Link
        href="/toys/wishlist"
        className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-card/85 backdrop-blur-sm border border-pink-500/25 hover:border-pink-500/60 shadow-sm hover:shadow-md transition-all"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-foreground">Wishlist</span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-pink-500/15 text-pink-500">
              {wishlistCount}
            </span>
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            Vos jouets souhaités, tous thèmes
          </p>
        </div>
        <FontAwesomeIcon
          icon={faArrowRight}
          className="text-xs text-muted-foreground group-hover:text-pink-500 group-hover:translate-x-0.5 transition-all shrink-0"
        />
      </Link>

      <Link
        href="/toys/explore"
        className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-card/85 backdrop-blur-sm border border-primary/25 hover:border-primary/60 shadow-sm hover:shadow-md transition-all"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-foreground">Explorer tout</span>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-primary/15 text-primary">
              {totalToysCount}
            </span>
          </div>
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            Par studio, catégorie, personnage…
          </p>
        </div>
        <FontAwesomeIcon
          icon={faArrowRight}
          className="text-xs text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
        />
      </Link>
    </div>
  );
}

export function HomeSearchResultsGrid({
  searchResults,
  onSelectToy,
}: {
  searchResults: (import("@/types/theme").Toy & { theme_name: string })[];
  onSelectToy: (toy: import("@/types/theme").Toy & { theme_name: string }) => void;
}) {
  return (
    <div className="slide-in-right">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-text-prim mb-2 bg-gradient-to-r from-btn-add to-btn-choix bg-clip-text">
          Résultats de recherche
        </h1>
        <p className="text-text-second mt-2">
          {searchResults.length} résultat{searchResults.length > 1 ? "s" : ""} trouvé
          {searchResults.length > 1 ? "s" : ""}
        </p>
        <div className="w-24 h-1 bg-gradient-to-r from-btn-add to-btn-choix mx-auto rounded-full glow-effect mt-4"></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {searchResults.map((toy) => (
          <div
            key={toy.id}
            onClick={() => onSelectToy(toy)}
            className="modern-card neo-button cursor-pointer p-6 rounded-xl group hover:scale-105 transition-all duration-300"
          >
            <div className="font-bold text-text-prim group-hover:text-btn-add transition-colors duration-300 text-lg">
              {toy.nom}
            </div>
            <div className="text-sm text-text-second mt-2">{toy.theme_name}</div>
            <div className="text-sm text-text-second mt-2 px-3 py-1 bg-bg-second rounded-full inline-block border border-border-color">
              {toy.categorie || "Sans catégorie"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
