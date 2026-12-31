import type { Theme } from "@/types/theme";

export interface CatalogEntry {
  id: string;
  nom: string;
  theme: string;
  categorie: string | null;
  studio: string | null;
  franchise: string | null;
  characters: string[];
  numero: string | null;
  release_date: number | null;
}

export interface RecognitionIdentified {
  nom: string | null;
  category_name: string | null;
  studio_name: string | null;
  franchise_name: string | null;
  character_names: string[];
  numero: string | null;
  release_date: number | null;
  nb_pieces: number | null;
  taille: string | null;
  keywords?: string[];
}

export interface RecognitionResponse {
  identified: RecognitionIdentified;
  matches: Array<{
    toyId: string;
    confidence: number;
    reason: string;
  }>;
}

export interface RefLookupItem {
  id: string;
  name: string;
  slug: string;
  aliases?: string[] | null;
}

function norm(value: string | null | undefined): string {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

export function scoreCatalogCandidate(
  entry: CatalogEntry,
  identified: RecognitionIdentified
): number {
  let score = 0;
  const idNom = norm(identified.nom);
  const idNum = norm(identified.numero);
  const idFran = norm(identified.franchise_name);
  const idStu = norm(identified.studio_name);
  const idCat = norm(identified.category_name);
  const keywords = (identified.keywords ?? [])
    .map(norm)
    .filter((k) => k.length >= 2);

  if (idNum && entry.numero && norm(entry.numero) === idNum) score += 80;
  const entryText = norm(
    [
      entry.nom,
      entry.theme,
      entry.categorie,
      entry.studio,
      entry.franchise,
      ...entry.characters,
      entry.numero,
    ]
      .filter(Boolean)
      .join(" ")
  );

  if (idNom) {
    for (const token of idNom.split(/\s+/).filter((t) => t.length >= 3)) {
      if (entryText.includes(token)) score += 12;
    }
  }
  if (idFran && entry.franchise && norm(entry.franchise).includes(idFran)) score += 20;
  if (idStu && entry.studio && norm(entry.studio).includes(idStu)) score += 10;
  if (idCat && entry.categorie && norm(entry.categorie).includes(idCat)) score += 8;
  for (const ch of identified.character_names ?? []) {
    const cNorm = norm(ch);
    if (cNorm && entryText.includes(cNorm)) score += 15;
  }
  for (const kw of keywords) {
    if (entryText.includes(kw)) score += 8;
  }

  return score;
}

export function pickSuggestedThemeId(
  themes: Theme[],
  identified: RecognitionIdentified
): string | null {
  if (themes.length === 0) return null;
  const clues = norm(
    [identified.category_name, identified.studio_name, identified.nom]
      .filter(Boolean)
      .join(" ")
  );

  for (const theme of themes) {
    const tName = norm(theme.name);
    if (!tName) continue;
    if (clues.includes(tName)) return theme.id;
    if (tName.includes("funko") && clues.includes("pop")) return theme.id;
    if (tName.includes("lego") && clues.includes("lego")) return theme.id;
    if (tName.includes("playmobil") && clues.includes("playmobil")) return theme.id;
    if (tName.includes("figurine") && clues.includes("figurine")) return theme.id;
    if (tName.includes("puzzle") && clues.includes("puzzle")) return theme.id;
  }

  return themes[0].id;
}

export function buildCompactCatalogText(entries: CatalogEntry[]): string {
  if (entries.length === 0) return "(Collection vide)";
  return entries
    .map((c) =>
      [
        c.id,
        c.nom,
        c.theme,
        c.franchise || "",
        c.studio || "",
        c.numero || "",
        c.characters.join("/"),
      ]
        .join("|")
        .replace(/\|+$/, "")
    )
    .join("\n");
}

function matchRefItem(
  items: RefLookupItem[],
  query: string | null | undefined
): { id: string; name: string; slug: string } | null {
  const q = norm(query);
  if (!q) return null;

  for (const item of items) {
    if (norm(item.name) === q) {
      return { id: item.id, name: item.name, slug: item.slug };
    }
    if ((item.aliases ?? []).some((a) => norm(a) === q)) {
      return { id: item.id, name: item.name, slug: item.slug };
    }
  }

  for (const item of items) {
    const n = norm(item.name);
    if (n.includes(q) || q.includes(n)) {
      return { id: item.id, name: item.name, slug: item.slug };
    }
    if ((item.aliases ?? []).some((a) => norm(a).includes(q) || q.includes(norm(a)))) {
      return { id: item.id, name: item.name, slug: item.slug };
    }
  }

  return null;
}

export function resolvePrefillFromLoadedRefs(
  refs: {
    categories: RefLookupItem[];
    studios: RefLookupItem[];
    franchises: RefLookupItem[];
    characters: RefLookupItem[];
  },
  id: RecognitionIdentified,
  themes: Theme[]
) {
  const category = matchRefItem(refs.categories, id.category_name);
  const studio = matchRefItem(refs.studios, id.studio_name);
  const franchise = matchRefItem(refs.franchises, id.franchise_name);

  const seenChar = new Set<string>();
  const characters: Array<{ id: string; name: string; slug: string }> = [];
  for (const chName of (id.character_names ?? []).slice(0, 4)) {
    const hit = matchRefItem(refs.characters, chName);
    if (hit && !seenChar.has(hit.id)) {
      seenChar.add(hit.id);
      characters.push(hit);
    }
  }

  return {
    category,
    studio,
    franchise,
    characters,
    suggestedThemeId: pickSuggestedThemeId(themes, id),
  };
}
