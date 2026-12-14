import { createSupabaseServerClient } from "@/lib/supabase/server";
import GlobalToysView from "@/components/toyGrid/GlobalToysView";
import { parseRecentDays } from "@/utils/recentToys";
import { parseNewScope } from "@/utils/toyCompleteness";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GlobalNewToysPage({ searchParams }: Props) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return <div>Veuillez vous reconnecter.</div>;

  const params = await searchParams;
  const rawDays = Array.isArray(params.days) ? params.days[0] : params.days;
  const rawScope = Array.isArray(params.scope) ? params.scope[0] : params.scope;
  const initialRecentDays = parseRecentDays(rawDays);
  const initialNewScope = parseNewScope(rawScope);
  const prenom = user.user_metadata?.first_name || "";

  return (
    <GlobalToysView
      mode="new"
      userId={user.id}
      prenom={prenom}
      initialRecentDays={initialRecentDays}
      initialNewScope={initialNewScope}
    />
  );
}
