import type { SupabaseClient } from "@supabase/supabase-js";
import { pickByNameOrAlias, searchReferential } from "@/lib/supabase/referential";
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
        `ID:${c.id}`,
        `Nom:${c.nom}`,
        c.theme ? `Thème:${c.theme}` : "",
        c.franchise ? `Franchise:${c.franchise}` : "",
        c.studio ? `Studio:${c.studio}` : "",
        c.categorie ? `Cat:${c.categorie}` : "",
        c.numero ? `Num:${c.numero}` : "",
        c.characters.length ? `Persos:${c.characters.join("/")}` : "",
        c.release_date ? `Année:${c.release_date}` : "",
      ]
        .filter(Boolean)
        .join(" | ")
    )
    .join("\n");
}

export async function resolvePrefillReferentials(
  admin: SupabaseClient,
  id: RecognitionIdentified,
  themes: Theme[]
) {
  const [catHits, stuHits, fraHits] = await Promise.all([
    id.category_name
      ? searchReferential(admin, "category", id.category_name, 1)
      : Promise.resolve([]),
    id.studio_name
      ? searchReferential(admin, "studio", id.studio_name, 1)
      : Promise.resolve([]),
    id.franchise_name
      ? searchReferential(admin, "franchise", id.franchise_name, 8)
      : Promise.resolve([]),
  ]);

  const pickedFranchise = id.franchise_name
    ? pickByNameOrAlias(fraHits, id.franchise_name)
    : null;

  const resolvedCharacters = [];
  for (const chName of (id.character_names ?? []).slice(0, 4)) {
    const hits = await searchReferential(admin, "character", chName, 1);
    if (hits[0]) {
      resolvedCharacters.push({
        id: hits[0].id,
        name: hits[0].name,
        slug: hits[0].slug,
      });
    }
  }

  return {
    category: catHits[0]
      ? { id: catHits[0].id, name: catHits[0].name, slug: catHits[0].slug }
      : null,
    studio: stuHits[0]
      ? { id: stuHits[0].id, name: stuHits[0].name, slug: stuHits[0].slug }
      : null,
    franchise: pickedFranchise
      ? {
          id: pickedFranchise.id,
          name: pickedFranchise.name,
          slug: pickedFranchise.slug,
        }
      : null,
    characters: resolvedCharacters,
    suggestedThemeId: pickSuggestedThemeId(themes, id),
  };
}
