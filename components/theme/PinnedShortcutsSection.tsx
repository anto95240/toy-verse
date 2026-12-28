"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRight,
  faPlus,
  faThumbtack,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import Modal from "@/components/ui/Modal";
import { createSlug } from "@/utils/slugUtils";
import type { Theme } from "@/types/theme";
import type { PinnedShortcut, UniverseCatalogItem } from "@/types/universe";

interface PinnedShortcutsSectionProps {
  shortcuts: PinnedShortcut[];
  universes: UniverseCatalogItem[];
  themes: Theme[];
  onAddShortcut: (shortcut: PinnedShortcut) => void;
  onRemoveShortcut: (id: string) => void;
}

export function PinnedShortcutsSection({
  shortcuts,
  universes,
  themes,
  onAddShortcut,
  onRemoveShortcut,
}: PinnedShortcutsSectionProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [kind, setKind] = useState<"universe" | "universe_theme" | "theme">("universe_theme");
  const [selectedUniverseSlug, setSelectedUniverseSlug] = useState<string>(
    universes[0]?.slug || ""
  );
  const [selectedThemeSlug, setSelectedThemeSlug] = useState<string>(
    themes[0]?.slug || (themes[0] ? createSlug(themes[0].name) : "")
  );

  const handleCreateShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    const u = universes.find((item) => item.slug === selectedUniverseSlug);
    const t = themes.find(
      (item) => (item.slug || createSlug(item.name)) === selectedThemeSlug
    );

    if (kind === "universe" && u) {
      onAddShortcut({
        id: `universe:${u.slug}`,
        label: u.name,
        subtitle: `Univers · ${u.totalCount} jouets`,
        href: `/univers/${u.slug}`,
        kind: "universe",
        accentColor: u.accentColor,
        universeSlug: u.slug,
      });
      setIsAddOpen(false);
      return;
    }

    if (kind === "universe_theme" && u && t) {
      const tSlug = t.slug || createSlug(t.name);
      onAddShortcut({
        id: `universe_theme:${u.slug}:${tSlug}`,
        label: `${t.name} ${u.name}`,
        subtitle: `Univers ${u.name}`,
        href: `/univers/${u.slug}?theme=${tSlug}`,
        kind: "universe_theme",
        accentColor: u.accentColor,
        universeSlug: u.slug,
        themeSlug: tSlug,
      });
      setIsAddOpen(false);
      return;
    }

    if (kind === "theme" && t) {
      const tSlug = t.slug || createSlug(t.name);
      onAddShortcut({
        id: `theme:${tSlug}`,
        label: t.name,
        subtitle: "Thème",
        href: `/${tSlug}`,
        kind: "theme",
        themeSlug: tSlug,
      });
      setIsAddOpen(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto mb-6">
      {shortcuts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground mr-1">
            <FontAwesomeIcon icon={faThumbtack} className="text-primary text-[11px]" />
            Raccourcis :
          </span>
          {shortcuts.map((shortcut) => {
            const accent = shortcut.accentColor || "#3b78c9";
            return (
              <div
                key={shortcut.id}
                className="group relative inline-flex items-center bg-card border border-border/70 hover:border-primary/60 rounded-xl shadow-sm transition-all overflow-hidden"
              >
                <span className="w-1.5 self-stretch" style={{ backgroundColor: accent }} />
                <Link href={shortcut.href} className="flex items-center gap-2 pl-2.5 pr-2 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate max-w-[160px]">
                      {shortcut.label}
                    </div>
                  </div>
                  <FontAwesomeIcon
                    icon={faArrowRight}
                    className="text-[10px] text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => onRemoveShortcut(shortcut.id)}
                  aria-label={`Retirer le raccourci ${shortcut.label}`}
                  className="px-2 py-1.5 text-muted-foreground hover:text-destructive transition-colors border-l border-border/40"
                >
                  <FontAwesomeIcon icon={faTimes} className="text-[11px]" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-card border border-dashed border-border hover:border-primary text-muted-foreground hover:text-primary transition-colors"
          >
            <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
            Épingler
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-card/60 border border-border/50 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <FontAwesomeIcon icon={faThumbtack} className="text-primary text-[11px]" />
            Épinglez vos vues favorites (ex. Lego Star Wars) pour y accéder en 1 clic.
          </span>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold bg-secondary text-foreground hover:text-primary transition-colors"
          >
            <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
            Épingler un raccourci
          </button>
        </div>
      )}

      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Épingler un raccourci"
      >
        <form onSubmit={handleCreateShortcut} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "universe_theme", label: "Thème + Univers" },
                { id: "universe", label: "Univers seul" },
                { id: "theme", label: "Thème seul" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKind(opt.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                  kind === opt.id
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary/60 text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(kind === "universe" || kind === "universe_theme") && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase text-muted-foreground">
                Univers / Franchise
              </label>
              {universes.length > 0 ? (
                <select
                  value={selectedUniverseSlug}
                  onChange={(e) => setSelectedUniverseSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-secondary text-sm"
                >
                  {universes.map((u) => (
                    <option key={u.id} value={u.slug}>
                      {u.name} ({u.totalCount})
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Aucun univers disponible pour le moment.
                </p>
              )}
            </div>
          )}

          {(kind === "theme" || kind === "universe_theme") && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase text-muted-foreground">
                Thème
              </label>
              <select
                value={selectedThemeSlug}
                onChange={(e) => setSelectedThemeSlug(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-secondary text-sm"
              >
                {themes.map((t) => {
                  const slug = t.slug || createSlug(t.name);
                  return (
                    <option key={t.id} value={slug}>
                      {t.name}
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="px-4 py-2 rounded-lg text-sm bg-secondary text-foreground"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={
                (kind !== "theme" && universes.length === 0) ||
                (kind !== "universe" && themes.length === 0)
              }
              className="px-4 py-2 rounded-lg text-sm font-bold bg-primary text-primary-foreground disabled:opacity-50"
            >
              Épingler
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
