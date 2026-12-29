import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadOrganizeData } from "@/lib/organize/loadOrganizeData";
import { InAppOrganizeClient } from "@/components/organize/InAppOrganizeClient";

export const dynamic = "force-dynamic";

export default async function OrganiserPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const data = await loadOrganizeData(supabase, user.id, user.user_metadata);
  const prenom =
    (user.user_metadata?.first_name as string | undefined) || "Utilisateur";

  return (
    <InAppOrganizeClient
      prenom={prenom}
      franchises={data.franchises}
      seriesList={data.seriesList}
      mergeHistory={data.mergeHistory}
      toys={data.toys}
      themes={data.themes}
      characters={data.characters}
      studios={data.studios}
      locations={data.locations}
    />
  );
}
