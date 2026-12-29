"use server";

/**
 * app/actions/referential.ts
 *
 * Server Actions CRUD pour la gestion des référentiels (back-office).
 * Toutes les actions requièrent d'être authentifié.
 *
 * Actions disponibles :
 *  - createReferentialEntity : créer une entité dans un référentiel
 *  - updateReferentialEntity : modifier une entité existante
 *  - archiveReferentialEntity : désactiver (soft delete) une entité
 *  - mergeReferentialEntities : fusionner deux entités (dédoublonnage)
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = { from: (table: string) => any; auth: any };
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import type { ReferentialEntityKey } from "@/types/theme";
import { pickByNameOrAlias, searchReferential } from "@/lib/supabase/referential";
import { createSlug } from "@/utils/slugUtils";

// =============================================================================
// Mapping entité → table Supabase
// =============================================================================

const TABLE_MAP: Record<ReferentialEntityKey, string> = {
  category:  "categories_v2",
  studio:    "studios",
  franchise: "franchises",
  character: "characters",
  location:  "locations",
};

const HAS_ALIASES = new Set<ReferentialEntityKey>(["category", "studio", "franchise"]);

const PARENT_ID_FIELD: Record<ReferentialEntityKey, string | null> = {
  category:  "parent_id",
  studio:    "parent_studio_id",
  franchise: "parent_franchise_id",
  character: null, // les personnages n'ont pas de parent direct
  location:  "parent_location_id",
};

// =============================================================================
// Types de retour
// =============================================================================

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

// =============================================================================
// Créer une entité
// =============================================================================

export type CreateEntityInput = {
  entityType: ReferentialEntityKey;
  name: string;
  slug?: string;           // généré automatiquement si absent
  description?: string;
  parentId?: string | null;
  aliases?: string[];
  icon?: string;           // uniquement pour les catégories
  sortOrder?: number;
};

export async function createReferentialEntity(
  input: CreateEntityInput
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  // Écriture admin : le client utilisateur est bloqué par le RLS sur plusieurs référentiels
  const db = createSupabaseAdmin() as unknown as AnySupabase;
  const table = TABLE_MAP[input.entityType];
  const slug = input.slug ?? generateSlug(input.name);

  if (HAS_ALIASES.has(input.entityType)) {
    try {
      const hits = await searchReferential(createSupabaseAdmin(), input.entityType, input.name.trim(), 8);
      const picked = pickByNameOrAlias(hits, input.name);
      const query = input.name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const exact = picked && (
        picked.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === query ||
        (picked.aliases ?? []).some((alias) => alias.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === query) ||
        (picked.matchedAlias && picked.matchedAlias.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() === query)
      );
      if (picked && exact) return { success: true, data: { id: picked.id } };
    } catch {
      // Colonne aliases absente : on crée l'entrée normalement.
    }
  }
  const id = generateId(input.entityType, slug);

  // Construction du payload selon le type d'entité
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload: Record<string, any> = {
    id,
    name: input.name.trim(),
    slug,
    active: true,
  };

  if (HAS_ALIASES.has(input.entityType)) {
    payload.aliases = input.aliases ?? [];
  }

  if (input.description) payload.description = input.description;

  // Champ parent
  const parentField = PARENT_ID_FIELD[input.entityType];
  if (parentField && input.parentId !== undefined) {
    payload[parentField] = input.parentId;
  }

  // Champs spécifiques
  if (input.entityType === "category") {
    payload.icon       = input.icon ?? null;
    payload.sort_order = input.sortOrder ?? 0;
    // Calculer le level depuis le parent
    if (input.parentId) {
      const { data: parent } = await createSupabaseAdmin()
        .from("categories_v2")
        .select("level")
        .eq("id", input.parentId)
        .single();
      payload.level = (parent?.level ?? 0) + 1;
    } else {
      payload.level = 0;
    }
  }

  const { error } = await db.from(table).insert(payload);
  if (error) {
    if (error.code === "23505") {
      const { data: existing } = await db
        .from(table)
        .select("id, active")
        .eq("slug", slug)
        .maybeSingle();
      if (existing?.id) {
        if (!existing.active) {
          const revivePayload: Record<string, unknown> = {
            active: true,
            name: input.name.trim(),
          };
          if (parentField && input.parentId !== undefined) {
            revivePayload[parentField] = input.parentId;
          }
          await db.from(table).update(revivePayload).eq("id", existing.id);
        }
        return { success: true, data: { id: existing.id } };
      }
      return { success: false, error: `Une entrée avec ce slug existe déjà (${slug})` };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/admin/referential", "layout");
  return { success: true, data: { id } };
}

// =============================================================================
// Modifier une entité
// =============================================================================

export type UpdateEntityInput = {
  entityType: ReferentialEntityKey;
  id: string;
  name?: string;
  description?: string;
  parentId?: string | null;
  aliases?: string[];
  icon?: string;
  sortOrder?: number;
  active?: boolean;
  accentColor?: string | null;
  imageUrl?: string | null;
};

export async function updateReferentialEntity(
  input: UpdateEntityInput
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const db = createSupabaseAdmin() as unknown as AnySupabase;
  const table = TABLE_MAP[input.entityType];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const payload: Record<string, any> = {};

  if (input.name !== undefined)        payload.name        = input.name.trim();
  if (input.description !== undefined) payload.description = input.description;
  if (input.aliases !== undefined)     payload.aliases     = input.aliases;
  if (input.active !== undefined)      payload.active      = input.active;
  if (input.icon !== undefined && input.entityType === "category") payload.icon = input.icon;
  if (input.sortOrder !== undefined && input.entityType === "category") payload.sort_order = input.sortOrder;
  if (input.entityType === "franchise") {
    if (input.accentColor !== undefined) payload.accent_color = input.accentColor;
    if (input.imageUrl !== undefined)    payload.image_url    = input.imageUrl;
  }

  const parentField = PARENT_ID_FIELD[input.entityType];
  if (parentField && input.parentId !== undefined) {
    payload[parentField] = input.parentId;
  }

  if (Object.keys(payload).length === 0) {
    return { success: false, error: "Aucun champ à modifier" };
  }

  const { error } = await db.from(table).update(payload).eq("id", input.id);
  if (error) {
    if (
      input.entityType === "franchise" &&
      /accent_color|image_url/i.test(error.message || "")
    ) {
      delete payload.accent_color;
      delete payload.image_url;
      if (Object.keys(payload).length === 0) {
        return {
          success: false,
          error: "Colonnes accent_color / image_url absentes en base (exécutez scripts/migrations/universe_customization.sql)",
        };
      }
      const retry = await db.from(table).update(payload).eq("id", input.id);
      if (retry.error) return { success: false, error: retry.error.message };
    } else {
      return { success: false, error: error.message };
    }
  }

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  return { success: true, data: undefined };
}

// =============================================================================
// Archiver (soft delete)
// =============================================================================

export async function archiveReferentialEntity(
  entityType: ReferentialEntityKey,
  id: string
): Promise<ActionResult> {
  return updateReferentialEntity({ entityType, id, active: false });
}

export async function restoreReferentialEntity(
  entityType: ReferentialEntityKey,
  id: string
): Promise<ActionResult> {
  return updateReferentialEntity({ entityType, id, active: true });
}

// =============================================================================
// Fusionner deux entités (dédoublonnage)
// =============================================================================

/**
 * Fusionne `sourceId` dans `targetId` :
 * - Tous les jouets qui référencent `sourceId` sont mis à jour pour référencer `targetId`
 * - `sourceId` est archivé (active = false)
 * - Les aliases de `sourceId` sont ajoutés à `targetId`
 */
export async function mergeReferentialEntities(
  entityType: ReferentialEntityKey,
  sourceId: string,
  targetId: string
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  if (sourceId === targetId) {
    return { success: false, error: "Source et cible identiques" };
  }

  const idsField = `${entityType === "category" ? "category" : entityType}_ids` as
    | "category_ids" | "studio_ids" | "franchise_ids" | "character_ids" | "location_ids";

  // 1. Récupérer tous les jouets de l'utilisateur qui ont sourceId
  const { data: toys, error: toysError } = await supabase
    .from("toys")
    .select(`id, ${idsField}`)
    .eq("user_id", user.id)
    .contains(idsField, [sourceId]);

  if (toysError) return { success: false, error: toysError.message };

  const migratedToyIds: string[] = [];
  const hadTargetBeforeToyIds: string[] = [];

  // 2. Remplacer sourceId par targetId dans chaque jouet
  for (const toy of (toys ?? [])) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const currentIds: string[] = (toy as any)[idsField] ?? [];
    if (currentIds.includes(targetId)) {
      hadTargetBeforeToyIds.push(toy.id);
    }
    migratedToyIds.push(toy.id);

    const newIds = currentIds.map((id: string) => (id === sourceId ? targetId : id));
    const uniqueIds = Array.from(new Set(newIds));

    const { error: updateError } = await supabase
      .from("toys")
      .update({ [idsField]: uniqueIds })
      .eq("id", toy.id)
      .eq("user_id", user.id);

    if (updateError) return { success: false, error: updateError.message };
  }

  // 3. Récupérer les noms et aliases pour tracer et mettre à jour la cible
  const table = TABLE_MAP[entityType];
  const db = createSupabaseAdmin() as unknown as AnySupabase;
  const [{ data: source }, { data: target }] = await Promise.all([
    db.from(table).select("name, aliases").eq("id", sourceId).single(),
    db.from(table).select("name, aliases").eq("id", targetId).single(),
  ]);

  if (source) {
    const existingAliases: string[] = target?.aliases ?? [];
    const sourceAliases: string[]   = source.aliases ?? [];
    const newAliases = Array.from(new Set([
      ...existingAliases,
      ...sourceAliases,
      source.name,
    ]));

    await db.from(table).update({ aliases: newAliases }).eq("id", targetId);
  }

  // 4. Archiver la source
  await db.from(table).update({ active: false }).eq("id", sourceId);

  // 5. Enregistrer dans l'historique utilisateur pour permettre Défusionner
  const prevHistory = Array.isArray(user.user_metadata?.referential_merge_history)
    ? (user.user_metadata.referential_merge_history as Record<string, unknown>[])
    : [];
  const nextEntry = {
    id: `merge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    entityType,
    sourceId,
    sourceName: (source?.name as string | undefined) ?? sourceId,
    targetId,
    targetName: (target?.name as string | undefined) ?? targetId,
    migratedToyIds,
    hadTargetBeforeToyIds,
    createdAt: new Date().toISOString(),
  };
  await supabase.auth.updateUser({
    data: { referential_merge_history: [nextEntry, ...prevHistory].slice(0, 25) },
  });

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");
  return { success: true, data: undefined };
}

// =============================================================================
// Défusionner une fusion récente (restaure source + jouets d'origine)
// =============================================================================

export async function unmergeReferentialEntities(
  mergeId: string
): Promise<ActionResult<{ restoredCount: number; sourceName: string }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  type StoredMergeEntry = {
    id: string;
    entityType: ReferentialEntityKey;
    sourceId: string;
    sourceName: string;
    targetId: string;
    targetName: string;
    migratedToyIds: string[];
    hadTargetBeforeToyIds: string[];
    createdAt: string;
  };

  const history = Array.isArray(user.user_metadata?.referential_merge_history)
    ? (user.user_metadata.referential_merge_history as StoredMergeEntry[])
    : [];
  const entry = history.find((item) => item.id === mergeId);
  if (!entry) {
    return { success: false, error: "Fusion introuvable dans l'historique" };
  }

  const idsField = `${entry.entityType === "category" ? "category" : entry.entityType}_ids` as
    | "category_ids"
    | "studio_ids"
    | "franchise_ids"
    | "character_ids"
    | "location_ids";

  const hadTargetSet = new Set(entry.hadTargetBeforeToyIds ?? []);
  const migratedSet = new Set(entry.migratedToyIds ?? []);

  if (migratedSet.size > 0) {
    const { data: toys, error: fetchError } = await supabase
      .from("toys")
      .select(`id, ${idsField}`)
      .eq("user_id", user.id)
      .in("id", Array.from(migratedSet));

    if (fetchError) return { success: false, error: fetchError.message };

    for (const toy of toys ?? []) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const currentIds: string[] = (toy as any)[idsField] ?? [];
      const nextIds = currentIds.filter(
        (id) => id !== entry.targetId || hadTargetSet.has(toy.id)
      );
      if (!nextIds.includes(entry.sourceId)) {
        nextIds.push(entry.sourceId);
      }
      const { error: updateErr } = await supabase
        .from("toys")
        .update({ [idsField]: nextIds })
        .eq("id", toy.id)
        .eq("user_id", user.id);

      if (updateErr) return { success: false, error: updateErr.message };
    }
  }

  const table = TABLE_MAP[entry.entityType];
  const db = createSupabaseAdmin() as unknown as AnySupabase;

  await db.from(table).update({ active: true }).eq("id", entry.sourceId);

  if (HAS_ALIASES.has(entry.entityType)) {
    const { data: target } = await db
      .from(table)
      .select("aliases")
      .eq("id", entry.targetId)
      .maybeSingle();
    if (target?.aliases) {
      const cleaned = (target.aliases as string[]).filter(
        (a) => a.toLowerCase() !== entry.sourceName.toLowerCase()
      );
      await db.from(table).update({ aliases: cleaned }).eq("id", entry.targetId);
    }
  }

  await supabase.auth.updateUser({
    data: {
      referential_merge_history: history.filter((item) => item.id !== mergeId),
    },
  });

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");

  return {
    success: true,
    data: {
      restoredCount: migratedSet.size,
      sourceName: entry.sourceName,
    },
  };
}

// =============================================================================
// Séparation manuelle (défusionner d'anciennes fusions ou trier des jouets)
// =============================================================================

export async function getToysForFranchiseSplit(
  franchiseId: string
): Promise<ActionResult<Array<{ id: string; nom: string; themeName: string }>>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const [{ data: toys, error: toysError }, { data: themes }] = await Promise.all([
    supabase
      .from("toys")
      .select("id, nom, theme_id")
      .eq("user_id", user.id)
      .contains("franchise_ids", [franchiseId])
      .order("nom", { ascending: true }),
    supabase.from("themes").select("id, name").eq("user_id", user.id),
  ]);

  if (toysError) return { success: false, error: toysError.message };
  const themeMap = new Map((themes ?? []).map((t) => [t.id, t.name]));

  return {
    success: true,
    data: (toys ?? []).map((t) => ({
      id: t.id,
      nom: t.nom,
      themeName: themeMap.get(t.theme_id) ?? "",
    })),
  };
}

export type SplitFranchiseToysInput = {
  sourceFranchiseId: string;
  toyIds: string[];
  newFranchiseName: string;
  parentFranchiseId?: string | null;
  removeSourceFranchise?: boolean;
};

export async function splitFranchiseToys(
  input: SplitFranchiseToysInput
): Promise<ActionResult<{ updatedCount: number; franchiseId: string }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const cleanName = input.newFranchiseName.trim();
  if (!cleanName) return { success: false, error: "Nom requis" };
  if (input.toyIds.length === 0) {
    return { success: false, error: "Sélectionnez au moins un jouet" };
  }

  const created = await createReferentialEntity({
    entityType: "franchise",
    name: cleanName,
    parentId: input.parentFranchiseId ?? null,
  });
  if (!created.success) return { success: false, error: created.error };
  const targetId = created.data.id;

  await updateReferentialEntity({
    entityType: "franchise",
    id: targetId,
    active: true,
    parentId: input.parentFranchiseId ?? null,
  });

  const { data: toys, error: fetchError } = await supabase
    .from("toys")
    .select("id, franchise_ids")
    .eq("user_id", user.id)
    .in("id", input.toyIds);

  if (fetchError) return { success: false, error: fetchError.message };

  const removeSource = input.removeSourceFranchise !== false;
  for (const toy of toys ?? []) {
    const current = toy.franchise_ids ?? [];
    const next = removeSource
      ? current.filter((id) => id !== input.sourceFranchiseId)
      : [...current];
    if (!next.includes(targetId)) next.push(targetId);

    const { error: updateErr } = await supabase
      .from("toys")
      .update({ franchise_ids: next })
      .eq("id", toy.id)
      .eq("user_id", user.id);

    if (updateErr) return { success: false, error: updateErr.message };
  }

  // Retirer cet alias de la source s'il était présent
  const adminDb = createSupabaseAdmin() as unknown as AnySupabase;
  const { data: sourceRow } = await adminDb
    .from("franchises")
    .select("aliases")
    .eq("id", input.sourceFranchiseId)
    .maybeSingle();
  if (sourceRow?.aliases) {
    const cleaned = (sourceRow.aliases as string[]).filter(
      (a) => a.toLowerCase() !== cleanName.toLowerCase()
    );
    await adminDb
      .from("franchises")
      .update({ aliases: cleaned })
      .eq("id", input.sourceFranchiseId);
  }

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");

  return {
    success: true,
    data: { updatedCount: (toys ?? []).length, franchiseId: targetId },
  };
}

// =============================================================================
// Reclassement en masse d'une sous-catégorie (ex: film -> series ou franchise)
// =============================================================================

export type ReclassifyCategoryInput = {
  sourceCategoryId: string;
  setSeries?: string | null;
  preserveExistingSeries?: boolean;
  franchiseAction?: "none" | "existing" | "create";
  existingFranchiseId?: string | null;
  newFranchiseName?: string | null;
  newFranchiseParentId?: string | null;
  categoryCleanup: "remove" | "replace" | "keep";
  replacementCategoryId?: string | null;
  archiveSourceCategory?: boolean;
};

export async function reclassifyCategoryToToys(
  input: ReclassifyCategoryInput
): Promise<ActionResult<{ updatedCount: number; franchiseId: string | null }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  let resolvedFranchiseId: string | null = null;

  if (input.franchiseAction === "existing" && input.existingFranchiseId) {
    resolvedFranchiseId = input.existingFranchiseId;
  } else if (input.franchiseAction === "create" && input.newFranchiseName?.trim()) {
    const created = await createReferentialEntity({
      entityType: "franchise",
      name: input.newFranchiseName.trim(),
      parentId: input.newFranchiseParentId ?? null,
    });
    if (!created.success) return { success: false, error: created.error };
    resolvedFranchiseId = created.data.id;
    await updateReferentialEntity({
      entityType: "franchise",
      id: resolvedFranchiseId,
      active: true,
      parentId: input.newFranchiseParentId ?? null,
    });
  }

  const userDb = supabase as unknown as AnySupabase;
  const { data: matchingToys, error: fetchError } = await userDb
    .from("toys")
    .select("id, category_ids, franchise_ids, custom_fields_values")
    .eq("user_id", user.id)
    .contains("category_ids", [input.sourceCategoryId]);

  if (fetchError) return { success: false, error: fetchError.message };

  const toys = (matchingToys ?? []) as {
    id: string;
    category_ids: string[] | null;
    franchise_ids: string[] | null;
    custom_fields_values: Record<string, unknown> | null;
  }[];

  const trimmedSeries = input.setSeries?.trim() || "";
  const updates = toys.map(async (toy) => {
    const currentCats = toy.category_ids ?? [];
    let nextCats = currentCats;

    if (input.categoryCleanup === "remove") {
      nextCats = currentCats.filter((id) => id !== input.sourceCategoryId);
    } else if (
      input.categoryCleanup === "replace" &&
      input.replacementCategoryId
    ) {
      nextCats = Array.from(
        new Set(
          currentCats.map((id) =>
            id === input.sourceCategoryId ? input.replacementCategoryId! : id
          )
        )
      );
    }

    const currentFranchises = toy.franchise_ids ?? [];
    const nextFranchises =
      resolvedFranchiseId && !currentFranchises.includes(resolvedFranchiseId)
        ? [...currentFranchises, resolvedFranchiseId]
        : currentFranchises;

    const currentCustom = { ...(toy.custom_fields_values ?? {}) };
    const existingSeries =
      typeof currentCustom.series === "string" ? currentCustom.series.trim() : "";

    if (trimmedSeries && (!input.preserveExistingSeries || !existingSeries)) {
      currentCustom.series = trimmedSeries;
    }

    const { error: updateErr } = await userDb
      .from("toys")
      .update({
        category_ids: nextCats,
        franchise_ids: nextFranchises,
        custom_fields_values: currentCustom,
      })
      .eq("id", toy.id)
      .eq("user_id", user.id);

    if (updateErr) throw new Error(updateErr.message);
  });

  try {
    await Promise.all(updates);
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erreur lors de la mise à jour des jouets",
    };
  }

  if (input.archiveSourceCategory && input.categoryCleanup !== "keep") {
    const db = createSupabaseAdmin() as unknown as AnySupabase;
    await db
      .from("categories_v2")
      .update({ active: false })
      .eq("id", input.sourceCategoryId);
  }

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/admin/referential/category");
  revalidatePath("/admin/referential/franchise");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");
  revalidatePath("/film", "layout");

  return {
    success: true,
    data: { updatedCount: toys.length, franchiseId: resolvedFranchiseId },
  };
}

// =============================================================================
// Mise à jour / conversion en masse d'un Film / Série (`custom_fields_values.series`)
// =============================================================================

export type UpdateSeriesInput = {
  sourceSlug: string;
  newSeriesName?: string | null;
  clearSeries?: boolean;
  assignFranchiseName?: string | null;
  assignFranchiseParentId?: string | null;
};

export async function updateSeriesInToys(
  input: UpdateSeriesInput
): Promise<ActionResult<{ updatedCount: number; franchiseId: string | null }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  let resolvedFranchiseId: string | null = null;
  if (input.assignFranchiseName?.trim()) {
    const created = await createReferentialEntity({
      entityType: "franchise",
      name: input.assignFranchiseName.trim(),
      parentId: input.assignFranchiseParentId ?? null,
    });
    if (!created.success) return { success: false, error: created.error };
    resolvedFranchiseId = created.data.id;
    if (input.assignFranchiseParentId) {
      await updateReferentialEntity({
        entityType: "franchise",
        id: resolvedFranchiseId,
        parentId: input.assignFranchiseParentId,
      });
    }
  }

  const userDb = supabase as unknown as AnySupabase;
  const { data: allToys, error: fetchError } = await userDb
    .from("toys")
    .select("id, franchise_ids, custom_fields_values")
    .eq("user_id", user.id);

  if (fetchError) return { success: false, error: fetchError.message };

  const matching = (
    (allToys ?? []) as {
      id: string;
      franchise_ids: string[] | null;
      custom_fields_values: Record<string, unknown> | null;
    }[]
  ).filter((toy) => {
    const raw =
      typeof toy.custom_fields_values?.series === "string"
        ? toy.custom_fields_values.series.trim()
        : "";
    return raw ? createSlug(raw) === input.sourceSlug : false;
  });

  const nextName = input.newSeriesName?.trim() || "";
  try {
    await Promise.all(
      matching.map(async (toy) => {
        const nextCustom = { ...(toy.custom_fields_values ?? {}) };
        if (input.clearSeries) {
          delete nextCustom.series;
        } else if (nextName) {
          nextCustom.series = nextName;
        }

        const currentFranchises = toy.franchise_ids ?? [];
        const nextFranchises =
          resolvedFranchiseId && !currentFranchises.includes(resolvedFranchiseId)
            ? [...currentFranchises, resolvedFranchiseId]
            : currentFranchises;

        const { error: updateErr } = await userDb
          .from("toys")
          .update({
            franchise_ids: nextFranchises,
            custom_fields_values: nextCustom,
          })
          .eq("id", toy.id)
          .eq("user_id", user.id);

        if (updateErr) throw new Error(updateErr.message);
      })
    );
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Erreur lors de la mise à jour",
    };
  }

  const customSeries = Array.isArray(user.user_metadata?.custom_series_names)
    ? (user.user_metadata.custom_series_names as string[])
    : [];
  const filteredSeries = customSeries.filter(
    (name) => createSlug(name) !== input.sourceSlug
  );
  if (!input.clearSeries && nextName) {
    if (!filteredSeries.some((s) => createSlug(s) === createSlug(nextName))) {
      filteredSeries.push(nextName);
    }
  }
  if (filteredSeries.length !== customSeries.length || (!input.clearSeries && nextName && customSeries.some((s) => createSlug(s) === input.sourceSlug))) {
    await supabase.auth.updateUser({
      data: { custom_series_names: filteredSeries },
    });
  }

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");
  revalidatePath("/film", "layout");

  return {
    success: true,
    data: { updatedCount: matching.length, franchiseId: resolvedFranchiseId },
  };
}

export async function createCustomSeries(
  name: string
): Promise<ActionResult<{ name: string; slug: string }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const cleanName = name.trim();
  const slug = createSlug(cleanName);
  if (!cleanName || !slug) {
    return { success: false, error: "Nom de film / série invalide" };
  }

  const prev = Array.isArray(user.user_metadata?.custom_series_names)
    ? (user.user_metadata.custom_series_names as string[])
    : [];
  if (!prev.some((s) => createSlug(s) === slug)) {
    const { error } = await supabase.auth.updateUser({
      data: { custom_series_names: [...prev, cleanName] },
    });
    if (error) return { success: false, error: error.message };
  }

  revalidatePath("/organiser");
  revalidatePath("/admin/referential", "layout");
  revalidatePath("/home");
  return { success: true, data: { name: cleanName, slug } };
}

export async function removeCustomSeries(
  slug: string
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const prev = Array.isArray(user.user_metadata?.custom_series_names)
    ? (user.user_metadata.custom_series_names as string[])
    : [];
  const next = prev.filter((s) => createSlug(s) !== slug);
  if (next.length !== prev.length) {
    const { error } = await supabase.auth.updateUser({
      data: { custom_series_names: next },
    });
    if (error) return { success: false, error: error.message };
  }

  revalidatePath("/organiser");
  revalidatePath("/admin/referential", "layout");
  return { success: true, data: undefined };
}

// =============================================================================
// Rétablir un Film ou une Franchise vers Format / Type (sous-catégorie)
// =============================================================================

export type RestoreToCategoryInput = {
  sourceType: "series" | "franchise";
  sourceSlug?: string;
  sourceFranchiseId?: string;
  categoryName: string;
  parentCategoryId?: string | null;
  clearSource?: boolean;
};

export async function restoreToCategoryInToys(
  input: RestoreToCategoryInput
): Promise<ActionResult<{ updatedCount: number; categoryId: string }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const cleanName = input.categoryName.trim();
  if (!cleanName) return { success: false, error: "Nom de catégorie requis" };

  const slug = createSlug(cleanName);
  const adminDb = createSupabaseAdmin() as unknown as AnySupabase;

  const userDb = supabase as unknown as AnySupabase;
  let query = userDb
    .from("toys")
    .select("id, category_ids, franchise_ids, custom_fields_values")
    .eq("user_id", user.id);

  if (input.sourceType === "franchise" && input.sourceFranchiseId) {
    query = query.contains("franchise_ids", [input.sourceFranchiseId]);
  }

  const { data: candidateToys, error: fetchError } = await query;
  if (fetchError) return { success: false, error: fetchError.message };

  const matching = (
    (candidateToys ?? []) as {
      id: string;
      category_ids: string[] | null;
      franchise_ids: string[] | null;
      custom_fields_values: Record<string, unknown> | null;
    }[]
  ).filter((toy) => {
    if (input.sourceType === "franchise") return true;
    const raw =
      typeof toy.custom_fields_values?.series === "string"
        ? toy.custom_fields_values.series.trim()
        : "";
    return raw && input.sourceSlug ? createSlug(raw) === input.sourceSlug : false;
  });

  // Si aucun parent explicite n'a été choisi, déduire la catégorie racine la plus fréquente des jouets
  let inferredRootId: string | null = null;
  if (!input.parentCategoryId) {
    const rootFreq = new Map<string, number>();
    for (const toy of matching) {
      const rootId = toy.category_ids?.[0];
      if (rootId) rootFreq.set(rootId, (rootFreq.get(rootId) ?? 0) + 1);
    }
    const topRoot = Array.from(rootFreq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (topRoot) inferredRootId = topRoot;
  }

  const { data: existingCat } = await adminDb
    .from("categories_v2")
    .select("id, parent_id, level")
    .eq("slug", slug)
    .maybeSingle();

  let resolvedCategoryId: string;
  let effectiveParentId: string | null = input.parentCategoryId || null;

  if (existingCat?.id) {
    resolvedCategoryId = existingCat.id as string;
    const candidateParent =
      effectiveParentId ??
      (existingCat.parent_id as string | null) ??
      (inferredRootId && inferredRootId !== resolvedCategoryId ? inferredRootId : null);
    effectiveParentId = candidateParent;

    let targetLevel = existingCat.level ?? 0;
    if (effectiveParentId) {
      const { data: pRow } = await adminDb
        .from("categories_v2")
        .select("level")
        .eq("id", effectiveParentId)
        .maybeSingle();
      targetLevel = ((pRow?.level as number | undefined) ?? 0) + 1;
    }

    await adminDb
      .from("categories_v2")
      .update({
        active: true,
        name: cleanName,
        parent_id: candidateParent,
        level: targetLevel,
      })
      .eq("id", resolvedCategoryId);
  } else {
    const parentToUse = effectiveParentId ?? inferredRootId;
    effectiveParentId = parentToUse;
    const created = await createReferentialEntity({
      entityType: "category",
      name: cleanName,
      parentId: parentToUse,
    });
    if (!created.success) return { success: false, error: created.error };
    resolvedCategoryId = created.data.id;
  }

  const clearSource = input.clearSource !== false;

  try {
    await Promise.all(
      matching.map(async (toy) => {
        const currentCats = (toy.category_ids ?? []).filter(Boolean);
        let nextCats = currentCats;
        if (!currentCats.includes(resolvedCategoryId)) {
          if (currentCats.length === 0 && effectiveParentId) {
            nextCats = [effectiveParentId, resolvedCategoryId];
          } else {
            nextCats = [...currentCats, resolvedCategoryId];
          }
        }

        const currentFranchises = toy.franchise_ids ?? [];
        const nextFranchises =
          clearSource && input.sourceType === "franchise" && input.sourceFranchiseId
            ? currentFranchises.filter((id) => id !== input.sourceFranchiseId)
            : currentFranchises;

        const nextCustom = { ...(toy.custom_fields_values ?? {}) };
        if (clearSource && input.sourceType === "series") {
          delete nextCustom.series;
        }

        const { error: updateErr } = await userDb
          .from("toys")
          .update({
            category_ids: nextCats,
            franchise_ids: nextFranchises,
            custom_fields_values: nextCustom,
          })
          .eq("id", toy.id)
          .eq("user_id", user.id);

        if (updateErr) throw new Error(updateErr.message);
      })
    );
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Erreur lors de la restauration",
    };
  }

  if (clearSource && input.sourceType === "franchise" && input.sourceFranchiseId) {
    await adminDb
      .from("franchises")
      .update({ active: false })
      .eq("id", input.sourceFranchiseId);
  }

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");
  revalidatePath("/film", "layout");

  return {
    success: true,
    data: { updatedCount: matching.length, categoryId: resolvedCategoryId },
  };
}

// =============================================================================
// Convertir une Franchise / Univers en Film / Série (ex: Cars -> Pixar + film Cars)
// =============================================================================

export type ConvertFranchiseToSeriesInput = {
  sourceFranchiseId: string;
  seriesName: string;
  targetUniverseId?: string | null;
};

export async function convertFranchiseToSeries(
  input: ConvertFranchiseToSeriesInput
): Promise<ActionResult<{ updatedCount: number }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  const cleanSeries = input.seriesName.trim();
  if (!cleanSeries) return { success: false, error: "Nom du film requis" };

  const userDb = supabase as unknown as AnySupabase;
  const { data: matchingToys, error: fetchError } = await userDb
    .from("toys")
    .select("id, franchise_ids, custom_fields_values")
    .eq("user_id", user.id)
    .contains("franchise_ids", [input.sourceFranchiseId]);

  if (fetchError) return { success: false, error: fetchError.message };

  const toys = (matchingToys ?? []) as {
    id: string;
    franchise_ids: string[] | null;
    custom_fields_values: Record<string, unknown> | null;
  }[];

  try {
    await Promise.all(
      toys.map(async (toy) => {
        const currentFranchises = (toy.franchise_ids ?? []).filter(
          (id) => id !== input.sourceFranchiseId
        );
        if (
          input.targetUniverseId &&
          !currentFranchises.includes(input.targetUniverseId)
        ) {
          currentFranchises.push(input.targetUniverseId);
        }

        const nextCustom = {
          ...(toy.custom_fields_values ?? {}),
          series: cleanSeries,
        };

        const { error: updateErr } = await userDb
          .from("toys")
          .update({
            franchise_ids: currentFranchises,
            custom_fields_values: nextCustom,
          })
          .eq("id", toy.id)
          .eq("user_id", user.id);

        if (updateErr) throw new Error(updateErr.message);
      })
    );
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Erreur lors de la conversion",
    };
  }

  const adminDb = createSupabaseAdmin() as unknown as AnySupabase;
  await adminDb
    .from("franchises")
    .update({ active: false })
    .eq("id", input.sourceFranchiseId);

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");
  revalidatePath("/film", "layout");

  return { success: true, data: { updatedCount: toys.length } };
}

// =============================================================================
// Édition en masse des jouets dans /organiser (franchise unique, film, personnages)
// =============================================================================

export type BatchUpdateToysInput = {
  toyIds: string[];
  franchiseMode?: "keep" | "replace" | "add" | "clear";
  franchiseIds?: string[];
  seriesMode?: "keep" | "set" | "clear";
  seriesName?: string | null;
  characterMode?: "keep" | "add" | "replace" | "clear";
  characterIds?: string[];
  studioMode?: "keep" | "set" | "clear";
  studioIds?: string[];
  locationMode?: "keep" | "set" | "clear";
  locationIds?: string[];
};

export async function batchUpdateToysInOrganize(
  input: BatchUpdateToysInput
): Promise<ActionResult<{ updatedCount: number }>> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  if (!input.toyIds || input.toyIds.length === 0) {
    return { success: false, error: "Aucun jouet sélectionné" };
  }

  const [
    resolvedFranchises,
    resolvedCharacters,
    resolvedStudios,
    resolvedLocations,
  ] = await Promise.all([
    input.franchiseMode === "replace" || input.franchiseMode === "add"
      ? materializeIds("franchise", input.franchiseIds)
      : Promise.resolve([]),
    input.characterMode === "add" || input.characterMode === "replace"
      ? materializeIds("character", input.characterIds)
      : Promise.resolve([]),
    input.studioMode === "set"
      ? materializeIds("studio", input.studioIds)
      : Promise.resolve([]),
    input.locationMode === "set"
      ? materializeIds("location", input.locationIds)
      : Promise.resolve([]),
  ]);

  const userDb = supabase as unknown as AnySupabase;
  const { data: matchingToys, error: fetchError } = await userDb
    .from("toys")
    .select(
      "id, franchise_ids, character_ids, studio_ids, location_ids, custom_fields_values"
    )
    .eq("user_id", user.id)
    .in("id", input.toyIds);

  if (fetchError) return { success: false, error: fetchError.message };

  const toys = (matchingToys ?? []) as {
    id: string;
    franchise_ids: string[] | null;
    character_ids: string[] | null;
    studio_ids: string[] | null;
    location_ids: string[] | null;
    custom_fields_values: Record<string, unknown> | null;
  }[];

  const cleanSeries = input.seriesName?.trim() || "";

  try {
    await Promise.all(
      toys.map(async (toy) => {
        let nextFranchises = toy.franchise_ids ?? [];
        if (input.franchiseMode === "replace") {
          nextFranchises = Array.from(new Set(resolvedFranchises));
        } else if (input.franchiseMode === "add") {
          nextFranchises = Array.from(
            new Set([...nextFranchises, ...resolvedFranchises])
          );
        } else if (input.franchiseMode === "clear") {
          nextFranchises = [];
        }

        let nextCharacters = toy.character_ids ?? [];
        if (input.characterMode === "replace") {
          nextCharacters = Array.from(new Set(resolvedCharacters));
        } else if (input.characterMode === "add") {
          nextCharacters = Array.from(
            new Set([...nextCharacters, ...resolvedCharacters])
          );
        } else if (input.characterMode === "clear") {
          nextCharacters = [];
        }

        let nextStudios = toy.studio_ids ?? [];
        if (input.studioMode === "set") {
          nextStudios = Array.from(new Set(resolvedStudios));
        } else if (input.studioMode === "clear") {
          nextStudios = [];
        }

        let nextLocations = toy.location_ids ?? [];
        if (input.locationMode === "set") {
          nextLocations = Array.from(new Set(resolvedLocations));
        } else if (input.locationMode === "clear") {
          nextLocations = [];
        }

        const nextCustom = { ...(toy.custom_fields_values ?? {}) };
        if (input.seriesMode === "set" && cleanSeries) {
          nextCustom.series = cleanSeries;
        } else if (input.seriesMode === "clear") {
          delete nextCustom.series;
        }

        const { error: updateErr } = await userDb
          .from("toys")
          .update({
            franchise_ids: nextFranchises,
            character_ids: nextCharacters,
            studio_ids: nextStudios,
            location_ids: nextLocations,
            custom_fields_values: nextCustom,
          })
          .eq("id", toy.id)
          .eq("user_id", user.id);

        if (updateErr) throw new Error(updateErr.message);
      })
    );
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "Erreur lors de la mise à jour",
    };
  }

  revalidatePath("/admin/referential", "layout");
  revalidatePath("/organiser");
  revalidatePath("/home");
  revalidatePath("/univers", "layout");
  revalidatePath("/film", "layout");

  return { success: true, data: { updatedCount: toys.length } };
}

// =============================================================================
// Migration : appliquer une suggestion confirmée
// =============================================================================

export type MigrationDecision = {
  toyId: string;
  category_ids: string[];
  studio_ids: string[];
  franchise_ids: string[];
  character_ids: string[];
  location_ids: string[];
  // Métadonnées déduites par l'IA (optionnelles)
  numero?: string | null;
  nb_pieces?: number | null;
  release_date?: number | null;
  gift_occasion?: string | null;
  gift_year?: number | null;
  taille?: string | null;
};

export async function applyMigrationDecisions(
  input: MigrationDecision
): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { success: false, error: "Non authentifié" };

  if (!input.category_ids || input.category_ids.length === 0) {
    return { success: false, error: "La catégorie est requise pour valider la migration" };
  }

  // Les sélections « Créer … » anciennes portaient un id `new:Nom` jamais inséré en base
  const category_ids = await materializeIds("category", input.category_ids);
  const studio_ids = await materializeIds("studio", input.studio_ids);
  const franchise_ids = await materializeIds("franchise", input.franchise_ids);
  const character_ids = await materializeIds("character", input.character_ids);
  const location_ids = await materializeIds("location", input.location_ids);

  const updatePayload: Record<string, unknown> = {
    category_ids,
    studio_ids,
    franchise_ids,
    character_ids,
    location_ids,
  };

  // Sauvegarder les métadonnées IA si fournies (ne pas écraser avec null)
  if (input.numero !== undefined && input.numero !== null) updatePayload.numero = input.numero;
  if (input.nb_pieces !== undefined && input.nb_pieces !== null) updatePayload.nb_pieces = input.nb_pieces;
  if (input.release_date !== undefined && input.release_date !== null) updatePayload.release_date = input.release_date;
  if (input.gift_occasion !== undefined) updatePayload.gift_occasion = input.gift_occasion;
  if (input.gift_year !== undefined) updatePayload.gift_year = input.gift_year;
  if (input.taille !== undefined && input.taille !== null) updatePayload.taille = input.taille;

  const { error: updateError } = await supabase
    .from("toys")
    .update(updatePayload)
    .eq("id", input.toyId)
    .eq("user_id", user.id);

  if (updateError) return { success: false, error: updateError.message };

  revalidatePath("/");
  return { success: true, data: undefined };
}

// =============================================================================
// Helpers
// =============================================================================

/** Crée en base les ids temporaires `new:Nom` et renvoie de vrais ids. */
async function materializeIds(
  entityType: ReferentialEntityKey,
  ids: string[] | undefined
): Promise<string[]> {
  if (!ids?.length) return [];
  const out: string[] = [];
  for (const id of ids) {
    if (!id?.startsWith("new:")) {
      if (id) out.push(id);
      continue;
    }
    const name = id.slice(4).trim();
    if (!name) continue;
    const created = await createReferentialEntity({ entityType, name });
    if (created.success) out.push(created.data.id);
  }
  return out;
}

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function generateId(entityType: ReferentialEntityKey, slug: string): string {
  const prefixMap: Record<ReferentialEntityKey, string> = {
    category:  "cat",
    studio:    "studio",
    franchise: "franchise",
    character: "char",
    location:  "location",
  };
  const prefix = prefixMap[entityType];
  const random = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${slug.slice(0, 30)}_${random}`;
}
