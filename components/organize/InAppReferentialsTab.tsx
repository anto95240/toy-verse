"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  archiveReferentialEntity,
  createReferentialEntity,
  mergeReferentialEntities,
  unmergeReferentialEntities,
  updateReferentialEntity,
} from "@/app/actions/referential";
import type {
  MergeHistoryEntry,
  OrganizeSimpleRefItem,
} from "@/types/organize";

type RefEntity = "character" | "studio" | "location";

interface InAppReferentialsTabProps {
  characters: OrganizeSimpleRefItem[];
  studios: OrganizeSimpleRefItem[];
  locations: OrganizeSimpleRefItem[];
  mergeHistory: MergeHistoryEntry[];
  onNotify: (type: "success" | "error", message: string) => void;
}

const ENTITY_META: Record<
  RefEntity,
  { label: string; singular: string; placeholder: string; hasAliases: boolean }
> = {
  character: {
    label: "Personnages",
    singular: "un personnage",
    placeholder: "Ex. Buzz l'éclair, Dark Vador, Stitch…",
    hasAliases: false,
  },
  studio: {
    label: "Studios / Fabricants",
    singular: "un studio",
    placeholder: "Ex. The LEGO Group, Funko, Hasbro…",
    hasAliases: true,
  },
  location: {
    label: "Lieux d'achat",
    singular: "un lieu",
    placeholder: "Ex. Disneyland Paris, Bretagne, Boutique Lego…",
    hasAliases: false,
  },
};

export function InAppReferentialsTab({
  characters,
  studios,
  locations,
  mergeHistory,
  onNotify,
}: InAppReferentialsTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [entity, setEntity] = useState<RefEntity>("character");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAliases, setNewAliases] = useState("");

  const [openId, setOpenId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftAliases, setDraftAliases] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState("");

  const currentList = useMemo(() => {
    if (entity === "character") return characters;
    if (entity === "studio") return studios;
    return locations;
  }, [entity, characters, studios, locations]);

  const byId = useMemo(
    () => new Map(currentList.map((i) => [i.id, i])),
    [currentList]
  );

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currentList;
    return currentList.filter((i) =>
      [i.name, ...i.aliases].join(" ").toLowerCase().includes(q)
    );
  }, [currentList, search]);

  const entityMerges = mergeHistory.filter((m) => m.entityType === entity);
  const meta = ENTITY_META[entity];

  function openManage(item: OrganizeSimpleRefItem) {
    setOpenId(item.id);
    setDraftName(item.name);
    setDraftAliases(item.aliases.join(", "));
    setMergeTargetId("");
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    startTransition(async () => {
      const res = await createReferentialEntity({
        entityType: entity,
        name: newName.trim(),
        aliases: meta.hasAliases
          ? newAliases.split(",").map((a) => a.trim()).filter(Boolean)
          : undefined,
      });
      if (res.success) {
        onNotify("success", `« ${newName.trim()} » créé.`);
        setNewName("");
        setNewAliases("");
        setShowCreate(false);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleSaveRename(item: OrganizeSimpleRefItem) {
    if (!draftName.trim()) return;
    startTransition(async () => {
      const res = await updateReferentialEntity({
        entityType: entity,
        id: item.id,
        name: draftName.trim(),
        aliases: meta.hasAliases
          ? draftAliases.split(",").map((a) => a.trim()).filter(Boolean)
          : undefined,
      });
      if (res.success) {
        onNotify("success", `« ${draftName.trim()} » mis à jour.`);
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleMerge(item: OrganizeSimpleRefItem) {
    const target = byId.get(mergeTargetId);
    if (!target || target.id === item.id) return;
    startTransition(async () => {
      const res = await mergeReferentialEntities(entity, item.id, target.id);
      if (res.success) {
        onNotify(
          "success",
          `« ${item.name} » fusionné dans « ${target.name} » (annulable via Défusionner).`
        );
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleUnmerge(entry: MergeHistoryEntry) {
    startTransition(async () => {
      const res = await unmergeReferentialEntities(entry.id);
      if (res.success) {
        onNotify("success", `« ${entry.sourceName} » défusionné.`);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  function handleArchive(item: OrganizeSimpleRefItem) {
    startTransition(async () => {
      const res = await archiveReferentialEntity(entity, item.id);
      if (res.success) {
        onNotify("success", `« ${item.name} » archivé.`);
        setOpenId(null);
        router.refresh();
      } else {
        onNotify("error", res.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-secondary/60 border border-border/60 rounded-xl gap-1">
          {(
            [
              { id: "character", label: `Personnages (${characters.length})` },
              { id: "studio", label: `Studios (${studios.length})` },
              { id: "location", label: `Lieux (${locations.length})` },
            ] as const
          ).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setEntity(sub.id);
                setSearch("");
                setOpenId(null);
                setShowCreate(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                entity === sub.id
                  ? "bg-background text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {sub.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-sm hover:bg-primary/90"
        >
          {showCreate ? "Fermer" : `+ Ajouter ${meta.singular}`}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-primary/30 bg-card p-4 flex flex-wrap items-center gap-2.5 shadow-sm"
        >
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoComplete="off"
            data-lpignore="true"
            suppressHydrationWarning
            placeholder={meta.placeholder}
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground"
          />
          {meta.hasAliases && (
            <input
              value={newAliases}
              onChange={(e) => setNewAliases(e.target.value)}
              autoComplete="off"
              data-lpignore="true"
              suppressHydrationWarning
              placeholder="Alias séparés par des virgules (optionnel)"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground"
            />
          )}
          <button
            type="submit"
            disabled={isPending || !newName.trim()}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
          >
            Créer
          </button>
        </form>
      )}

      {entityMerges.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1.5 text-xs">
          <p className="font-bold text-amber-700 dark:text-amber-300">
            Fusions récentes ({meta.label})
          </p>
          {entityMerges.slice(0, 4).map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-background/70 px-3 py-1.5"
            >
              <span>
                <strong>{entry.sourceName}</strong> → <strong>{entry.targetName}</strong>
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleUnmerge(entry)}
                className="px-2.5 py-1 rounded bg-amber-500/20 font-semibold"
              >
                Défusionner
              </button>
            </div>
          ))}
        </div>
      )}

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        autoComplete="off"
        data-lpignore="true"
        suppressHydrationWarning
        placeholder={`Filtrer dans ${meta.label.toLowerCase()}…`}
        className="w-full px-3.5 py-2 rounded-xl border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground"
      />

      <div className="space-y-2">
        {visibleItems.map((item) => {
          const isOpen = openId === item.id;
          const mergeTarget = byId.get(mergeTargetId);
          const others = currentList.filter((o) => o.id !== item.id);

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-border/60 bg-card px-4 py-3 space-y-2.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-foreground">
                      {item.name}
                    </span>
                    <span className="text-xs bg-secondary text-secondary-foreground px-2.5 py-0.5 rounded-full">
                      {item.toyCount} jouet{item.toyCount > 1 ? "s" : ""}
                    </span>
                  </div>
                  {item.aliases.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      Alias : {item.aliases.join(", ")}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => (isOpen ? setOpenId(null) : openManage(item))}
                  className="px-3 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-foreground shrink-0"
                >
                  {isOpen ? "Fermer" : "Gérer"}
                </button>
              </div>

              {isOpen && (
                <div className="pt-2.5 border-t border-border/60 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      suppressHydrationWarning
                      className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                    />
                    {meta.hasAliases && (
                      <input
                        value={draftAliases}
                        onChange={(e) => setDraftAliases(e.target.value)}
                        autoComplete="off"
                        data-lpignore="true"
                        suppressHydrationWarning
                        placeholder="Alias séparés par des virgules"
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => handleSaveRename(item)}
                      disabled={isPending || !draftName.trim()}
                      className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
                    >
                      Enregistrer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(item)}
                      disabled={isPending}
                      className="px-3 py-1.5 rounded-xl bg-destructive/15 text-destructive hover:bg-destructive/25 font-semibold"
                    >
                      Archiver
                    </button>
                  </div>

                  {others.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                      <select
                        value={mergeTargetId}
                        onChange={(e) => setMergeTargetId(e.target.value)}
                        suppressHydrationWarning
                        className="flex-1 min-w-[220px] px-3 py-1.5 rounded-xl border border-border bg-background text-foreground"
                      >
                        <option value="">
                          — Fusionner « {item.name} » dans une autre entrée —
                        </option>
                        {others.map((cand) => (
                          <option key={cand.id} value={cand.id}>
                            Garder : {cand.name} ({cand.toyCount})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleMerge(item)}
                        disabled={isPending || !mergeTarget}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold disabled:opacity-50"
                      >
                        Fusionner ({item.toyCount})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {visibleItems.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
            Aucune entrée dans {meta.label.toLowerCase()}.
          </div>
        )}
      </div>
    </div>
  );
}
