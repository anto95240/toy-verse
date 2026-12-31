import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { callGeminiDetailed, parseGeminiJSON, type CallGeminiResult } from "@/lib/ai/gemini";
import {
  buildCompactCatalogText,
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
      const identifyPrompt = `Expert jouets de collection. Identifie ce jouet (JSON strict):
{"nom":"string|null","category_name":"(${catList})|null","studio_name":"(${stuList})|null","franchise_name":"(${fraList})|null","character_names":["string"],"numero":"string|null","release_date":2024,"nb_pieces":null,"taille":null,"keywords":["mot1","mot2"]}`;
      const pass1Result = await callGeminiDetailed(identifyPrompt, imageBase64, 1, {
        preferFastModel: true,
        timeoutMs: 8000,
      });
      if (!pass1Result.text) {
        return geminiErrorResponse(pass1Result);
      }
      const pass1 = parseGeminiJSON<RecognitionIdentified>(pass1Result.text);
      if (pass1) {
        const candidateEntries = [...catalogEntries]
          .map((entry) => ({ entry, score: scoreCatalogCandidate(entry, pass1) }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 160)
          .map((x) => x.entry);

        const matchPrompt = `Jouet identifié : ${JSON.stringify(pass1)}
Collection (${candidateEntries.length} candidats, format ID|Nom|Thème|Univers|Studio|Num|Persos) :
${buildCompactCatalogText(candidateEntries)}

Retourne UNIQUEMENT {"matches":[{"toyId":"uuid","confidence":92,"reason":"Courte explication"}]} (confidence >= 50, [] si absent).`;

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
      const prompt = `Expert jouets (Lego, Funko Pop, Figurines, Playmobil, Puzzles…).
1. Identifie le jouet sur la photo.
2. Cherche s'il existe déjà dans la collection ci-dessous.

Catégories : ${catList}
Studios : ${stuList}
Franchises : ${fraList}

Collection (${catalogEntries.length} jouets, format ID|Nom|Thème|Univers|Studio|Num|Persos) :
${buildCompactCatalogText(catalogEntries)}

Règles : matches uniquement si confiance >= 50 (sinon []), nom principal de franchise sans alias.
JSON strict :
{"identified":{"nom":"","category_name":null,"studio_name":null,"franchise_name":null,"character_names":[],"numero":null,"release_date":null,"nb_pieces":null,"taille":null},"matches":[{"toyId":"uuid","confidence":92,"reason":"courte raison fr"}]}`;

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
    const matchedToys = (parsed.matches ?? [])
      .filter((m) => m && m.toyId && toyById.has(m.toyId) && (m.confidence ?? 0) >= 50)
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
