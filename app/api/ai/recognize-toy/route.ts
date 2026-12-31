import { NextResponse } from "next/server";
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
    ]);

    const themes = (themesData ?? []) as Theme[];
    const toys = (toysData ?? []) as Toy[];
    const categories = (categoriesData ?? []) as RefLookupItem[];
    const studios = (studiosData ?? []) as RefLookupItem[];
    const characters = (charactersData ?? []) as RefLookupItem[];

    const toNameMap = (rows: RefLookupItem[]) =>
      new Map(rows.map((r) => [r.id, r.name]));

    const themeMap = new Map(themes.map((t) => [t.id, t]));
    const catNameMap = toNameMap(categories);
    const stuNameMap = toNameMap(studios);
    const fraNameMap = toNameMap(franchisesData);
    const charNameMap = toNameMap(characters);

    const catalogEntries: CatalogEntry[] = toys.map((toy) => ({
      id: toy.id,
      nom: toy.nom,
      theme: themeMap.get(toy.theme_id)?.name || "",
      categorie:
        (toy.category_ids ?? []).map((id) => catNameMap.get(id)).find(Boolean) ||
        toy.categorie ||
        null,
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
      release_date: toy.release_date,
    }));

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

    if (catalogEntries.length > 700) {
      // Très grande collection : passe 1 avec image pour identifier, passe 2 texte seul sur le top 160
      const identifyPrompt = `Expert jouets de collection. Observe d'abord le FORMAT exact (briques/tenons = LEGO, tête carrée/yeux ronds noirs = Funko Pop, Playmobil, figurine lisse PVC/résine, peluche, puzzle…).
Thèmes possibles : ${themeList}
Identifie ce jouet (JSON strict):
{"nom":"string|null","theme_name":"(${themeList})|null","category_name":"(${catList})|null","studio_name":"(${stuList})|null","franchise_name":"(${fraList})|null","character_names":["string"],"numero":"string|null","release_date":2024,"nb_pieces":null,"taille":null,"keywords":["mot1","mot2"]}`;
      const pass1Result = await callGeminiDetailed(identifyPrompt, imageBase64, 1, {
        preferFastModel: true,
        timeoutMs: 8000,
      });
      if (!pass1Result.text) {
        return geminiErrorResponse(pass1Result);
      }
      const pass1 = parseGeminiJSON<RecognitionIdentified>(pass1Result.text);
      if (pass1) {
        const compatibleEntries = catalogEntries.filter((entry) =>
          isIdentifiedCompatibleWithToy(pass1, {
            themeName: entry.theme,
            nom: entry.nom,
            studio: entry.studio,
            categorie: entry.categorie,
            numero: entry.numero,
          })
        );
        const pool = compatibleEntries.length > 0 ? compatibleEntries : catalogEntries;
        const candidateEntries = [...pool]
          .map((entry) => ({ entry, score: scoreCatalogCandidate(entry, pass1) }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 160)
          .map((x) => x.entry);

        const matchPrompt = `Jouet identifié : ${JSON.stringify(pass1)}
Collection (${candidateEntries.length} candidats, format ID|Nom|Thème|Catégorie|Univers|Studio|Num|Persos) :
${buildCompactCatalogText(candidateEntries)}

RÈGLES STRICTES :
1. Même thème/format obligatoire (LEGO ≠ Figurine ≠ Funko Pop ≠ Playmobil ≠ Peluche ≠ Puzzle ≠ Véhicule ≠ Porte-clés…).
2. Même produit exact : si c'est le même personnage dans une autre édition, pose, tenue ou un autre numéro, retourne {"matches":[]}.
3. En cas de doute (confiance < 75), retourne {"matches":[]}.
Retourne UNIQUEMENT {"matches":[{"toyId":"uuid","confidence":92,"reason":"Courte explication"}]}.`;

        const pass2Result = await callGeminiDetailed(matchPrompt, undefined, 1, {
          preferFastModel: true,
          timeoutMs: 8000,
        });
        const pass2 = pass2Result.text
          ? parseGeminiJSON<{ matches?: RecognitionResponse["matches"] }>(pass2Result.text)
          : null;
        parsed = { identified: pass1, matches: pass2?.matches ?? [] };
      }
    } else {
      const prompt = `Expert jouets de collection.
1. Analyse d'abord la photo SANS te laisser influencer par la collection :
   - Format / matière : briques/tenons = LEGO, tête carrée/yeux noirs = Funko Pop, Playmobil, PVC/résine = Figurine, Peluche, Puzzle, Véhicule, Carte, Porte-clés…
   - Nom précis en français quand usuel (ex: Krokmou, Buzz l'Éclair), édition/variante, personnage(s), franchise, marque/studio et numéro de set/modèle si visible ou connu.
2. Choisis le "theme_name" exact parmi : ${themeList}
3. Cherche dans la collection UNIQUEMENT le jouet IDENTIQUE (même thème/format, même personnage, même édition/version et même numéro).

Thèmes : ${themeList}
Catégories : ${catList}
Studios : ${stuList}
Franchises : ${fraList}

Collection (${catalogEntries.length} jouets, format ID|Nom|Thème|Catégorie|Univers|Studio|Num|Persos) :
${buildCompactCatalogText(catalogEntries)}

RÈGLES CRITIQUES :
- Même personnage dans un AUTRE thème/format => JAMAIS de match (matches: []).
- Même personnage et même thème mais AUTRE version/tenue/pose/numéro => JAMAIS de match (matches: []).
- En cas de doute (confiance < 75), retourne matches: [].
- Nom principal de franchise sans alias dans franchise_name.
JSON strict :
{"identified":{"nom":"","theme_name":null,"category_name":null,"studio_name":null,"franchise_name":null,"character_names":[],"numero":null,"release_date":null,"nb_pieces":null,"taille":null},"matches":[{"toyId":"uuid","confidence":92,"reason":"courte raison fr"}]}`;

      const rawResult = await callGeminiDetailed(prompt, imageBase64, 1, {
        preferFastModel: true,
        timeoutMs: 8000,
      });
      if (!rawResult.text) {
        return geminiErrorResponse(rawResult);
      }
      parsed = parseGeminiJSON<RecognitionResponse>(rawResult.text);
    }

    if (!parsed || !parsed.identified) {
      return NextResponse.json(
        { error: "Impossible d'analyser la réponse visuelle" },
        { status: 500 }
      );
    }

    const toyById = new Map(toys.map((t) => [t.id, t]));
    const identified = parsed.identified;
    const matchedToys = (parsed.matches ?? [])
      .filter((m) => {
        if (!m || !m.toyId || (m.confidence ?? 0) < 75) return false;
        const toy = toyById.get(m.toyId);
        if (!toy) return false;
        const themeName = themeMap.get(toy.theme_id)?.name || "";
        const studioName =
          (toy.studio_ids ?? []).map((id) => stuNameMap.get(id)).find(Boolean) ||
          toy.studio ||
          null;
        const catName =
          (toy.category_ids ?? []).map((id) => catNameMap.get(id)).find(Boolean) ||
          toy.categorie ||
          null;
        return isIdentifiedCompatibleWithToy(identified, {
          themeName,
          nom: toy.nom,
          studio: studioName,
          categorie: catName,
          numero: toy.numero,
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
