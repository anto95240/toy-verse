import type { SmartSelectItem } from "@/components/ui/SmartSelect";

export interface ToyModalInitialPrefill {
  suggestedName?: string;
  category?: SmartSelectItem | null;
  subcategory?: SmartSelectItem | null;
  studio?: SmartSelectItem | null;
  franchise?: SmartSelectItem | null;
  franchises?: SmartSelectItem[];
  series?: string | null;
  characters?: SmartSelectItem[];
  location?: SmartSelectItem | null;
  numero?: string | null;
  nb_pieces?: number | null;
  release_date?: number | null;
  taille?: string | null;
  photoFile?: File | null;
  photoPreviewUrl?: string | null;
}
