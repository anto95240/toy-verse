import { createSupabaseServerClient } from "@/lib/supabase/server";
import GlobalToysView from "@/components/toyGrid/GlobalToysView";

export default async function GlobalWishlistPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return <div>Veuillez vous reconnecter.</div>;

  const prenom = user.user_metadata?.first_name || "";

  return (
    <GlobalToysView
      mode="wishlist"
      userId={user.id}
      prenom={prenom}
    />
  );
}
