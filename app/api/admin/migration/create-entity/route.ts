import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { ReferentialEntityKey } from "@/types/theme";
import { pickByNameOrAlias, searchReferential } from "@/lib/supabase/referential";

const TABLE_MAP: Record<ReferentialEntityKey, string> = {
  category:  "categories_v2",
  studio:    "studios",
  license:   "licenses",
  franchise: "franchises",
  character: "characters",
  location:  "locations",
};

const PARENT_FIELD_MAP: Record<ReferentialEntityKey, string | null> = {
  category:  "parent_id",
  studio:    "parent_studio_id",
  license:   "parent_license_id",
  franchise: "parent_franchise_id",
  character: null,
  location:  "parent_location_id",
};

/** Tables qui ont une colonne `aliases`. Personnage et lieu n'en ont pas. */
const HAS_ALIASES = new Set<ReferentialEntityKey>(["category", "studio", "license", "franchise"]);

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function generateId(entityType: ReferentialEntityKey, slug: string): string {
  const prefixMap: Record<ReferentialEntityKey, string> = {
    category: "cat", studio: "studio", license: "license",
    franchise: "franchise", character: "char", location: "location",
  };
  const random = Math.random().toString(36).slice(2, 6);
  const safeSlug = slug || "item";
  return `${prefixMap[entityType]}_${safeSlug.slice(0, 30)}_${random}`;
}

export async function POST(req: Request) {
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: "Configuration serveur manquante (clé admin Supabase absente)" },
        { status: 500 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const body = await req.json() as {
      entityType: ReferentialEntityKey;
      name: string;
      parentId?: string | null;
    };

    const table = TABLE_MAP[body.entityType];
    if (!table || !body.name?.trim()) {
      return NextResponse.json({ error: "entityType et name requis" }, { status: 400 });
    }

    const name = body.name.trim();
    const rawSlug = generateSlug(name);
    const slug = rawSlug || `item-${Date.now().toString(36)}`;
    const id = generateId(body.entityType, slug);

    // Admin : les lieux / franchises / personnages / licences
    // ne sont pas insérables ni listables via le client utilisateur (RLS).
    const db = createSupabaseAdmin();

    if (HAS_ALIASES.has(body.entityType)) {
      try {
        const hits = await searchReferential(db, body.entityType, name, 8);
        const picked = pickByNameOrAlias(hits, name);
        const fold = (value: string) =>
          value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const query = fold(name);
        const exact = !!picked && (
          fold(picked.name) === query ||
          (picked.aliases ?? []).some((alias) => fold(alias) === query) ||
          (picked.matchedAlias ? fold(picked.matchedAlias) === query : false)
        );
        if (picked && exact) {
          return NextResponse.json({
            success: true,
            existed: true,
            entity: { id: picked.id, name: picked.name, slug: picked.slug, entityType: body.entityType },
          });
        }
      } catch {
        // Recherche par alias indisponible : on continue avec le slug.
      }
    }

    // Déjà présent → on le renvoie (et on réactive si archivé)
    const { data: existing, error: existingError } = await db
      .from(table)
      .select("id, name, slug, active")
      .eq("slug", slug)
      .maybeSingle();

    if (existingError) {
      console.error(`[create-entity] Lecture ${table} échouée:`, existingError);
      return NextResponse.json(
        { error: existingError.message || `Erreur d'accès à la table ${table}` },
        { status: 500 }
      );
    }

    if (existing) {
      if (existing.active === false) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (db as any).from(table).update({ active: true }).eq("id", existing.id);
      }
      return NextResponse.json({
        success: true,
        existed: true,
        entity: { id: existing.id, name: existing.name, slug: existing.slug, entityType: body.entityType },
      });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const payload: Record<string, any> = {
      id,
      name,
      slug,
      active: true,
    };

    if (HAS_ALIASES.has(body.entityType)) {
      payload.aliases = [];
    }

    const parentField = PARENT_FIELD_MAP[body.entityType];
    if (parentField && body.parentId) {
      payload[parentField] = body.parentId;
    }

    if (body.entityType === "category") {
      payload.icon = null;
      payload.sort_order = 0;
      if (body.parentId) {
        const { data: parent } = await db
          .from("categories_v2")
          .select("level")
          .eq("id", body.parentId)
          .single();
        payload.level = (parent?.level ?? 0) + 1;
      } else {
        payload.level = 0;
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const attemptInsert = async (row: Record<string, any>) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (db as any).from(table).insert(row).select("id, name, slug").single();

    let { data: created, error: insertError } = await attemptInsert(payload);

    // Tolérer une table sans colonne `aliases` ou avec `id` auto-généré en UUID
    if (insertError) {
      const msg = insertError.message || "";
      const retryPayload = { ...payload };
      let shouldRetry = false;

      if (/aliases/i.test(msg)) {
        delete retryPayload.aliases;
        shouldRetry = true;
      }
      if (/invalid input syntax for type uuid/i.test(msg)) {
        delete retryPayload.id;
        shouldRetry = true;
      }

      if (shouldRetry) {
        const retry = await attemptInsert(retryPayload);
        created = retry.data;
        insertError = retry.error;
      }
    }

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: again } = await db
          .from(table)
          .select("id, name, slug")
          .eq("slug", slug)
          .maybeSingle();
        if (again) {
          return NextResponse.json({
            success: true,
            existed: true,
            entity: { id: again.id, name: again.name, slug: again.slug, entityType: body.entityType },
          });
        }
      }
      console.error(`[create-entity] Insert ${table} échoué:`, insertError);
      return NextResponse.json(
        { error: insertError.message || insertError.details || `Impossible d'insérer dans ${table}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      entity: {
        id: created?.id ?? id,
        name: created?.name ?? name,
        slug: created?.slug ?? slug,
        entityType: body.entityType,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    console.error("[Migration CreateEntity API] Error:", err);
    return NextResponse.json({ error: message || "Erreur interne" }, { status: 500 });
  }
}
