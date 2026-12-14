import type { Toy } from "@/types/theme";

/**
 * Résout les IDs de référentiel V2 d'une liste de jouets en noms affichables (`v2_data`).
 */
export async function resolveV2DataForToys<T extends Toy>(
  toysToResolve: T[]
): Promise<T[]> {
  const allCategoryIds = new Set<string>();
  const allStudioIds = new Set<string>();
  const allFranchiseIds = new Set<string>();
  const allLicenseIds = new Set<string>();
  const allCharacterIds = new Set<string>();
  const allLocationIds = new Set<string>();

  for (const toy of toysToResolve) {
    (toy.category_ids || []).filter(Boolean).forEach((id) => allCategoryIds.add(id));
    (toy.studio_ids || []).filter(Boolean).forEach((id) => allStudioIds.add(id));
    (toy.franchise_ids || []).filter(Boolean).forEach((id) => allFranchiseIds.add(id));
    (toy.license_ids || []).filter(Boolean).forEach((id) => allLicenseIds.add(id));
    (toy.character_ids || []).filter(Boolean).forEach((id) => allCharacterIds.add(id));
    (toy.location_ids || []).filter(Boolean).forEach((id) => allLocationIds.add(id));
  }

  const hasAny =
    allCategoryIds.size > 0 ||
    allStudioIds.size > 0 ||
    allFranchiseIds.size > 0 ||
    allLicenseIds.size > 0 ||
    allCharacterIds.size > 0 ||
    allLocationIds.size > 0;

  if (!hasAny) return toysToResolve;

  try {
    const res = await fetch("/api/referential/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_ids: Array.from(allCategoryIds),
        studio_ids: Array.from(allStudioIds),
        franchise_ids: Array.from(allFranchiseIds),
        license_ids: Array.from(allLicenseIds),
        character_ids: Array.from(allCharacterIds),
        location_ids: Array.from(allLocationIds),
      }),
    });

    if (!res.ok) return toysToResolve;
    const resolved = await res.json();

    const toMap = (items: Array<{ id: string }> | undefined) =>
      new Map((items || []).map((item) => [item.id, item]));

    const catMap = toMap(resolved.categories);
    const stuMap = toMap(resolved.studios);
    const fraMap = toMap(resolved.franchises);
    const licMap = toMap(resolved.licenses);
    const charMap = toMap(resolved.characters);
    const locMap = toMap(resolved.locations);

    return toysToResolve.map((toy) => {
      const categoryIds = (toy.category_ids || []).filter(Boolean);
      const studioIds = (toy.studio_ids || []).filter(Boolean);
      const franchiseIds = (toy.franchise_ids || []).filter(Boolean);
      const licenseIds = (toy.license_ids || []).filter(Boolean);
      const characterIds = (toy.character_ids || []).filter(Boolean);
      const locationIds = (toy.location_ids || []).filter(Boolean);

      if (categoryIds.length === 0) return toy;

      return {
        ...toy,
        v2_data: {
          category_ids: categoryIds.map((id) => catMap.get(id)).filter(Boolean),
          studio_ids: studioIds.map((id) => stuMap.get(id)).filter(Boolean),
          franchise_ids: franchiseIds.map((id) => fraMap.get(id)).filter(Boolean),
          license_ids: licenseIds.map((id) => licMap.get(id)).filter(Boolean),
          character_ids: characterIds.map((id) => charMap.get(id)).filter(Boolean),
          location_ids: locationIds.map((id) => locMap.get(id)).filter(Boolean),
        },
      };
    });
  } catch (err) {
    console.warn("[resolveV2DataForToys] Impossible de résoudre les IDs V2:", err);
    return toysToResolve;
  }
}
