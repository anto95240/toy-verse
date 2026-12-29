import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadOrganizeData } from "@/lib/organize/loadOrganizeData";
import { OrganizeWorkspaceClient } from "@/components/admin/organize/OrganizeWorkspaceClient";

export const dynamic = "force-dynamic";

export default async function OrganizeReferentialPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const data = await loadOrganizeData(supabase, user.id, user.user_metadata);

  return (
    <OrganizeWorkspaceClient
      categories={data.categories}
      franchises={data.franchises}
      seriesList={data.seriesList}
      mergeHistory={data.mergeHistory}
    />
  );
}
