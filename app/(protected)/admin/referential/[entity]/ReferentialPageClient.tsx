"use client";

/**
 * app/(protected)/admin/referential/[entity]/ReferentialPageClient.tsx
 *
 * Composant client de la page de gestion d'un référentiel.
 * Affiche la liste/arborescence des entités et permet le CRUD inline.
 */

import React, { useState } from "react";
import type { ReferentialEntityKey } from "@/types/theme";
import { updateReferentialEntity } from "@/app/actions/referential";
import { useReferentialClient, type BaseEntity } from "@/hooks/admin/useReferentialClient";
import { ReferentialHeader } from "@/components/admin/ReferentialHeader";
import { CategoryReclassifyModal } from "@/components/admin/CategoryReclassifyModal";

// =============================================================================
// Types
// =============================================================================



interface ReferentialPageClientProps {
  entityType: ReferentialEntityKey;
  label: string;
  items: unknown[];
  tree: unknown[] | null;
  franchises?: unknown[];
  toyCounts?: Record<string, number>;
}

// =============================================================================
// Composant
// =============================================================================

export default function ReferentialPageClient({
  entityType,
  label,
  items,
  tree,
  franchises,
  toyCounts,
}: ReferentialPageClientProps) {
  const displayTree = (tree as BaseEntity[] | null);
  const [reclassifyTarget, setReclassifyTarget] = useState<BaseEntity | null>(null);

  const {
    isPending,
    startTransition,
    showForm,
    setShowForm,
    editingId,
    setEditingId,
    mergeSource,
    setMergeSource,
    notification,
    searchQuery,
    setSearchQuery,
    notify,
    handleCreate,
    handleArchive,
    handleMerge,
    allItems,
    filteredItems,
  } = useReferentialClient(entityType, items);

  // =============================================================================
  // Rendu
  // =============================================================================

  return (
    <div className="max-w-4xl space-y-6">
      <ReferentialHeader
        label={label}
        allItems={allItems}
        setShowForm={setShowForm}
        isPending={isPending}
        notification={notification}
        mergeSource={mergeSource}
        setMergeSource={setMergeSource}
      />

      {/* Formulaire de création */}
      {showForm && (
        <CreateForm
          entityType={entityType}
          allItems={allItems}
          onSubmit={handleCreate}
          onCancel={() => setShowForm(false)}
          isPending={isPending}
        />
      )}

      {/* Recherche */}
      <input
        type="search"
        placeholder={`Rechercher dans ${label.toLowerCase()}...`}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        autoComplete="off"
        data-lpignore="true"
        suppressHydrationWarning
        className="w-full px-3 py-2 rounded-lg border border-white/20 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
      />

      {/* Liste */}
      <div className="space-y-2">
        {displayTree && !searchQuery ? (
          <TreeList
            nodes={displayTree as BaseEntity[]}
            allItems={allItems}
            entityType={entityType}
            editingId={editingId}
            setEditingId={setEditingId}
            mergeSource={mergeSource}
            setMergeSource={setMergeSource}
            onArchive={handleArchive}
            onMerge={handleMerge}
            isPending={isPending}
            startTransition={startTransition}
            notify={notify}
            toyCounts={toyCounts}
            onReclassify={entityType === "category" ? setReclassifyTarget : undefined}
            indent={0}
          />
        ) : (
          filteredItems.map((item) => (
            <EntityRow
              key={item.id}
              item={item}
              allItems={allItems}
              entityType={entityType}
              editingId={editingId}
              setEditingId={setEditingId}
              mergeSource={mergeSource}
              setMergeSource={setMergeSource}
              onArchive={handleArchive}
              onMerge={handleMerge}
              isPending={isPending}
              startTransition={startTransition}
              notify={notify}
              toyCounts={toyCounts}
              onReclassify={entityType === "category" ? setReclassifyTarget : undefined}
            />
          ))
        )}

        {filteredItems.length === 0 && (
          <p className="text-center text-gray-500 py-8 text-sm">
            {searchQuery ? `Aucun résultat pour "${searchQuery}"` : 'Aucune entrée. Cliquez sur "+ Nouvelle entrée" pour commencer.'}
          </p>
        )}
      </div>

      {entityType === "category" && (
        <CategoryReclassifyModal
          category={reclassifyTarget}
          allCategories={allItems}
          franchises={(franchises as BaseEntity[] | undefined) ?? []}
          toyCount={reclassifyTarget ? (toyCounts?.[reclassifyTarget.id] ?? 0) : 0}
          onClose={() => setReclassifyTarget(null)}
          onSuccess={(msg) => notify("success", msg)}
          onError={(err) => notify("error", err)}
        />
      )}
    </div>
  );
}

// =============================================================================
// Sous-composants
// =============================================================================

function TreeList({
  nodes,
  allItems,
  entityType,
  indent,
  ...rest
}: {
  nodes: BaseEntity[];
  allItems: BaseEntity[];
  entityType: ReferentialEntityKey;
  indent: number;
} & Omit<React.ComponentProps<typeof EntityRow>, "item" | "allItems">) {
  return (
    <>
      {nodes.map((node) => (
        <React.Fragment key={node.id}>
          <div style={{ paddingLeft: `${indent * 24}px` }}>
            <EntityRow item={node} allItems={allItems} entityType={entityType} {...rest} />
          </div>
          {node.children && node.children.length > 0 && (
            <TreeList
              nodes={node.children}
              allItems={allItems}
              entityType={entityType}
              indent={indent + 1}
              {...rest}
            />
          )}
        </React.Fragment>
      ))}
    </>
  );
}

function getParentIdForItem(item: BaseEntity, entityType: ReferentialEntityKey): string {
  switch (entityType) {
    case "category":
      return item.parent_id ?? "";
    case "studio":
      return item.parent_studio_id ?? "";
    case "franchise":
      return item.parent_franchise_id ?? "";
    case "location":
      return item.parent_location_id ?? "";
    default:
      return "";
  }
}

function EntityRow({
  item,
  allItems,
  entityType,
  editingId,
  setEditingId,
  mergeSource,
  setMergeSource,
  onArchive,
  onMerge,
  isPending,
  startTransition,
  notify,
  toyCounts,
  onReclassify,
}: {
  item: BaseEntity;
  allItems: BaseEntity[];
  entityType: ReferentialEntityKey;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  mergeSource: string | null;
  setMergeSource: (id: string | null) => void;
  onArchive: (id: string, name: string) => void;
  onMerge: (id: string, name: string) => void;
  isPending: boolean;
  startTransition: React.TransitionStartFunction;
  notify: (type: "success" | "error", message: string) => void;
  toyCounts?: Record<string, number>;
  onReclassify?: (item: BaseEntity) => void;
}) {
  const toyCount = toyCounts?.[item.id];
  const isEditing   = editingId === item.id;
  const isMergeSrc  = mergeSource === item.id;
  const isMergeDest = mergeSource !== null && mergeSource !== item.id;

  const hasParent = ["category", "studio", "franchise", "location"].includes(entityType);
  const currentParentId = getParentIdForItem(item, entityType);
  const parentItem = currentParentId
    ? allItems.find((i) => i.id === currentParentId)
    : undefined;

  const [editName,        setEditName]        = useState(item.name);
  const [editDescription, setEditDescription] = useState(item.description ?? "");
  const [editAliases,     setEditAliases]     = useState((item.aliases ?? []).join(", "));
  const [editParentId,    setEditParentId]    = useState(currentParentId);
  const [editAccentColor, setEditAccentColor] = useState(
    (item as BaseEntity & { accent_color?: string | null }).accent_color ?? ""
  );
  const [editImageUrl, setEditImageUrl] = useState(
    (item as BaseEntity & { image_url?: string | null }).image_url ?? ""
  );

  async function handleSave() {
    startTransition(async () => {
      const result = await updateReferentialEntity({
        entityType,
        id: item.id,
        name: editName,
        description: editDescription || undefined,
        aliases: editAliases.split(",").map((a) => a.trim()).filter(Boolean),
        ...(hasParent ? { parentId: editParentId || null } : {}),
        ...(entityType === "franchise"
          ? {
              accentColor: editAccentColor.trim() || null,
              imageUrl: editImageUrl.trim() || null,
            }
          : {}),
      });
      if (result.success) {
        notify("success", `"${editName}" mis à jour`);
        setEditingId(null);
      } else {
        notify("error", result.error);
      }
    });
  }

  if (isEditing) {
    return (
      <div className="rounded-lg border border-blue-400/30 bg-blue-500/10 p-4 space-y-3">
        <input
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="w-full px-3 py-1.5 rounded border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          placeholder="Nom"
        />
        <input
          value={editDescription}
          onChange={(e) => setEditDescription(e.target.value)}
          className="w-full px-3 py-1.5 rounded border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          placeholder="Description (optionnel)"
        />
        <input
          value={editAliases}
          onChange={(e) => setEditAliases(e.target.value)}
          className="w-full px-3 py-1.5 rounded border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          placeholder={entityType === "franchise" ? "Alias : Jurassic Park, Jurassic World, JP, JW" : "Aliases (séparés par des virgules)"}
        />
        {hasParent && (
          <select
            value={editParentId}
            onChange={(e) => setEditParentId(e.target.value)}
            className="w-full px-3 py-1.5 rounded border border-white/20 bg-gray-800 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          >
            <option value="">— Pas de parent (racine) —</option>
            {allItems
              .filter((i) => i.active && i.id !== item.id)
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
          </select>
        )}
        {entityType === "franchise" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={editAccentColor}
              onChange={(e) => setEditAccentColor(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              placeholder="Couleur d'accent (#3b82f6)"
            />
            <input
              value={editImageUrl}
              onChange={(e) => setEditImageUrl(e.target.value)}
              className="w-full px-3 py-1.5 rounded border border-white/20 bg-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              placeholder="URL image bannière (optionnel)"
            />
          </div>
        )}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={isPending || !editName.trim()}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-medium transition-all disabled:opacity-50"
          >
            {isPending ? "Enregistrement..." : "Enregistrer"}
          </button>
          <button
            onClick={() => setEditingId(null)}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-gray-300 rounded text-xs transition-all"
          >
            Annuler
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-lg border transition-all ${
        isMergeSrc
          ? "border-amber-400/50 bg-amber-500/10"
          : isMergeDest
          ? "border-dashed border-green-400/30 bg-green-500/5 hover:border-green-400/60 cursor-pointer"
          : item.active
          ? "border-white/10 bg-white/5 hover:bg-white/10"
          : "border-white/5 bg-white/[0.02] opacity-50"
      }`}
      onClick={isMergeDest ? () => onMerge(item.id, item.name) : undefined}
    >
      {/* Info principale */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className={`font-medium text-sm ${item.active ? "text-white" : "text-gray-500 line-through"}`}>
            {item.name}
          </span>
          {typeof toyCount === "number" && (
            <span className="text-xs bg-white/10 text-gray-300 px-2 py-0.5 rounded-full">
              {toyCount} jouet{toyCount > 1 ? "s" : ""}
            </span>
          )}
          {parentItem && (
            <span className="text-xs bg-blue-500/15 text-blue-300 px-2 py-0.5 rounded">
              Parent : {parentItem.name}
            </span>
          )}
          {!item.active && (
            <span className="text-xs bg-gray-500/20 text-gray-400 px-1.5 py-0.5 rounded">Archivé</span>
          )}
          {isMergeSrc && (
            <span className="text-xs bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">Source fusion</span>
          )}
        </div>
        {(item.aliases ?? []).length > 0 && (
          <p className="text-xs text-gray-500 mt-0.5 truncate">
            Aliases : {(item.aliases ?? []).join(", ")}
          </p>
        )}
        {item.description && (
          <p className="text-xs text-gray-500 mt-0.5 truncate">{item.description}</p>
        )}
      </div>

      {/* Slug */}
      <span className="text-xs text-gray-600 font-mono shrink-0 hidden md:block">{item.slug}</span>

      {/* Actions */}
      {!isMergeDest && (
        <div className="flex items-center gap-1 shrink-0">
          {onReclassify && item.active && (
            <button
              onClick={() => onReclassify(item)}
              disabled={isPending}
              title="Déplacer cette catégorie vers Film / Série ou Franchise sur les jouets"
              className="px-2 py-1 text-xs font-medium text-blue-300 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-400/25 rounded transition-all"
            >
              Reclasser
            </button>
          )}
          <button
            onClick={() => setEditingId(item.id)}
            disabled={isPending}
            title="Modifier"
            className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-all text-sm"
          >
            ✏️
          </button>
          <button
            onClick={() => setMergeSource(isMergeSrc ? null : item.id)}
            disabled={isPending}
            title="Fusionner avec..."
            className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-500/10 rounded transition-all text-sm"
          >
            🔀
          </button>
          {item.active ? (
            <button
              onClick={() => onArchive(item.id, item.name)}
              disabled={isPending}
              title="Archiver"
              className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-all text-sm"
            >
              🗄️
            </button>
          ) : (
            <button
              onClick={() => startTransition(async () => {
                const result = await updateReferentialEntity({ entityType, id: item.id, active: true });
                if (result.success) notify("success", `"${item.name}" restauré`);
                else notify("error", result.error);
              })}
              disabled={isPending}
              title="Restaurer"
              className="p-1.5 text-gray-400 hover:text-green-400 hover:bg-green-500/10 rounded transition-all text-sm"
            >
              ♻️
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CreateForm({
  entityType,
  allItems,
  onSubmit,
  onCancel,
  isPending,
}: {
  entityType: ReferentialEntityKey;
  allItems: BaseEntity[];
  onSubmit: (data: { name: string; description: string; aliases: string; parentId: string }) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [name, setName]               = useState("");
  const [description, setDescription] = useState("");
  const [aliases, setAliases]         = useState("");
  const [parentId, setParentId]       = useState("");

  const hasParent = ["category", "studio", "franchise", "location"].includes(entityType);
  const parentItems = allItems.filter((i) => i.active);

  return (
    <div className="rounded-lg border border-green-400/30 bg-green-500/5 p-4 space-y-3">
      <h3 className="text-sm font-semibold text-green-300">Nouvelle entrée</h3>

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nom *"
        className="w-full px-3 py-2 rounded-lg border border-white/20 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/50"
        autoFocus
      />

      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Description (optionnel)"
        className="w-full px-3 py-2 rounded-lg border border-white/20 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/50"
      />

      <input
        value={aliases}
        onChange={(e) => setAliases(e.target.value)}
        placeholder={entityType === "franchise" ? "Alias : Jurassic Park, Jurassic World, JP, JW" : "Aliases séparés par des virgules (ex: Figurines, Figure)"}
        className="w-full px-3 py-2 rounded-lg border border-white/20 bg-white/10 text-white placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-green-500/50"
      />

      {hasParent && (
        <select
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-white/20 bg-gray-800 text-white text-sm focus:outline-none focus:ring-2 focus:ring-green-500/50"
        >
          <option value="">— Pas de parent (racine) —</option>
          {parentItems.map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </select>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => onSubmit({ name, description, aliases, parentId })}
          disabled={isPending || !name.trim()}
          className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium transition-all disabled:opacity-50"
        >
          {isPending ? "Création..." : "Créer"}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-gray-300 rounded-lg text-sm transition-all"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}
