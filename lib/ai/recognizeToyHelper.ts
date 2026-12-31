import type { Theme } from "@/types/theme";

export interface CatalogEntry {
  id: string;
  nom: string;
  theme: string;
  categorie: string | null;
  categories?: string[];
  studio: string | null;
  franchise: string | null;
  characters: string[];
  numero: string | null;
  taille: string | null;
  nb_pieces: number | null;
  release_date: number | null;
  custom_details: string | null;
  photo_url?: string | null;
}

export interface RecognitionIdentified {
  visual_observation?: string | null;
  nom: string | null;
  theme_name?: string | null;
  category_name: string | null;
  studio_name: string | null;
  franchise_name: string | null;
  character_names: string[];
  primary_colors?: string[];
  size_category?: "mini" | "standard" | "grand" | "geante" | null;
  edition_variant?: string | null;
  distinctive_features?: string[];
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
      ...(entry.categories ?? []),
      entry.studio,
      entry.franchise,
      ...entry.characters,
      entry.numero,
      entry.taille,
      entry.nb_pieces ? `${entry.nb_pieces}` : null,
      entry.release_date ? `${entry.release_date}` : null,
      entry.custom_details,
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
  for (const kw of [
    ...keywords,
    ...(identified.primary_colors ?? []).map(norm),
    ...(identified.distinctive_features ?? []).map(norm),
    norm(identified.edition_variant),
    norm(identified.taille),
  ].filter((v) => v.length >= 2)) {
    if (entryText.includes(kw)) score += 7;
  }

  return score;
}

type ToyFormatFamily =
  | "lego"
  | "funko"
  | "playmobil"
  | "puzzle"
  | "peluche"
  | "figurine"
  | "vehicule"
  | "carte"
  | "jeu"
  | "livre"
  | "porte_cles";

function detectFormatFamily(text: string | null | undefined): ToyFormatFamily | null {
  const t = norm(text);
  if (!t) return null;
  if (/\b(porte[- ]?cles?|keychain|pocket pop)\b/.test(t)) return "porte_cles";
  if (/\b(lego|duplo|brickheadz|technic|brique|briques)\b/.test(t)) return "lego";
  if (/\b(funko|funko\s*pop|pop)\b/.test(t)) return "funko";
  if (/\bplaymobil\b/.test(t)) return "playmobil";
  if (/\b(puzzle|puzzles|casse[- ]tete)\b/.test(t)) return "puzzle";
  if (/\b(peluche|peluches|plush|plushie|squishmallow|doudou)\b/.test(t)) return "peluche";
  if (/\b(voiture|voitures|vehicule|vehicules|hot\s*wheels|majorette|matchbox|die[- ]?cast)\b/.test(t)) {
    return "vehicule";
  }
  if (/\b(carte|cartes|tcg|trading card)\b/.test(t)) return "carte";
  if (/\b(jeu de societe|jeux de societe|board\s*game)\b/.test(t)) return "jeu";
  if (/\b(livre|livres|bd|bande dessinee|manga|artbook|roman)\b/.test(t)) return "livre";
  if (
    /\b(figurine|figurines|statue|statuette|action figure|mystery mini|schleich|banpresto|beast kingdom|nendoroid|shfiguarts)\b/.test(
      t
    )
  ) {
    return "figurine";
  }
  return null;
}

function normalizeModelNumber(value: string | null | undefined): string {
  return norm(value).replace(/^(n[°o]?|no\.?|#|set|ref\.?)\s*/i, "").replace(/[^a-z0-9]/g, "");
}

function extractCmSize(value: string | null | undefined): number | null {
  const t = norm(value).replace(",", ".");
  if (!t) return null;
  const cmMatch = t.match(/(\d+(?:\.\d+)?)\s*cm\b/);
  if (cmMatch) {
    const n = Number(cmMatch[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const mmMatch = t.match(/(\d+(?:\.\d+)?)\s*mm\b/);
  if (mmMatch) {
    const n = Number(mmMatch[1]) / 10;
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

export function isIdentifiedCompatibleWithToy(
  identified: RecognitionIdentified,
  candidate: {
    themeName: string;
    nom: string;
    studio?: string | null;
    categorie?: string | null;
    categories?: string[];
    numero?: string | null;
    taille?: string | null;
    nb_pieces?: number | null;
    custom_details?: string | null;
  }
): boolean {
  const idFamily =
    detectFormatFamily(identified.theme_name) ??
    detectFormatFamily(
      [
        identified.edition_variant,
        identified.studio_name,
        identified.category_name,
        identified.nom,
      ]
        .filter(Boolean)
        .join(" ")
    );

  const toyFamily =
    detectFormatFamily(candidate.themeName) ??
    detectFormatFamily(
      [
        candidate.studio,
        candidate.categorie,
        ...(candidate.categories ?? []),
        candidate.custom_details,
        candidate.nom,
      ]
        .filter(Boolean)
        .join(" ")
    );

  if (idFamily && toyFamily && idFamily !== toyFamily) {
    return false;
  }

  const idNum = normalizeModelNumber(identified.numero);
  const candNum = normalizeModelNumber(candidate.numero);
  if (idNum.length >= 2 && candNum.length >= 2 && idNum !== candNum) {
    return false;
  }

  const idCm = extractCmSize(identified.taille);
  const candCm = extractCmSize(candidate.taille);
  if (idCm && candCm) {
    const ratio = Math.max(idCm, candCm) / Math.min(idCm, candCm);
    const diff = Math.abs(idCm - candCm);
    if (ratio >= 1.9 && diff >= 7) {
      return false;
    }
  }

  if (
    typeof identified.nb_pieces === "number" &&
    identified.nb_pieces > 0 &&
    typeof candidate.nb_pieces === "number" &&
    candidate.nb_pieces > 0
  ) {
    const maxP = Math.max(identified.nb_pieces, candidate.nb_pieces);
    const minP = Math.min(identified.nb_pieces, candidate.nb_pieces);
    if (maxP - minP > 120 && maxP / minP >= 1.8) {
      return false;
    }
  }

  return true;
}

export function pickSuggestedThemeId(
  themes: Theme[],
  identified: RecognitionIdentified
): string | null {
  if (themes.length === 0) return null;

  const explicitTheme = norm(identified.theme_name);
  if (explicitTheme) {
    const exact = themes.find((t) => norm(t.name) === explicitTheme);
    if (exact) return exact.id;
    const partial = themes.find(
      (t) => norm(t.name).includes(explicitTheme) || explicitTheme.includes(norm(t.name))
    );
    if (partial) return partial.id;
  }

  const clues = norm(
    [identified.theme_name, identified.category_name, identified.studio_name, identified.nom]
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
    if (tName.includes("peluche") && (clues.includes("peluche") || clues.includes("plush"))) {
      return theme.id;
    }
  }

  return themes[0].id;
}

export function buildCompactCatalogText(entries: CatalogEntry[]): string {
  if (entries.length === 0) return "(Collection vide)";
  return entries
    .map((c) => {
      const cats = c.categories?.length
        ? c.categories.join("/")
        : c.categorie || "";
      return [
        c.id,
        c.nom,
        c.theme,
        cats,
        c.franchise || "",
        c.studio || "",
        c.numero || "",
        c.taille || "",
        c.nb_pieces ? `${c.nb_pieces}p` : "",
        c.release_date ? `${c.release_date}` : "",
        c.characters.join("/"),
        c.custom_details || "",
      ]
        .join("|")
        .replace(/\|+$/, "");
    })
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
