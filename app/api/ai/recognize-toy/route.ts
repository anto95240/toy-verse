import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { callGemini, parseGeminiJSON } from "@/lib/ai/gemini";
import { listFranchiseLabels } from "@/lib/supabase/referential";
import {
  buildCompactCatalogText,
  resolvePrefillReferentials,
  scoreCatalogCandidate,
  type CatalogEntry,
  type RecognitionIdentified,
  type RecognitionResponse,
} from "@/lib/ai/recognizeToyHelper";
import type { Theme, Toy } from "@/types/theme";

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
      { data: franchiseRows },
      { data: charactersData },
    ] = await Promise.all([
      supabase.from("themes").select("*").eq("user_id", user.id).order("name"),
      supabase
        .from("toys")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      admin.from("categories_v2").select("id, name, slug").eq("active", true),
      admin.from("studios").select("id, name, slug").eq("active", true),
      listFranchiseLabels(admin),
      admin.from("franchises").select("id, name").eq("active", true),
      admin.from("characters").select("id, name, slug").eq("active", true),
    ]);

    const themes = (themesData ?? []) as Theme[];
    const toys = (toysData ?? []) as Toy[];

    const themeMap = new Map(themes.map((t) => [t.id, t]));
    const toNameMap = (rows: Array<{ id: string; name: string }> | null) =>
      new Map((rows ?? []).map((r) => [r.id, r.name]));

    const catNameMap = toNameMap(categoriesData);
    const stuNameMap = toNameMap(studiosData);
    const fraNameMap = toNameMap(franchiseRows);
    const charNameMap = toNameMap(charactersData);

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

    const catList = (categoriesData ?? []).map((c: { name: string }) => c.name).join(", ");
    const stuList = (studiosData ?? []).map((s: { name: string }) => s.name).join(", ");
    const fraList = franchisesData
      .map((f) => (f.aliases.length ? `${f.name} [${f.aliases.join(", ")}]` : f.name))
      .join(", ");

    let candidateEntries = catalogEntries;

    if (catalogEntries.length > 250) {
      const identifyPrompt = `Tu es un expert en jouets de collection.
Analyse cette photo de jouet et identifie le jouet exact.
Réponds uniquement en JSON strict :
{
  "nom": "Nom complet du jouet ou null",
  "category_name": "Catégorie (parmi : ${catList}) ou null",
  "studio_name": "Marque/Studio (parmi : ${stuList}) ou null",
  "franchise_name": "Franchise (parmi : ${fraList}) ou null",
  "character_names": ["Personnage 1"],
  "numero": "Numéro de set/référence ou null",
  "release_date": 2023,
  "nb_pieces": null,
  "taille": null,
  "keywords": ["mot1", "mot2", "mot3"]
}`;
      const pass1Raw = await callGemini(identifyPrompt, imageBase64);
      if (pass1Raw) {
        const pass1 = parseGeminiJSON<RecognitionIdentified>(pass1Raw);
        if (pass1) {
          candidateEntries = [...catalogEntries]
            .map((entry) => ({ entry, score: scoreCatalogCandidate(entry, pass1) }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 180)
            .map((x) => x.entry);
        }
      }
    }

    const prompt = `Tu es un expert en jouets de collection (Lego, Funko Pop, Figurines, Playmobil, Meccano, Puzzles, etc.).
Tâche 1 : Identifie précisément le jouet visible sur la photo (nom exact, marque/studio, catégorie, franchise/univers, personnages, numéro de set/référence, année de sortie, nombre de pièces, taille).
Tâche 2 : Parcours la collection personnelle de l'utilisateur ci-dessous et détermine si ce jouet figure déjà dans sa collection.

Catégories connues : ${catList}
Studios connus : ${stuList}
Franchises connues : ${fraList}

Collection de l'utilisateur (${candidateEntries.length} jouets) :
${buildCompactCatalogText(candidateEntries)}

Règles strictes :
- Ne retourne une correspondance dans "matches" QUE si le jouet sur la photo correspond réellement (confiance >= 50) à une fiche de la collection.
- Si le jouet n'est PAS dans la collection, renvoie "matches": [].
- Utilise le NOM PRINCIPAL des franchises (pas les alias entre crochets).

Réponds UNIQUEMENT en JSON strict :
{
  "identified": {
    "nom": "Nom précis du jouet",
    "category_name": "Catégorie ou null",
    "studio_name": "Studio/Marque ou null",
    "franchise_name": "Franchise ou null",
    "character_names": ["Personnage"],
    "numero": "Numéro de set/série ou null",
    "release_date": 2023,
    "nb_pieces": 500,
    "taille": "Taille/échelle ou null"
  },
  "matches": [
    {
      "toyId": "uuid-du-jouet",
      "confidence": 92,
      "reason": "Courte explication en français"
    }
  ]
}`;

    const rawResponse = await callGemini(prompt, imageBase64);
    if (!rawResponse) {
      return NextResponse.json(
        {
          error:
            "Le service de reconnaissance visuelle est temporairement indisponible. Réessayez dans un instant.",
        },
        { status: 503 }
      );
    }

    const parsed = parseGeminiJSON<RecognitionResponse>(rawResponse);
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

    const prefillResolved = await resolvePrefillReferentials(
      admin,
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
