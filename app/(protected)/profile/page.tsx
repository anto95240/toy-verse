import { redirect } from "next/navigation";
import { loadProfilePageData } from "@/lib/profile/loadProfilePageData";
import ProfilePageClient from "@/components/profile/ProfilePageClient";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProfilePage({ searchParams }: Props) {
  const data = await loadProfilePageData();
  if (!data) redirect("/auth");

  const params = await searchParams;
  const rawTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const initialTab =
    rawTab === "stats" || rawTab === "settings" ? rawTab : "overview";

  return <ProfilePageClient {...data} initialTab={initialTab} />;
}
