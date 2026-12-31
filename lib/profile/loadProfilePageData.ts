import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { Theme, Toy } from "@/types/theme";
import type { ThemeProfileDB } from "@/app/actions/themeProfiles";
import type { ReferentialLookupItem } from "@/utils/statsCalculator";

export async function loadProfilePageData() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = createSupabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseAny = supabase as any;

  const [
    { data: rawToys },
    { data: rawThemes },
    { data: rawProfiles },
    { data: franchises },
    { data: studios },
    { data: categories },
    { data: characters },
    { data: locations },
  ] = await Promise.all([
    supabase.from("toys").select("*").eq("user_id", user.id),
    supabase.from("themes").select("*").eq("user_id", user.id),
    supabaseAny.from("theme_profiles").select("*").eq("user_id", user.id),
    admin.from("franchises").select("id, name, slug").eq("active", true),
    admin.from("studios").select("id, name, slug").eq("active", true),
    admin.from("categories_v2").select("id, name, slug").eq("active", true),
    admin.from("characters").select("id, name, slug").eq("active", true),
    admin.from("locations").select("id, name, slug").eq("active", true),
  ]);

  return {
    user,
    toys: (rawToys || []) as unknown as Toy[],
    themes: (rawThemes || []) as unknown as Theme[],
    customProfiles: (rawProfiles || []) as ThemeProfileDB[],
    franchises: (franchises || []) as ReferentialLookupItem[],
    studios: (studios || []) as ReferentialLookupItem[],
    categories: (categories || []) as ReferentialLookupItem[],
    characters: (characters || []) as ReferentialLookupItem[],
    locations: (locations || []) as ReferentialLookupItem[],
  };
}
