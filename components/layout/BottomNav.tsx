"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faHome,
  faSearch,
  faUser,
  faPlus,
  faLayerGroup,
  faTimes,
  faChevronRight,
  faClock,
  faHeart,
  faCompass,
} from "@fortawesome/free-solid-svg-icons";
import { createSlug } from "@/utils/slugUtils";
import { useBottomNav } from "@/hooks/ui/useBottomNav";
import NavButton from "@/components/ui/NavButton";
import { useFab } from "@/context/FabContext";

const SearchOverlay = dynamic(() => import("@/components/search/SearchOverlay"), { ssr: false });

export default function BottomNav() {
  const pathname = usePathname();
  const { triggerAction } = useFab();
  const {
    isSearchOpen,
    setIsSearchOpen,
    isThemesOpen,
    setIsThemesOpen,
    themes,
    isActive,
  } = useBottomNav();

  // Masquer le BottomNav sur les pages d'authentification
  if (
    pathname === "/" ||
    pathname === "/auth" ||
    pathname === "/mentions-legales" ||
    pathname?.startsWith("/auth?")
  ) {
    return null;
  }

  return (
    <>
      <div className="fixed bottom-0 left-0 right-0 h-16 bg-card border-t border-border/50 xl:hidden z-30 flex items-center justify-around pb-safe shadow-elevation-4">
        <NavButton
          href="/home"
          icon={faHome}
          label="Accueil"
          isActive={isActive("/home")}
        />
        <NavButton
          onClick={() => setIsThemesOpen(true)}
          icon={faLayerGroup}
          label="Thèmes"
          isActive={isThemesOpen}
        />
        <div className="relative -top-6">
          <button
            onClick={triggerAction}
            className="flex items-center justify-center w-14 h-14 bg-gradient-brand rounded-full text-white shadow-lg hover:shadow-xl hover:scale-110 hover:-translate-y-1 transition-all duration-300 active:scale-95 active:translate-y-0"
            aria-label="Ajouter"
          >
            <FontAwesomeIcon icon={faPlus} className="text-xl" />
          </button>
        </div>

        <NavButton
          onClick={() => setIsSearchOpen(true)}
          icon={faSearch}
          label="Recherche"
        />
        <NavButton
          href="/profile"
          icon={faUser}
          label="Profil"
          isActive={isActive("/profile")}
        />
      </div>

      {isSearchOpen && (
        <SearchOverlay
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />
      )}

      {isThemesOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end xl:hidden">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setIsThemesOpen(false)}
          />
          <div className="bg-background rounded-t-3xl p-6 max-h-[75vh] overflow-y-auto relative animate-slide-in shadow-elevation-4 w-full max-w-2xl mx-auto">
            <div className="flex justify-between items-center mb-4 pb-4 border-b border-border/50">
              <h3 className="font-title font-bold text-2xl text-gradient">Navigation &amp; Thèmes</h3>
              <button
                onClick={() => setIsThemesOpen(false)}
                aria-label="ferme la popup"
                className="icon-btn w-8 h-8"
              >
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-5">
              <Link
                href="/toys/new"
                onClick={() => setIsThemesOpen(false)}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-bold hover:bg-emerald-500/15 transition-colors"
              >
                <FontAwesomeIcon icon={faClock} className="text-base" />
                <span>New</span>
              </Link>
              <Link
                href="/toys/wishlist"
                onClick={() => setIsThemesOpen(false)}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-pink-500/10 border border-pink-500/25 text-pink-500 text-xs font-bold hover:bg-pink-500/15 transition-colors"
              >
                <FontAwesomeIcon icon={faHeart} className="text-base" />
                <span>Wishlist</span>
              </Link>
              <Link
                href="/toys/explore"
                onClick={() => setIsThemesOpen(false)}
                className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs font-bold hover:bg-primary/15 transition-colors"
              >
                <FontAwesomeIcon icon={faCompass} className="text-base" />
                <span>Explorer</span>
              </Link>
            </div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Vos Thèmes
            </p>
            <div className="space-y-2 pb-safe">
              {themes.length > 0 ? (
                themes.map((t) => (
                  <Link
                    key={t.id}
                    href={`/${createSlug(t.name)}`}
                    onClick={() => setIsThemesOpen(false)}
                    className="flex items-center justify-between p-4 rounded-xl bg-card border border-border/50 hover:border-primary hover:bg-primary/5 active:bg-primary/10 transition-all duration-200 hover-lift"
                  >
                    <span className="font-medium text-foreground">{t.name}</span>
                    <FontAwesomeIcon
                      icon={faChevronRight}
                      className="text-xs text-muted-foreground"
                    />
                  </Link>
                ))
              ) : (
                <p className="text-center text-muted-foreground py-4">
                  Chargement...
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
