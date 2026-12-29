/**
 * app/(protected)/admin/referential/[entity]/page.tsx
 *
 * Page générique de gestion d'un référentiel.
 * Rendue côté serveur — charge les données et délègue au composant client.
 */

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { redirect, notFound } from "next/navigation";
import type { ReferentialEntityKey } from "@/types/theme";
import {
  getCategoriesV2,
  getStudios,
  getFranchises,
  getCharacters,
  getLocations,
  buildCategoryTree,
  buildStudioTree,
  buildLocationTree,
} from "@/lib/supabase/referential";
import ReferentialPageClient from "@/app/(protected)/admin/referential/[entity]/ReferentialPageClient";

const VALID_ENTITIES: ReferentialEntityKey[] = [
  "category", "studio", "franchise", "character", "location",
];

const ENTITY_LABELS: Record<ReferentialEntityKey, string> = {
  category:  "Catégories",
  studio:    "Studios",
  franchise: "Franchises",
  character: "Personnages",
  location:  "Lieux d'achat",
};

export default async function ReferentialEntityPage({
  params,
}: {
  params: Promise<{ entity: string }>;
}) {
  const { entity } = await params;

  if (!VALID_ENTITIES.includes(entity as ReferentialEntityKey)) {
    notFound();
  }

  const entityType = entity as ReferentialEntityKey;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  // Lecture admin : plusieurs tables de référentiels (franchises, characters, locations, categories_v2) bloquent la lecture directe via RLS
  const adminDb = createSupabaseAdmin();

  // Chargement des données selon le type d'entité
  let items: unknown[] = [];
  let tree: unknown[] | null = null;
  let franchises: unknown[] | undefined;
  const toyCounts: Record<string, number> = {};

  switch (entityType) {
    case "category": {
      const [cats, frs, toysRes] = await Promise.all([
        getCategoriesV2(adminDb, true),
        getFranchises(adminDb),
        supabase.from("toys").select("category_ids").eq("user_id", user.id),
      ]);
      items = cats;
      tree = buildCategoryTree(cats);
      franchises = frs;
      for (const row of toysRes.data ?? []) {
        for (const id of (row as { category_ids?: string[] | null }).category_ids ?? []) {
          toyCounts[id] = (toyCounts[id] ?? 0) + 1;
        }
      }
      break;
    }
    case "studio": {
      const studios = await getStudios(adminDb, true);
      items = studios;
      tree  = buildStudioTree(studios);
      break;
    }
    case "franchise": {
      const [frs, toysRes] = await Promise.all([
        getFranchises(adminDb, true),
        supabase.from("toys").select("franchise_ids").eq("user_id", user.id),
      ]);
      items = frs;
      for (const row of toysRes.data ?? []) {
        for (const id of (row as { franchise_ids?: string[] | null }).franchise_ids ?? []) {
          toyCounts[id] = (toyCounts[id] ?? 0) + 1;
        }
      }
      break;
    }
    case "character": {
      items = await getCharacters(adminDb, true);
      break;
    }
    case "location": {
      const locs = await getLocations(adminDb, true);
      items = locs;
      tree  = buildLocationTree(locs);
      break;
    }
  }

  return (
    <ReferentialPageClient
      entityType={entityType}
      label={ENTITY_LABELS[entityType]}
      items={items}
      tree={tree}
      franchises={franchises}
      toyCounts={entityType === "category" || entityType === "franchise" ? toyCounts : undefined}
    />
  );
}
