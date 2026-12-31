import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { searchReferential } from "@/lib/supabase/referential";
import { listActiveUniverses } from "@/lib/supabase/universes";
import {
  getUniverseIncludedIds,
  resolveUniverseStyle,
} from "@/utils/universeCatalog";
import type {
  UniverseCustomizationsMap,
  UniverseGroupingMode,
} from "@/types/universe";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({ universes: [] });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }

    const admin = createSupabaseAdmin();
    const [hits, allUniverses, { data: userToys }] = await Promise.all([
      searchReferential(admin, "franchise", q, 6),
      listActiveUniverses(),
      supabase.from("toys").select("id, franchise_ids").eq("user_id", user.id),
    ]);

    if (hits.length === 0) {
      return NextResponse.json({ universes: [] });
    }

    const meta = user.user_metadata || {};
    const groupingMode: UniverseGroupingMode =
      meta.universe_grouping_mode === "license_group"
        ? "license_group"
        : "franchise_first";
    const customizations =
      (meta.universe_customizations as UniverseCustomizationsMap | undefined) ??
      {};

    const universeById = new Map(allUniverses.map((u) => [u.id, u]));
    const toysList = (userToys ?? []) as Array<{
      id: string;
      franchise_ids?: string[] | null;
    }>;

    const universes = hits.map((hit) => {
      const record = universeById.get(hit.id) ?? {
        id: hit.id,
        name: hit.name,
        slug: hit.slug,
      };
      const includedIds = new Set(
        getUniverseIncludedIds(record, allUniverses, groupingMode)
      );
      const count = toysList.filter((t) =>
        (t.franchise_ids ?? []).some((fid) => includedIds.has(fid))
      ).length;
      const { accentColor } = resolveUniverseStyle(record, customizations);

      return {
        id: hit.id,
        name: hit.name,
        slug: hit.slug,
        count,
        accentColor,
      };
    });

    return NextResponse.json({ universes });
  } catch (err) {
    console.error("[GET /api/referential/explore-search] Erreur:", err);
    return NextResponse.json({ universes: [] });
  }
}
