import { useCallback, useMemo, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import type { Toy } from "@/types/theme";

export type QuickToggleField = "is_exposed" | "is_soon";

/**
 * Permet de basculer `is_exposed` ou `is_soon` en un clic avec mise à jour optimiste.
 */
export function useQuickToyUpdate<T extends Toy>(
  setToys: React.Dispatch<React.SetStateAction<T[]>>
) {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const { showToast } = useToast();
  const [updatingIds, setUpdatingIds] = useState<Record<string, boolean>>({});

  const toggleToyField = useCallback(
    async (toy: T, field: QuickToggleField) => {
      const nextValue = !toy[field];
      const previousValue = toy[field];

      setUpdatingIds((prev) => ({ ...prev, [toy.id]: true }));
      setToys((prev) =>
        prev.map((item) =>
          item.id === toy.id ? { ...item, [field]: nextValue } : item
        )
      );

      const { error } = await supabase
        .from("toys")
        .update({ [field]: nextValue } as never)
        .eq("id", toy.id);

      setUpdatingIds((prev) => {
        const copy = { ...prev };
        delete copy[toy.id];
        return copy;
      });

      if (error) {
        setToys((prev) =>
          prev.map((item) =>
            item.id === toy.id ? { ...item, [field]: previousValue } : item
          )
        );
        showToast("Erreur lors de la mise à jour rapide", "error");
        return;
      }

      const label =
        field === "is_exposed"
          ? nextValue
            ? "Marqué comme exposé"
            : "Retiré des exposés"
          : nextValue
            ? "Ajouté à la wishlist"
            : "Passé dans la collection";
      showToast(`${toy.nom} : ${label}`, "success");
    },
    [setToys, supabase, showToast]
  );

  return { toggleToyField, updatingIds };
}
