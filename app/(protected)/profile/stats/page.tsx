import { redirect } from "next/navigation";
import { loadProfilePageData } from "@/lib/profile/loadProfilePageData";
import ProfilePageClient from "@/components/profile/ProfilePageClient";

export const dynamic = "force-dynamic";

export default async function ProfileStatsPage() {
  const data = await loadProfilePageData();
  if (!data) redirect("/auth");

  return <ProfilePageClient {...data} initialTab="stats" />;
}
