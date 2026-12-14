import type { ReferentialEntityKey, Toy } from "@/types/theme";

export type ExploreEntityType = ReferentialEntityKey;

export interface ExploreEntityOption {
  entity: ExploreEntityType;
  id: string;
  name: string;
  count: number;
}

export const EXPLORE_ENTITY_META: Record<
  ExploreEntityType,
  { label: string; plural: string; badgeClass: string }
> = {
  franchise: {
    label: "Franchise",
    plural: "Franchises",
    badgeClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
  license: {
    label: "Licence",
    plural: "Licences",
    badgeClass: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
  },
  studio: {
    label: "Studio / Fabricant",
    plural: "Studios / Fabricants",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  category: {
    label: "Catégorie",
    plural: "Catégories",
    badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  character: {
    label: "Personnage",
    plural: "Personnages",
    badgeClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  location: {
    label: "Lieu d'achat",
    plural: "Lieux d'achat",
    badgeClass: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
};

export const EXPLORE_ENTITY_ORDER: ExploreEntityType[] = [
  "franchise",
  "license",
  "studio",
  "category",
  "character",
  "location",
];

export function parseExploreEntity(
  value: string | null | undefined
): ExploreEntityType | "all" {
  if (
    value === "franchise" ||
    value === "license" ||
    value === "studio" ||
    value === "category" ||
    value === "character" ||
    value === "location"
  ) {
    return value;
  }
  return "all";
}

type V2Item = { id?: string; name?: string };
type V2Data = {
  category_ids?: V2Item[];
  studio_ids?: V2Item[];
  license_ids?: V2Item[];
  franchise_ids?: V2Item[];
  character_ids?: V2Item[];
  location_ids?: V2Item[];
};

function getToyEntitiesForType(
  toy: Toy,
  entity: ExploreEntityType
): Array<{ id: string; name: string }> {
  const v2 = toy.v2_data as V2Data | undefined;
  const items: Array<{ id: string; name: string }> = [];

  const pushV2 = (list?: V2Item[]) => {
    for (const item of list ?? []) {
      if (item?.name) items.push({ id: item.id || item.name, name: item.name });
    }
  };

  switch (entity) {
    case "category":
      pushV2(v2?.category_ids);
      if (items.length === 0 && toy.categorie?.trim()) {
        items.push({ id: toy.categorie.trim(), name: toy.categorie.trim() });
      }
      break;
    case "studio":
      pushV2(v2?.studio_ids);
      if (items.length === 0 && toy.studio?.trim()) {
        items.push({ id: toy.studio.trim(), name: toy.studio.trim() });
      }
      break;
    case "license":
      pushV2(v2?.license_ids);
      break;
    case "franchise":
      pushV2(v2?.franchise_ids);
      break;
    case "character":
      pushV2(v2?.character_ids);
      break;
    case "location":
      pushV2(v2?.location_ids);
      break;
  }

  return items;
}

/**
 * Construit la liste dédupliquée des entités (franchises, licences, studios, catégories, personnages, lieux)
 * présentes dans les jouets de l'utilisateur, avec le nombre de jouets par entité.
 */
export function collectExploreEntities(toys: Toy[]): ExploreEntityOption[] {
  const map = new Map<string, ExploreEntityOption & { toyIds: Set<string> }>();

  for (const toy of toys) {
    for (const entity of EXPLORE_ENTITY_ORDER) {
      const items = getToyEntitiesForType(toy, entity);
      for (const item of items) {
        const normName = item.name.trim().toLowerCase();
        const key = `${entity}::${normName}`;
        let entry = map.get(key);
        if (!entry) {
          entry = {
            entity,
            id: item.id,
            name: item.name.trim(),
            count: 0,
            toyIds: new Set(),
          };
          map.set(key, entry);
        }
        if (!entry.toyIds.has(toy.id)) {
          entry.toyIds.add(toy.id);
          entry.count += 1;
        }
      }
    }
  }

  return Array.from(map.values())
    .map(({ toyIds: _unused, ...option }) => {
      void _unused;
      return option;
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));
}

/** Retourne vrai si le jouet correspond à l'entité sélectionnée (par id ou par nom). */
export function toyMatchesExploreEntity(
  toy: Toy,
  entity: ExploreEntityType,
  targetIdOrName: string,
  targetName?: string
): boolean {
  const targetNorm = (targetName || targetIdOrName).trim().toLowerCase();
  const items = getToyEntitiesForType(toy, entity);
  return items.some(
    (item) =>
      item.id === targetIdOrName ||
      item.name.trim().toLowerCase() === targetNorm
  );
}

/** Construit l'URL vers `/toys/explore` pour une entité donnée. */
export function buildExploreUrl(
  entity: ExploreEntityType,
  idOrName: string,
  name?: string
): string {
  const params = new URLSearchParams();
  params.set("entity", entity);
  if (idOrName) params.set("id", idOrName);
  if (name) params.set("name", name);
  return `/toys/explore?${params.toString()}`;
}
