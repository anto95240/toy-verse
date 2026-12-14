import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { Theme } from "@/types/theme";

export function useNavbarLogic() {
  const router = useRouter();
  const supabase = getSupabaseClient();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [themes, setThemes] = useState<Theme[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileThemesOpen, setIsMobileThemesOpen] = useState(false);

  useEffect(() => {
    if (!isDropdownOpen && !isMobileThemesOpen) return;
    if (themes.length > 0) return;

    let cancelled = false;
    type ThemeWithToys = Theme & { toys?: { count: number }[] };

    supabase
      .from("themes")
      .select("id, name, created_at, toys(count)")
      .order("created_at", { ascending: false })
      .returns<ThemeWithToys[]>()
      .then(({ data }) => {
        if (cancelled || !data) return;
        const sorted = data
          .map((theme) => ({
            ...theme,
            toys_count: theme.toys?.[0]?.count ?? 0,
          }))
          .sort((a, b) => b.toys_count - a.toys_count);
        setThemes(sorted);
      });

    return () => {
      cancelled = true;
    };
  }, [isDropdownOpen, isMobileThemesOpen, themes.length, supabase]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => setIsMobileMenuOpen(false), [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  return {
    themes,
    isDropdownOpen,
    setIsDropdownOpen,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    isMobileThemesOpen,
    setIsMobileThemesOpen,
    handleLogout,
    dropdownRef,
  };
}
