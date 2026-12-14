import { createSupabaseServerClient } from "@/lib/supabase/server";
import ExploreToysView from "@/components/toyGrid/ExploreToysView";
import { parseExploreEntity } from "@/utils/toyExplore";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ExploreToysPage({ searchParams }: Props) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return <div>Veuillez vous reconnecter.</div>;

  const params = await searchParams;
  const rawEntity = Array.isArray(params.entity) ? params.entity[0] : params.entity;
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const rawName = Array.isArray(params.name) ? params.name[0] : params.name;

  const prenom = user.user_metadata?.first_name || "";

  return (
    <ExploreToysView
      userId={user.id}
      prenom={prenom}
      initialEntity={parseExploreEntity(rawEntity)}
      initialTargetId={rawId || ""}
      initialTargetName={rawName || ""}
    />
  );
}
