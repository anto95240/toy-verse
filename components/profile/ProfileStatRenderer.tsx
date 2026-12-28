import React from "react";
import {
  faBox,
  faBuilding,
  faCalendarCheck,
  faCartPlus,
  faCheckCircle,
  faCompass,
  faEye,
  faHistory,
  faLayerGroup,
  faPuzzlePiece,
  faStar,
  faTrophy,
} from "@fortawesome/free-solid-svg-icons";
import StatCard from "@/components/profile/StatCard";
import type { calculateProfileStats } from "@/utils/statsCalculator";

type ProfileStatsSummary = ReturnType<typeof calculateProfileStats>;

export function renderProfileStatCard(id: string, stats: ProfileStatsSummary) {
  switch (id) {
    case "total_collection":
      return (
        <StatCard
          title="Total Collection"
          value={stats.totalToys}
          icon={faBox}
          color="bg-blue-500"
        />
      );
    case "total_pieces":
      return (
        <StatCard
          title="Total Pièces"
          value={stats.totalPieces.toLocaleString("fr-FR")}
          icon={faPuzzlePiece}
          color="bg-indigo-500"
        />
      );
    case "top_theme":
      return (
        <StatCard
          title="Thème Favori"
          value={stats.topTheme}
          icon={faTrophy}
          color="bg-yellow-500"
        />
      );
    case "last_toy":
      return (
        <StatCard
          title="Dernier Ajout"
          value={stats.lastToy.name}
          subtext={stats.lastToy.theme}
          icon={faCalendarCheck}
          color="bg-teal-500"
        />
      );
    case "top_category":
      return (
        <StatCard
          title="Top Catégorie"
          value={stats.topCategory}
          icon={faLayerGroup}
          color="bg-pink-500"
        />
      );
    case "favorite_brand":
      return (
        <StatCard
          title="Marque Favorite"
          value={stats.favoriteBrand.name}
          subtext={`${stats.favoriteBrand.count} jouets`}
          icon={faBuilding}
          color="bg-purple-500"
        />
      );
    case "exposed_count":
      return (
        <StatCard
          title="Exposés"
          value={stats.exposedCount}
          subtext={`${stats.exposedPercentage}% de la collection`}
          icon={faEye}
          color="bg-emerald-500"
        />
      );
    case "oldest_toy":
      return (
        <StatCard
          title="Le + Vintage"
          value={stats.oldestYear || "-"}
          subtext="Année de sortie"
          icon={faHistory}
          color="bg-amber-600"
        />
      );
    case "recent_additions":
      return (
        <StatCard
          title="Nouveautés"
          value={stats.recentAdditions}
          subtext="Cette année"
          icon={faCartPlus}
          color="bg-lime-500"
        />
      );
    case "wishlist_count":
      return (
        <StatCard
          title="Wishlist"
          value={stats.wishlistCount}
          icon={faStar}
          color="bg-orange-500"
        />
      );
    case "themes_count":
      return (
        <StatCard
          title="Thèmes"
          value={stats.themesCount}
          subtext="Collections configurées"
          icon={faLayerGroup}
          color="bg-sky-500"
        />
      );
    case "franchises_count":
      return (
        <StatCard
          title="Franchises / Univers"
          value={stats.franchisesCount}
          subtext="Univers représentés"
          icon={faCompass}
          color="bg-amber-500"
        />
      );
    case "studios_count":
      return (
        <StatCard
          title="Studios / Fabricants"
          value={stats.studiosCount}
          icon={faBuilding}
          color="bg-violet-500"
        />
      );
    case "completeness_rate":
      return (
        <StatCard
          title="Complétude"
          value={`${stats.completionRate}%`}
          subtext="Fiches complètes"
          icon={faCheckCircle}
          color="bg-teal-600"
        />
      );
    default:
      return null;
  }
}
