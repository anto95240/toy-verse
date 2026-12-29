"use client";

import React, { useEffect, useState } from "react";
import {
  batchUpdateToysInOrganize,
  createReferentialEntity,
  type BatchUpdateToysInput,
} from "@/app/actions/referential";
import type {
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
  OrganizeSimpleRefItem,
  OrganizeToyItem,
} from "@/types/organize";

interface InAppToyInlineRowProps {
  toy: OrganizeToyItem;
  checked: boolean;
  franchises: OrganizeFranchiseItem[];
  seriesList: OrganizeSeriesItem[];
  characters: OrganizeSimpleRefItem[];
  studios: OrganizeSimpleRefItem[];
  locations: OrganizeSimpleRefItem[];
  onToggleSelect: (id: string) => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

export function InAppToyInlineRow({
  toy,
  checked,
  franchises,
  seriesList,
  characters,
  studios,
  locations,
  onToggleSelect,
  onSaved,
  onError,
}: InAppToyInlineRowProps) {
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const [seriesDraft, setSeriesDraft] = useState(toy.series);
  const [showNewFranchiseInput, setShowNewFranchiseInput] = useState(false);
  const [newFranchiseName, setNewFranchiseName] = useState("");
  const [newFranchiseParentId, setNewFranchiseParentId] = useState("");
  const [showNewCharInput, setShowNewCharInput] = useState(false);
  const [newCharName, setNewCharName] = useState("");
  const [showExtra, setShowExtra] = useState(false);
  const [showNewStudioInput, setShowNewStudioInput] = useState(false);
  const [newStudioName, setNewStudioName] = useState("");
  const [showNewLocationInput, setShowNewLocationInput] = useState(false);
  const [newLocationName, setNewLocationName] = useState("");

  useEffect(() => {
    setSeriesDraft(toy.series);
  }, [toy.series]);

  const seriesDirty = seriesDraft.trim() !== toy.series;
  const isMultiFranchise = toy.franchiseIds.length > 1;
  const franchiseSelectValue = isMultiFranchise
    ? "__multi__"
    : toy.franchiseIds[0] ?? "";

  async function runRowUpdate(
    payload: Omit<BatchUpdateToysInput, "toyIds">,
    successLabel: string
  ) {
    setSaving(true);
    const res = await batchUpdateToysInOrganize({
      toyIds: [toy.id],
      ...payload,
    });
    setSaving(false);
    if (res.success) {
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
      onSaved(successLabel);
    } else {
      onError(res.error);
    }
  }

  function handleFranchiseChange(val: string) {
    if (val === "__multi__") return;
    if (val === "__new__") {
      setShowNewFranchiseInput(true);
      return;
    }
    if (!val) {
      void runRowUpdate(
        { franchiseMode: "clear" },
        `Univers retiré sur « ${toy.nom} ».`
      );
      return;
    }
    const targetName = franchises.find((f) => f.id === val)?.name ?? "";
    void runRowUpdate(
      { franchiseMode: "replace", franchiseIds: [val] },
      `« ${toy.nom} » → ${targetName || "univers mis à jour"}.`
    );
  }

  async function handleCreateFranchise(e: React.FormEvent) {
    e.preventDefault();
    const clean = newFranchiseName.trim();
    if (!clean) return;
    setSaving(true);
    const created = await createReferentialEntity({
      entityType: "franchise",
      name: clean,
      parentId: newFranchiseParentId || null,
    });
    if (!created.success) {
      setSaving(false);
      onError(created.error);
      return;
    }
    setShowNewFranchiseInput(false);
    setNewFranchiseName("");
    setNewFranchiseParentId("");
    await runRowUpdate(
      { franchiseMode: "replace", franchiseIds: [created.data.id] },
      `Franchise « ${clean} » créée et appliquée à « ${toy.nom} ».`
    );
  }

  function handleSeriesCommit() {
    if (!seriesDirty) return;
    const clean = seriesDraft.trim();
    if (!clean) {
      void runRowUpdate(
        { seriesMode: "clear" },
        `Film retiré sur « ${toy.nom} ».`
      );
    } else {
      void runRowUpdate(
        { seriesMode: "set", seriesName: clean },
        `« ${toy.nom} » → film « ${clean} ».`
      );
    }
  }

  function handleCharacterSelect(val: string) {
    if (!val) return;
    if (val === "__new__") {
      setShowNewCharInput(true);
      return;
    }
    const cName = characters.find((c) => c.id === val)?.name ?? "";
    void runRowUpdate(
      { characterMode: "add", characterIds: [val] },
      `Personnage « ${cName} » ajouté à « ${toy.nom} ».`
    );
  }

  function handleCreateCharacter(e: React.FormEvent) {
    e.preventDefault();
    const clean = newCharName.trim();
    if (!clean) return;
    setShowNewCharInput(false);
    setNewCharName("");
    void runRowUpdate(
      { characterMode: "add", characterIds: [`new:${clean}`] },
      `Personnage « ${clean} » ajouté à « ${toy.nom} ».`
    );
  }

  function handleRemoveCharacter(charId: string) {
    const remaining = toy.characterIds.filter((id) => id !== charId);
    void runRowUpdate(
      {
        characterMode: remaining.length > 0 ? "replace" : "clear",
        characterIds: remaining,
      },
      `Personnage retiré sur « ${toy.nom} ».`
    );
  }

  const availableCharacters = characters.filter(
    (c) => !toy.characterIds.includes(c.id)
  );

  return (
    <div
      className={`px-4 py-3 transition-colors space-y-2 ${
        checked ? "bg-primary/5" : "hover:bg-secondary/25"
      }`}
    >
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(200px,1.2fr)_minmax(170px,1fr)_minmax(170px,1fr)_minmax(220px,1.3fr)_auto] items-start xl:items-center gap-2.5">
        {/* 1. Checkbox + Nom + Thème */}
        <div className="flex items-start gap-2.5 min-w-0">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggleSelect(toy.id)}
            disabled={saving}
            suppressHydrationWarning
            aria-label={`Sélectionner ${toy.nom}`}
            className="mt-1 rounded border-border shrink-0"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-sm text-foreground truncate">
                {toy.nom}
              </span>
              {saving && (
                <span className="text-[10px] text-primary font-semibold">
                  Enregistrement…
                </span>
              )}
              {!saving && justSaved && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  ✓ Enregistré
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              {toy.themeName && (
                <span className="text-[11px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full">
                  {toy.themeName}
                </span>
              )}
              {isMultiFranchise && (
                <span className="text-[10px] bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full font-medium">
                  Multi : {toy.franchiseNames.join(" + ")}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Univers / Franchise unique en 1 clic */}
        <div>
          <label className="xl:hidden text-[10px] font-semibold uppercase text-muted-foreground block mb-1">
            Univers / Franchise
          </label>
          {!showNewFranchiseInput ? (
            <select
              value={franchiseSelectValue}
              disabled={saving}
              onChange={(e) => handleFranchiseChange(e.target.value)}
              suppressHydrationWarning
              aria-label={`Univers ou franchise de ${toy.nom}`}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                toy.franchiseIds.length === 0
                  ? "border-amber-500/50"
                  : isMultiFranchise
                    ? "border-indigo-500/50"
                    : "border-border"
              }`}
            >
              {isMultiFranchise && (
                <option value="__multi__">
                  Plusieurs ({toy.franchiseNames.join(", ")}) — choisir 1 unique…
                </option>
              )}
              <option value="">— Sans univers —</option>
              <option value="__new__">+ Nouvelle franchise / univers…</option>
              {franchises.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.parentId ? `↳ ${f.name}` : f.name}
                </option>
              ))}
            </select>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCreateFranchise(e);
              }}
              className="space-y-1.5"
            >
              <div className="flex items-center gap-1">
                <input
                  value={newFranchiseName}
                  onChange={(e) => setNewFranchiseName(e.target.value)}
                  autoComplete="off"
                  data-lpignore="true"
                  suppressHydrationWarning
                  placeholder="Nom…"
                  autoFocus
                  className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-primary bg-background text-xs text-foreground"
                />
                <button
                  type="submit"
                  disabled={saving || !newFranchiseName.trim()}
                  className="px-2 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold shrink-0"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewFranchiseInput(false);
                    setNewFranchiseName("");
                    setNewFranchiseParentId("");
                  }}
                  className="px-1.5 py-1 text-[11px] text-muted-foreground hover:text-foreground shrink-0"
                >
                  ×
                </button>
              </div>
              <select
                value={newFranchiseParentId}
                onChange={(e) => setNewFranchiseParentId(e.target.value)}
                disabled={saving}
                suppressHydrationWarning
                className="w-full px-2 py-1 rounded-lg border border-border bg-secondary/60 text-[11px] text-foreground"
              >
                <option value="">— Univers racine (aucun parent) —</option>
                {franchises
                  .filter((f) => !f.parentId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      Parent : {u.name}
                    </option>
                  ))}
              </select>
            </form>
          )}
        </div>

        {/* 3. Film / Série inline */}
        <div className="flex items-center gap-1">
          <div className="flex-1 min-w-0">
            <label className="xl:hidden text-[10px] font-semibold uppercase text-muted-foreground block mb-1">
              Film / Série
            </label>
            <input
              list={`row-series-${toy.id}`}
              value={seriesDraft}
              disabled={saving}
              onChange={(e) => setSeriesDraft(e.target.value)}
              onBlur={handleSeriesCommit}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSeriesCommit();
                }
              }}
              autoComplete="off"
              data-lpignore="true"
              suppressHydrationWarning
              placeholder="Film / Série…"
              className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <datalist id={`row-series-${toy.id}`}>
              {seriesList.map((s) => (
                <option key={s.slug} value={s.name} />
              ))}
            </datalist>
          </div>
          {seriesDirty && (
            <button
              type="button"
              onClick={handleSeriesCommit}
              disabled={saving}
              title="Enregistrer le film"
              className="px-2 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold shrink-0"
            >
              ✓
            </button>
          )}
        </div>

        {/* 4. Personnage(s) inline */}
        <div className="space-y-1.5">
          <label className="xl:hidden text-[10px] font-semibold uppercase text-muted-foreground block">
            Personnage(s)
          </label>
          <div className="flex flex-wrap items-center gap-1">
            {toy.characterIds.map((cid, idx) => (
              <span
                key={cid}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-primary/10 text-primary border border-primary/25 font-medium"
              >
                {toy.characterNames[idx] ?? cid}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleRemoveCharacter(cid)}
                  aria-label="Retirer ce personnage"
                  className="hover:text-destructive ml-0.5 font-bold"
                >
                  ×
                </button>
              </span>
            ))}

            {!showNewCharInput ? (
              <select
                value=""
                disabled={saving}
                onChange={(e) => handleCharacterSelect(e.target.value)}
                suppressHydrationWarning
                aria-label={`Ajouter un personnage à ${toy.nom}`}
                className="px-2 py-1 rounded-lg border border-border bg-secondary/60 text-[11px] text-foreground max-w-[160px]"
              >
                <option value="">+ Personnage…</option>
                <option value="__new__">+ Nouveau personnage…</option>
                {availableCharacters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <form onSubmit={handleCreateCharacter} className="flex items-center gap-1">
                <input
                  value={newCharName}
                  onChange={(e) => setNewCharName(e.target.value)}
                  autoComplete="off"
                  data-lpignore="true"
                  suppressHydrationWarning
                  placeholder="Nom…"
                  autoFocus
                  className="w-28 px-2 py-1 rounded-lg border border-primary bg-background text-xs text-foreground"
                />
                <button
                  type="submit"
                  disabled={saving || !newCharName.trim()}
                  className="px-2 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-bold"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewCharInput(false);
                    setNewCharName("");
                  }}
                  className="px-1.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </form>
            )}
          </div>
        </div>

        {/* 5. Bouton Studio / Lieu */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setShowExtra((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg bg-secondary/70 hover:bg-secondary border border-border text-[11px] font-medium text-foreground shrink-0"
          >
            {showExtra ? "Fermer" : "Studio / Lieu"}
          </button>
        </div>
      </div>

      {showExtra && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-6 pt-2 border-t border-border/50 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Studio / Fabricant
            </label>
            {!showNewStudioInput ? (
              <select
                value={toy.studioIds[0] ?? ""}
                disabled={saving}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__new__") {
                    setShowNewStudioInput(true);
                    return;
                  }
                  void runRowUpdate(
                    val ? { studioMode: "set", studioIds: [val] } : { studioMode: "clear" },
                    `Studio mis à jour sur « ${toy.nom} ».`
                  );
                }}
                suppressHydrationWarning
                className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground"
              >
                <option value="">— Aucun studio —</option>
                <option value="__new__">+ Nouveau studio…</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newStudioName.trim();
                  if (!clean) return;
                  setShowNewStudioInput(false);
                  setNewStudioName("");
                  void runRowUpdate(
                    { studioMode: "set", studioIds: [`new:${clean}`] },
                    `Studio « ${clean} » ajouté à « ${toy.nom} ».`
                  );
                }}
                className="flex items-center gap-1"
              >
                <input
                  value={newStudioName}
                  onChange={(e) => setNewStudioName(e.target.value)}
                  autoComplete="off"
                  data-lpignore="true"
                  suppressHydrationWarning
                  placeholder="Nom du studio…"
                  autoFocus
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-primary bg-background text-foreground"
                />
                <button
                  type="submit"
                  disabled={saving || !newStudioName.trim()}
                  className="px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewStudioInput(false);
                    setNewStudioName("");
                  }}
                  className="px-1.5 py-1 text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </form>
            )}
          </div>
          <div>
            <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
              Lieu d&apos;achat
            </label>
            {!showNewLocationInput ? (
              <select
                value={toy.locationIds[0] ?? ""}
                disabled={saving}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "__new__") {
                    setShowNewLocationInput(true);
                    return;
                  }
                  void runRowUpdate(
                    val
                      ? { locationMode: "set", locationIds: [val] }
                      : { locationMode: "clear" },
                    `Lieu mis à jour sur « ${toy.nom} ».`
                  );
                }}
                suppressHydrationWarning
                className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground"
              >
                <option value="">— Aucun lieu —</option>
                <option value="__new__">+ Nouveau lieu…</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newLocationName.trim();
                  if (!clean) return;
                  setShowNewLocationInput(false);
                  setNewLocationName("");
                  void runRowUpdate(
                    { locationMode: "set", locationIds: [`new:${clean}`] },
                    `Lieu « ${clean} » ajouté à « ${toy.nom} ».`
                  );
                }}
                className="flex items-center gap-1"
              >
                <input
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  autoComplete="off"
                  data-lpignore="true"
                  suppressHydrationWarning
                  placeholder="Nom du lieu…"
                  autoFocus
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-primary bg-background text-foreground"
                />
                <button
                  type="submit"
                  disabled={saving || !newLocationName.trim()}
                  className="px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewLocationInput(false);
                    setNewLocationName("");
                  }}
                  className="px-1.5 py-1 text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
