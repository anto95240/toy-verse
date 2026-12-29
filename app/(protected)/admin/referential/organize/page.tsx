import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { getCategoriesV2, getFranchises } from "@/lib/supabase/referential";
import { createSlug } from "@/utils/slugUtils";
import { OrganizeWorkspaceClient } from "@/components/admin/organize/OrganizeWorkspaceClient";
import type {
  MergeHistoryEntry,
  OrganizeCategoryItem,
  OrganizeFranchiseItem,
  OrganizeSeriesItem,
} from "@/types/organize";

export const dynamic = "force-dynamic";

type ToyRow = {
  id: string;
  nom: string;
  category_ids: string[] | null;
  franchise_ids: string[] | null;
  custom_fields_values: Record<string, unknown> | null;
};

export default async function OrganizeReferentialPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const adminDb = createSupabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const userDb = supabase as any;

  const [cats, allFranchises, toysRes] = await Promise.all([
    getCategoriesV2(adminDb),
    getFranchises(adminDb, true),
    userDb
      .from("toys")
      .select("id, nom, category_ids, franchise_ids, custom_fields_values")
      .eq("user_id", user.id),
  ]);

  const toys = ((toysRes.data ?? []) as ToyRow[]);
  const catById = new Map(cats.map((c) => [c.id, c]));
  const allFranchiseById = new Map(allFranchises.map((f) => [f.id, f]));

  const rawFranchiseCounts = new Map<string, number>();
  for (const toy of toys) {
    for (const fid of toy.franchise_ids ?? []) {
      if (allFranchiseById.has(fid)) {
        rawFranchiseCounts.set(fid, (rawFranchiseCounts.get(fid) ?? 0) + 1);
      }
    }
  }

  // Réactiver automatiquement les franchises référencées par des jouets mais restées inactives
  const stuckInactiveIds = allFranchises
    .filter((f) => !f.active && (rawFranchiseCounts.get(f.id) ?? 0) > 0)
    .map((f) => f.id);
  if (stuckInactiveIds.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (adminDb as any)
      .from("franchises")
      .update({ active: true })
      .in("id", stuckInactiveIds);
  }

  const franchises = allFranchises.filter(
    (f) => f.active || (rawFranchiseCounts.get(f.id) ?? 0) > 0
  );
  const franchiseById = new Map(franchises.map((f) => [f.id, f]));

  const catCounts = new Map<string, number>();
  const catSamples = new Map<string, string[]>();
  const catFranchises = new Map<string, Map<string, number>>();
  const subcatIdsUsed = new Set<string>();
  const franchiseCounts = new Map<string, number>();

  const seriesBuckets = new Map<
    string,
    {
      name: string;
      count: number;
      samples: string[];
      franchises: Map<string, number>;
    }
  >();

  for (const toy of toys) {
    const toyFranchiseIds = (toy.franchise_ids ?? []).filter((id) =>
      franchiseById.has(id)
    );

    for (const fid of toyFranchiseIds) {
      franchiseCounts.set(fid, (franchiseCounts.get(fid) ?? 0) + 1);
    }

    const catIds = toy.category_ids ?? [];
    for (let idx = 0; idx < catIds.length; idx += 1) {
      const cid = catIds[idx];
      if (!catById.has(cid)) continue;
      if (idx > 0) subcatIdsUsed.add(cid);
      catCounts.set(cid, (catCounts.get(cid) ?? 0) + 1);
      const samples = catSamples.get(cid) ?? [];
      if (samples.length < 4 && toy.nom) {
        samples.push(toy.nom);
        catSamples.set(cid, samples);
      }
      const fMap = catFranchises.get(cid) ?? new Map<string, number>();
      for (const fid of toyFranchiseIds) {
        fMap.set(fid, (fMap.get(fid) ?? 0) + 1);
      }
      catFranchises.set(cid, fMap);
    }

    const rawSeries =
      typeof toy.custom_fields_values?.series === "string"
        ? toy.custom_fields_values.series.trim()
        : "";
    if (rawSeries) {
      const sSlug = createSlug(rawSeries);
      if (sSlug) {
        const b = seriesBuckets.get(sSlug) ?? {
          name: rawSeries,
          count: 0,
          samples: [],
          franchises: new Map<string, number>(),
        };
        b.count += 1;
        if (b.samples.length < 4 && toy.nom) b.samples.push(toy.nom);
        for (const fid of toyFranchiseIds) {
          b.franchises.set(fid, (b.franchises.get(fid) ?? 0) + 1);
        }
        seriesBuckets.set(sSlug, b);
      }
    }
  }

  const mapLinkedFranchises = (m?: Map<string, number>) =>
    Array.from(m?.entries() ?? [])
      .sort((a, b) => b[1] - a[1])
      .map(([fid]) => franchiseById.get(fid)!)
      .filter(Boolean)
      .map((f) => ({ id: f.id, name: f.name }));

  const categoryItems: OrganizeCategoryItem[] = cats
    .map((c) => ({
      id: c.id,
      name: c.name,
      level: c.level ?? 0,
      parentId: c.parent_id ?? null,
      parentName: c.parent_id ? catById.get(c.parent_id)?.name ?? null : null,
      isSubcategory:
        (c.level ?? 0) > 0 || !!c.parent_id || subcatIdsUsed.has(c.id),
      toyCount: catCounts.get(c.id) ?? 0,
      sampleToys: catSamples.get(c.id) ?? [],
      linkedFranchises: mapLinkedFranchises(catFranchises.get(c.id)),
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const franchiseItems: OrganizeFranchiseItem[] = franchises
    .map((f) => ({
      id: f.id,
      name: f.name,
      slug: f.slug,
      parentId: f.parent_franchise_id ?? null,
      aliases: f.aliases ?? [],
      toyCount: franchiseCounts.get(f.id) ?? 0,
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const seriesItems: OrganizeSeriesItem[] = Array.from(seriesBuckets.entries())
    .map(([slug, b]) => ({
      slug,
      name: b.name,
      toyCount: b.count,
      sampleToys: b.samples,
      linkedFranchises: mapLinkedFranchises(b.franchises),
    }))
    .sort((a, b) => b.toyCount - a.toyCount || a.name.localeCompare(b.name, "fr"));

  const rawMergeHistory = Array.isArray(user.user_metadata?.referential_merge_history)
    ? (user.user_metadata.referential_merge_history as MergeHistoryEntry[])
    : [];

  return (
    <OrganizeWorkspaceClient
      categories={categoryItems}
      franchises={franchiseItems}
      seriesList={seriesItems}
      mergeHistory={rawMergeHistory}
    />
  );
}
