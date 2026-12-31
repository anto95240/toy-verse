import { NextResponse } from "next/server";
import sharp from "sharp";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { callGeminiDetailed, parseGeminiJSON, type CallGeminiResult } from "@/lib/ai/gemini";
import {
  buildCompactCatalogText,
  isIdentifiedCompatibleWithToy,
  resolvePrefillFromLoadedRefs,
  scoreCatalogCandidate,
  type CatalogEntry,
  type RecognitionIdentified,
  type RecognitionResponse,
  type RefLookupItem,
} from "@/lib/ai/recognizeToyHelper";
import type { Theme, Toy } from "@/types/theme";

export const maxDuration = 30;

function geminiErrorResponse(result: CallGeminiResult) {
  if (result.errorCode === "RATE_LIMIT") {
    return NextResponse.json(
      { error: "Quota de reconnaissance visuelle atteint. Réessayez dans une minute." },
      { status: 429 }
    );
  }
  if (result.errorCode === "MISSING_KEY" || result.errorCode === "AUTH_ERROR") {
    return NextResponse.json(
      { error: "Clé API de reconnaissance visuelle manquante ou invalide." },
      { status: 500 }
    );
  }
  if (result.errorCode === "TIMEOUT") {
    return NextResponse.json(
      { error: "L'analyse visuelle a pris trop de temps. Réessayez." },
      { status: 504 }
    );
  }
  return NextResponse.json(
    {
      error:
        "Le service de reconnaissance visuelle est temporairement indisponible. Réessayez dans un instant.",
    },
    { status: 503 }
  );
}

async function fetchCandidateThumbnails(
  admin: ReturnType<typeof createSupabaseAdmin>,
  candidates: CatalogEntry[],
  userId: string
): Promise<Array<{ label: string; dataUrl: string }>> {
  const withPhotos = candidates.filter((c) => Boolean(c.photo_url)).slice(0, 3);
  if (withPhotos.length === 0) return [];

  const timeoutPromise = new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), 2200)
  );

  const loadOne = async (c: CatalogEntry, idx: number) => {
    const raw = c.photo_url!;
    let buf: Buffer | null = null;
    if (raw.startsWith("http")) {
      const res = await fetch(raw);
      if (res.ok) buf = Buffer.from(await res.arrayBuffer());
    } else {
      const path =
        raw.startsWith("toys/") || raw.startsWith("themes/")
          ? raw
          : `toys/${userId}/${raw}`;
      const { data, error } = await admin.storage.from("toys-images").download(path);
      if (!error && data) {
        buf = Buffer.from(await data.arrayBuffer());
      }
    }
    if (!buf || buf.byteLength === 0) return null;

    let finalBuf: Buffer = buf;
    try {
      finalBuf = await sharp(buf)
        .resize(384, 384, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 72 })
        .toBuffer();
    } catch {
      if (buf.byteLength > 450_000) return null;
    }

    return {
      label: `[IMAGE ${idx + 1} — CANDIDAT ${c.id} | ${c.nom} | ${c.theme}${c.taille ? ` | ${c.taille}` : ""}]`,
      dataUrl: `data:image/jpeg;base64,${finalBuf.toString("base64")}`,
    };
  };

  const work = Promise.allSettled(withPhotos.map((c, idx) => loadOne(c, idx))).then(
    (results) =>
      results
        .map((r) => (r.status === "fulfilled" ? r.value : null))
        .filter((v): v is { label: string; dataUrl: string } => Boolean(v))
  );

  const res = await Promise.race([work, timeoutPromise]);
  return res ?? [];
}

type ThemeProfileLabelsClient = {
  from: (table: string) => {
    select: (cols: string) => {
      eq: (
        col: string,
        val: string
      ) => Promise<{
        data: Array<{
          custom_fields_definition?: Array<{ id?: string; label?: string }> | null;
        }> | null;
      }>;
    };
  };
};

async function loadFranchisesWithOptionalAliases(
  admin: ReturnType<typeof createSupabaseAdmin>
): Promise<RefLookupItem[]> {
  const full = await admin
    .from("franchises")
    .select("id, name, slug, aliases")
    .eq("active", true);
  if (!full.error) {
    return (full.data ?? []) as RefLookupItem[];
  }
  const plain = await admin
    .from("franchises")
    .select("id, name, slug")
    .eq("active", true);
  return ((plain.data ?? []) as RefLookupItem[]).map((r) => ({ ...r, aliases: [] }));
}

export async function POST(req: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = (await req.json()) as { imageBase64?: string };
    const imageBase64 = body.imageBase64;
    if (!imageBase64) {
      return NextResponse.json({ error: "Image requise" }, { status: 400 });
    }

    const admin = createSupabaseAdmin();

    const [
      { data: themesData },
      { data: toysData },
      { data: categoriesData },
      { data: studiosData },
      franchisesData,
      { data: charactersData },
      { data: profilesData },
    ] = await Promise.all([
      supabase.from("themes").select("*").eq("user_id", user.id).order("name"),
      supabase
        .from("toys")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      admin.from("categories_v2").select("id, name, slug").eq("active", true),
      admin.from("studios").select("id, name, slug, aliases").eq("active", true),
      loadFranchisesWithOptionalAliases(admin),
      admin.from("characters").select("id, name, slug").eq("active", true),
      (supabase as unknown as ThemeProfileLabelsClient)
        .from("theme_profiles")
        .select("custom_fields_definition")
        .eq("user_id", user.id),
    ]);

    const themes = (themesData ?? []) as Theme[];
    const toys = (toysData ?? []) as Toy[];
    const categories = (categoriesData ?? []) as RefLookupItem[];
    const studios = (studiosData ?? []) as RefLookupItem[];
    const characters = (charactersData ?? []) as RefLookupItem[];

    const customFieldLabelMap = new Map<string, string>();
    for (const p of (profilesData ?? []) as Array<{
      custom_fields_definition?: Array<{ id?: string; label?: string }> | null;
    }>) {
      for (const cf of p.custom_fields_definition ?? []) {
        if (cf?.id && cf?.label) customFieldLabelMap.set(cf.id, cf.label);
      }
    }

    const toNameMap = (rows: RefLookupItem[]) =>
      new Map(rows.map((r) => [r.id, r.name]));

    const themeMap = new Map(themes.map((t) => [t.id, t]));
    const catNameMap = toNameMap(categories);
    const stuNameMap = toNameMap(studios);
    const fraNameMap = toNameMap(franchisesData);
    const charNameMap = toNameMap(characters);

    const formatCustomDetails = (values: Record<string, unknown> | null | undefined) => {
      if (!values || typeof values !== "object") return null;
      const entries = Object.entries(values)
        .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
        .map(([k, v]) => {
          const label = customFieldLabelMap.get(k) || k;
          const formattedVal = typeof v === "boolean" ? (v ? "Oui" : "Non") : String(v);
          return `${label}: ${formattedVal}`;
        });
      return entries.length > 0 ? entries.slice(0, 6).join(", ") : null;
    };

    const catalogEntries: CatalogEntry[] = toys.map((toy) => {
      const catNames = (toy.category_ids ?? [])
        .map((id) => catNameMap.get(id))
        .filter(Boolean) as string[];
      if (catNames.length === 0 && toy.categorie) catNames.push(toy.categorie);
      return {
        id: toy.id,
        nom: toy.nom,
        theme: themeMap.get(toy.theme_id)?.name || "",
        categorie: catNames[0] || null,
        categories: catNames,
        studio:
          (toy.studio_ids ?? []).map((id) => stuNameMap.get(id)).find(Boolean) ||
          toy.studio ||
          null,
        franchise:
          (toy.franchise_ids ?? []).map((id) => fraNameMap.get(id)).find(Boolean) ||
          null,
        characters: (toy.character_ids ?? [])
          .map((id) => charNameMap.get(id))
          .filter(Boolean) as string[],
        numero: toy.numero,
        taille: toy.taille,
        nb_pieces: toy.nb_pieces,
        release_date: toy.release_date,
        custom_details: formatCustomDetails(toy.custom_fields_values),
        photo_url: toy.photo_url,
      };
    });

    const themeList = themes.map((t) => t.name).join(", ");
    const catList = categories.map((c) => c.name).join(", ");
    const stuList = studios.map((s) => s.name).join(", ");
    const fraList = franchisesData
      .map((f) => {
        const aliases = (f.aliases ?? []).slice(0, 3);
        return aliases.length ? `${f.name} [${aliases.join(", ")}]` : f.name;
      })
      .join(", ");

    let parsed: RecognitionResponse | null = null;

    // Étape 1 : Identification visuelle PUREMENT AVEUGLE (sans la collection dans le prompt,
    // afin d'éviter que l'IA ne hallucine un jouet existant comme "Krokmou et son mouton").
    const identifyPrompt = `Expert jouets de collection. Observe UNIQUEMENT le jouet principal au PREMIER PLAN / AU CENTRE de la photo (ignore les autres jouets autour ou en arrière-plan).
Analyse :
- Matière / fabrication réelle dans "visual_observation" (briques LEGO avec tenons visibles, Funko Pop tête carrée yeux noirs, Playmobil, figurine PVC/résine moulée, peluche, puzzle, véhicule miniature…).
- Couleurs dominantes exactes ("primary_colors"), gabarit approximatif ("size_category" et "taille" en cm si estimable), édition/gamme ("edition_variant" ex: Classique, Bitty Pop, Porte-clés, Jumbo, Flocked, Metallic, Icons…), nombre de pièces si LEGO/Puzzle ("nb_pieces"), et détails visuels clés ("distinctive_features").
N'invente aucun accessoire ou personnage absent de la photo.

Thèmes possibles : ${themeList}
Catégories : ${catList}
Studios / Marques : ${stuList}
Franchises : ${fraList}

Réponds en JSON strict (inclus dans "keywords" le nom FR, EN et mots-clés visuels) :
{"visual_observation":"string","nom":"string|null","theme_name":"(${themeList})|null","category_name":"(${catList})|null","studio_name":"(${stuList})|null","franchise_name":"(${fraList})|null","character_names":["string"],"primary_colors":["string"],"size_category":"mini|standard|grand|geante|null","edition_variant":"string|null","distinctive_features":["string"],"numero":"string|null","release_date":null,"nb_pieces":null,"taille":"10 cm|null","keywords":["mot1","mot2"]}`;

    const pass1Result = await callGeminiDetailed(identifyPrompt, imageBase64, 1, {
      preferFastModel: true,
      timeoutMs: 8000,
    });
    if (!pass1Result.text) {
      return geminiErrorResponse(pass1Result);
    }

    const pass1 = parseGeminiJSON<RecognitionIdentified>(pass1Result.text);
    if (!pass1) {
      return NextResponse.json(
        { error: "Impossible d'analyser la réponse visuelle" },
        { status: 500 }
      );
    }

    // Étape 2 : Filtrage strict par compatibilité format/thème/numéro/taille/pièces,
    // puis comparaison visuelle (photos des top candidats) + métadonnées complètes.
    const compatibleEntries = catalogEntries.filter((entry) =>
      isIdentifiedCompatibleWithToy(pass1, {
        themeName: entry.theme,
        nom: entry.nom,
        studio: entry.studio,
        categorie: entry.categorie,
        categories: entry.categories,
        numero: entry.numero,
        taille: entry.taille,
        nb_pieces: entry.nb_pieces,
        custom_details: entry.custom_details,
      })
    );

    if (compatibleEntries.length === 0) {
      parsed = { identified: pass1, matches: [] };
    } else {
      const rankedCompatible = [...compatibleEntries]
        .map((entry) => ({ entry, score: scoreCatalogCandidate(entry, pass1) }))
        .sort((a, b) => b.score - a.score);

      const scoredOnly = rankedCompatible
        .filter((x) => x.score > 0)
        .slice(0, 30)
        .map((x) => x.entry);
      const candidateEntries =
        scoredOnly.length > 0 ? scoredOnly : compatibleEntries.slice(0, 15);

      const candidateThumbs = await fetchCandidateThumbnails(
        admin,
        candidateEntries,
        user.id
      );

      const visualInstruction =
        candidateThumbs.length > 0
          ? `Des photos de référence des meilleurs candidats (IMAGE 1..${candidateThumbs.length}) sont jointes : compare VISUELLEMENT l'IMAGE 0 (jouet scanné) à ces photos (couleurs exactes, proportions/taille, pose, détails, version).`
          : `Compare attentivement tous les attributs (couleurs, taille, édition, nombre de pièces, détails, numéro).`;

      const matchPrompt = `Jouet identifié visuellement (IMAGE 0) : ${JSON.stringify(pass1)}
${visualInstruction}

Candidats de même format dans la collection (${candidateEntries.length}, format ID|Nom|Thème|Catégories|Univers|Studio|Num|Taille|Pièces|Année|Persos|Détails) :
${buildCompactCatalogText(candidateEntries)}

RÈGLES STRICTES DE CORRESPONDANCE :
1. Même thème/format obligatoire (LEGO ≠ Figurine ≠ Funko Pop ≠ Playmobil ≠ Peluche ≠ Puzzle…).
2. Couleur, taille, édition/variante, pose, nombre de pièces et numéro DOIVENT correspondre. Si un seul de ces paramètres diffère (ex: couleur différente, version mini vs grande, pose/tenue différente, boîte/édition différente), retourne {"matches":[]}.
3. En cas de doute (confiance < 75), retourne {"matches":[]}.
Retourne UNIQUEMENT {"matches":[{"toyId":"uuid","confidence":92,"reason":"Courte explication citant les points concordants"}]}.`;

      const pass2Result = await callGeminiDetailed(
        matchPrompt,
        candidateThumbs.length > 0 ? imageBase64 : undefined,
        1,
        {
          preferFastModel: true,
          timeoutMs: 8000,
          ...(candidateThumbs.length > 0 ? { extraImages: candidateThumbs } : {}),
        }
      );
      const pass2 = pass2Result.text
        ? parseGeminiJSON<{ matches?: RecognitionResponse["matches"] }>(pass2Result.text)
        : null;
      parsed = { identified: pass1, matches: pass2?.matches ?? [] };
    }

    if (!parsed || !parsed.identified) {
      return NextResponse.json(
        { error: "Impossible d'analyser la réponse visuelle" },
        { status: 500 }
      );
    }

    const toyById = new Map(toys.map((t) => [t.id, t]));
    const entryById = new Map(catalogEntries.map((c) => [c.id, c]));
    const identified = parsed.identified;
    const matchedToys = (parsed.matches ?? [])
      .filter((m) => {
        if (!m || !m.toyId || (m.confidence ?? 0) < 75) return false;
        const toy = toyById.get(m.toyId);
        const entry = entryById.get(m.toyId);
        if (!toy || !entry) return false;
        return isIdentifiedCompatibleWithToy(identified, {
          themeName: entry.theme,
          nom: entry.nom,
          studio: entry.studio,
          categorie: entry.categorie,
          categories: entry.categories,
          numero: entry.numero,
          taille: entry.taille,
          nb_pieces: entry.nb_pieces,
          custom_details: entry.custom_details,
        });
      })
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5)
      .map((m) => {
        const t = toyById.get(m.toyId)!;
        return {
          toy: { ...t, theme_name: themeMap.get(t.theme_id)?.name || "Inconnu" },
          confidence: Math.min(100, Math.max(0, Math.round(m.confidence))),
          reason: m.reason || "Correspondance visuelle",
        };
      });

    const prefillResolved = resolvePrefillFromLoadedRefs(
      {
        categories,
        studios,
        franchises: franchisesData,
        characters,
      },
      parsed.identified,
      themes
    );

    return NextResponse.json({
      identified: parsed.identified,
      matches: matchedToys,
      prefillResolved,
    });
  } catch (err) {
    console.error("[POST /api/ai/recognize-toy] Erreur:", err);
    return NextResponse.json(
      { error: "Erreur lors de la reconnaissance du jouet" },
      { status: 500 }
    );
  }
}
